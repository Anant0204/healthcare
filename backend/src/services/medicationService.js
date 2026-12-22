import { AppError } from '../utils/AppError.js';
import {
  assertAssignedServiceUserAccess,
  getAssignedServiceUserFilter,
} from '../utils/assignmentAccess.js';
import { rethrowIfConflict } from '../utils/staffLinking.js';

const USER_NAME_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
};

const SERVICE_USER_SUMMARY_SELECT = {
  id: true,
  referenceCode: true,
  firstName: true,
  lastName: true,
  status: true,
};

const MEDICATION_SELECT = {
  id: true,
  serviceUserId: true,
  serviceUser: { select: SERVICE_USER_SUMMARY_SELECT },
  medicationName: true,
  dose: true,
  route: true,
  frequency: true,
  instructions: true,
  isPrn: true,
  prnIndication: true,
  scheduledTimes: true,
  startDate: true,
  endDate: true,
  status: true,
  createdBy: { select: USER_NAME_SELECT },
  updatedBy: { select: USER_NAME_SELECT },
  createdAt: true,
  updatedAt: true,
};

const ADMINISTRATION_SELECT = {
  id: true,
  medicationRecordId: true,
  serviceUserId: true,
  serviceUser: { select: SERVICE_USER_SUMMARY_SELECT },
  medicationNameSnapshot: true,
  doseSnapshot: true,
  routeSnapshot: true,
  frequencySnapshot: true,
  instructionsSnapshot: true,
  isPrnSnapshot: true,
  scheduledFor: true,
  administeredAt: true,
  outcome: true,
  outcomeReason: true,
  prnReason: true,
  escalationRequired: true,
  escalationNotes: true,
  administeredById: true,
  administeredBy: { select: USER_NAME_SELECT },
  witnessedById: true,
  witnessedBy: { select: USER_NAME_SELECT },
  createdAt: true,
  corrections: {
    select: {
      id: true,
      correctionNumber: true,
      previousValues: true,
      correctedValues: true,
      correctionReason: true,
      correctedById: true,
      correctedBy: { select: USER_NAME_SELECT },
      createdAt: true,
    },
    orderBy: { correctionNumber: 'asc' },
  },
};

function enrichAdministration(admin) {
  const corrections = admin.corrections || [];
  const latestCorrection = corrections.length > 0 ? corrections[corrections.length - 1] : null;
  const effectiveValues = latestCorrection
    ? latestCorrection.correctedValues
    : {
        outcome: admin.outcome,
        outcomeReason: admin.outcomeReason,
        prnReason: admin.prnReason,
        escalationRequired: admin.escalationRequired,
        escalationNotes: admin.escalationNotes,
      };

  return {
    ...admin,
    isCorrected: corrections.length > 0,
    effectiveValues,
  };
}

export function computeMedicationDueStatus(latestStockCount, latestReview, now = new Date()) {
  const todayKey = (now instanceof Date ? now : new Date(now)).toISOString().slice(0, 10);

  let stockCountStatus = 'OVERDUE';
  if (latestStockCount?.nextCountDue) {
    const dueKey = new Date(latestStockCount.nextCountDue).toISOString().slice(0, 10);
    if (dueKey < todayKey) stockCountStatus = 'OVERDUE';
    else if (dueKey === todayKey) stockCountStatus = 'DUE';
    else stockCountStatus = 'OK';
  }

  const reviewDue = Boolean(
    latestReview?.nextReviewDate &&
      new Date(latestReview.nextReviewDate).toISOString().slice(0, 10) <= todayKey
  );

  return {
    stockCountStatus,
    stockCountDue: stockCountStatus !== 'OK',
    reviewDue,
    latestStockCount: latestStockCount || null,
    latestReview: latestReview || null,
  };
}

export async function listMedications({ page, limit, serviceUserId, status, search }, actor, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const assignedIds = await getAssignedServiceUserFilter(actor, prisma);
  if (assignedIds !== null && assignedIds.length === 0) {
    return { items: [], pagination: { page, limit, total: 0, totalPages: 1 } };
  }

  const where = {
    ...(assignedIds !== null ? { serviceUserId: { in: assignedIds } } : {}),
    ...(serviceUserId ? { serviceUserId } : {}),
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { medicationName: { contains: search, mode: 'insensitive' } },
            { route: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const skip = (page - 1) * limit;
  const [rawItems, total] = await Promise.all([
    prisma.medicationRecord.findMany({
      where,
      select: {
        ...MEDICATION_SELECT,
        stockCounts: {
          select: {
            id: true,
            countedAt: true,
            quantityCounted: true,
            quantityExpected: true,
            discrepancyNote: true,
            nextCountDue: true,
          },
          orderBy: { countedAt: 'desc' },
          take: 1,
        },
        reviews: {
          select: {
            id: true,
            reviewedAt: true,
            outcome: true,
            nextReviewDate: true,
          },
          orderBy: { reviewedAt: 'desc' },
          take: 1,
        },
      },
      orderBy: [{ status: 'asc' }, { medicationName: 'asc' }],
      skip,
      take: limit,
    }),
    prisma.medicationRecord.count({ where }),
  ]);

  const items = rawItems.map(({ stockCounts, reviews, ...med }) => ({
    ...med,
    dueStatus: computeMedicationDueStatus(stockCounts?.[0], reviews?.[0]),
  }));

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getMedicationById(id, actor, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const medication = await prisma.medicationRecord.findUnique({
    where: { id },
    select: {
      ...MEDICATION_SELECT,
      administrations: {
        select: ADMINISTRATION_SELECT,
        orderBy: { administeredAt: 'desc' },
        take: 25,
      },
    },
  });

  if (!medication) {
    throw new AppError('Medication record not found.', 404, 'RECORD_NOT_FOUND');
  }

  await assertAssignedServiceUserAccess(medication.serviceUserId, actor, prisma);

  return {
    ...medication,
    administrations: medication.administrations.map(enrichAdministration),
  };
}

export async function createMedication(data, actorId, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const serviceUser = await prisma.serviceUser.findUnique({
    where: { id: data.serviceUserId },
    select: { id: true, status: true },
  });

  if (!serviceUser) {
    throw new AppError('Service user not found.', 404, 'RECORD_NOT_FOUND');
  }
  if (serviceUser.status === 'ARCHIVED') {
    throw new AppError(
      'Cannot add medication records for an archived service user.',
      400,
      'ARCHIVED_SERVICE_USER'
    );
  }

  return prisma.medicationRecord.create({
    data: {
      ...data,
      status: 'ACTIVE',
      createdById: actorId,
    },
    select: MEDICATION_SELECT,
  });
}

export async function updateMedicationStatus(id, status, actorId, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const existing = await prisma.medicationRecord.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) {
    throw new AppError('Medication record not found.', 404, 'RECORD_NOT_FOUND');
  }

  return prisma.medicationRecord.update({
    where: { id },
    data: { status, updatedById: actorId },
    select: MEDICATION_SELECT,
  });
}

export async function listAdministrations(
  { page, limit, serviceUserId, medicationRecordId, outcome, from, to, dateFrom, dateTo },
  actor,
  prisma
) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const assignedIds = await getAssignedServiceUserFilter(actor, prisma);
  if (assignedIds !== null && assignedIds.length === 0) {
    return { items: [], pagination: { page, limit, total: 0, totalPages: 1 } };
  }

  const effectiveFrom = from || dateFrom;
  const effectiveTo = to || dateTo;
  const range = {};
  if (effectiveFrom) range.gte = new Date(effectiveFrom);
  if (effectiveTo) {
    const end = new Date(effectiveTo);
    end.setUTCHours(23, 59, 59, 999);
    range.lte = end;
  }
  if (range.gte && range.lte) {
    if (range.gte > range.lte) {
      throw new AppError('From date must be on or before To date.', 400, 'VALIDATION_ERROR');
    }
    const diffDays = Math.ceil((range.lte.getTime() - range.gte.getTime()) / 86400000);
    if (diffDays > 32) {
      throw new AppError('Date range cannot exceed 31 days.', 400, 'VALIDATION_ERROR');
    }
  }

  const baseWhere = {
    ...(assignedIds !== null ? { serviceUserId: { in: assignedIds } } : {}),
    ...(serviceUserId ? { serviceUserId } : {}),
    ...(medicationRecordId ? { medicationRecordId } : {}),
    ...(Object.keys(range).length > 0 ? { administeredAt: range } : {}),
  };

  const skip = (page - 1) * limit;

  if (outcome) {
    const candidates = await prisma.medicationAdministration.findMany({
      where: {
        ...baseWhere,
        OR: [{ outcome }, { corrections: { some: {} } }],
      },
      select: ADMINISTRATION_SELECT,
      orderBy: [{ administeredAt: 'desc' }, { createdAt: 'desc' }],
    });

    const filtered = candidates
      .map(enrichAdministration)
      .filter((item) => item.effectiveValues?.outcome === outcome);
    const total = filtered.length;

    return {
      items: filtered.slice(skip, skip + limit),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  const [items, total] = await Promise.all([
    prisma.medicationAdministration.findMany({
      where: baseWhere,
      select: ADMINISTRATION_SELECT,
      orderBy: [{ administeredAt: 'desc' }, { createdAt: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.medicationAdministration.count({ where: baseWhere }),
  ]);

  return {
    items: items.map(enrichAdministration),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

const STOCK_COUNT_SELECT = {
  id: true,
  medicationRecordId: true,
  serviceUserId: true,
  countedAt: true,
  quantityCounted: true,
  quantityExpected: true,
  discrepancyNote: true,
  nextCountDue: true,
  countedById: true,
  countedBy: { select: { id: true, firstName: true, lastName: true } },
  createdAt: true,
};

const REVIEW_SELECT = {
  id: true,
  medicationRecordId: true,
  serviceUserId: true,
  reviewedAt: true,
  outcome: true,
  notes: true,
  nextReviewDate: true,
  reviewedById: true,
  reviewedBy: { select: { id: true, firstName: true, lastName: true } },
  createdAt: true,
};

export async function listStockCounts(medicationRecordId, actor, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }
  const med = await prisma.medicationRecord.findUnique({
    where: { id: medicationRecordId },
    select: { id: true, serviceUserId: true },
  });
  if (!med) throw new AppError('Medication record not found.', 404, 'RECORD_NOT_FOUND');
  await assertAssignedServiceUserAccess(med.serviceUserId, actor, prisma);

  return prisma.medicationStockCount.findMany({
    where: { medicationRecordId },
    select: STOCK_COUNT_SELECT,
    orderBy: [{ countedAt: 'desc' }, { createdAt: 'desc' }],
  });
}

export async function createStockCount(medicationRecordId, data, actor, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }
  const med = await prisma.medicationRecord.findUnique({
    where: { id: medicationRecordId },
    select: { id: true, serviceUserId: true },
  });
  if (!med) throw new AppError('Medication record not found.', 404, 'RECORD_NOT_FOUND');
  await assertAssignedServiceUserAccess(med.serviceUserId, actor, prisma);

  if (
    data.quantityExpected !== null &&
    data.quantityExpected !== undefined &&
    data.quantityCounted !== data.quantityExpected &&
    !data.discrepancyNote
  ) {
    throw new AppError(
      'Discrepancy note is required when counted quantity differs from expected quantity.',
      400,
      'DISCREPANCY_NOTE_REQUIRED'
    );
  }

  return prisma.medicationStockCount.create({
    data: {
      medicationRecordId: med.id,
      serviceUserId: med.serviceUserId,
      countedAt: data.countedAt || new Date(),
      quantityCounted: data.quantityCounted,
      quantityExpected: data.quantityExpected ?? null,
      discrepancyNote: data.discrepancyNote ?? null,
      nextCountDue: data.nextCountDue,
      countedById: actor.id,
    },
    select: STOCK_COUNT_SELECT,
  });
}

export async function listMedicationReviews(medicationRecordId, actor, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }
  const med = await prisma.medicationRecord.findUnique({
    where: { id: medicationRecordId },
    select: { id: true, serviceUserId: true },
  });
  if (!med) throw new AppError('Medication record not found.', 404, 'RECORD_NOT_FOUND');
  await assertAssignedServiceUserAccess(med.serviceUserId, actor, prisma);

  return prisma.medicationReview.findMany({
    where: { medicationRecordId },
    select: REVIEW_SELECT,
    orderBy: [{ reviewedAt: 'desc' }, { createdAt: 'desc' }],
  });
}

export async function createMedicationReview(medicationRecordId, data, actor, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }
  const med = await prisma.medicationRecord.findUnique({
    where: { id: medicationRecordId },
    select: { id: true, serviceUserId: true },
  });
  if (!med) throw new AppError('Medication record not found.', 404, 'RECORD_NOT_FOUND');
  await assertAssignedServiceUserAccess(med.serviceUserId, actor, prisma);

  return prisma.medicationReview.create({
    data: {
      medicationRecordId: med.id,
      serviceUserId: med.serviceUserId,
      reviewedAt: data.reviewedAt || new Date(),
      outcome: data.outcome,
      notes: data.notes,
      nextReviewDate: data.nextReviewDate ?? null,
      reviewedById: actor.id,
    },
    select: REVIEW_SELECT,
  });
}

export async function recordAdministration(medicationId, data, actor, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const medication = await prisma.medicationRecord.findUnique({
    where: { id: medicationId },
    include: {
      serviceUser: { select: { id: true, status: true } },
    },
  });

  if (!medication) {
    throw new AppError('Medication record not found.', 404, 'RECORD_NOT_FOUND');
  }
  await assertAssignedServiceUserAccess(medication.serviceUserId, actor, prisma);

  if (medication.serviceUser.status === 'ARCHIVED') {
    throw new AppError(
      'Cannot record MAR administrations for an archived service user.',
      400,
      'ARCHIVED_SERVICE_USER'
    );
  }
  if (medication.status !== 'ACTIVE') {
    throw new AppError(
      `Cannot record administration for a medication with status ${medication.status}.`,
      400,
      'MEDICATION_NOT_ACTIVE'
    );
  }
  if (medication.isPrn && !data.prnReason) {
    throw new AppError(
      'PRN reason is required when recording a PRN medication administration.',
      400,
      'PRN_REASON_REQUIRED'
    );
  }

  if (data.witnessedById) {
    const witness = await prisma.user.findUnique({
      where: { id: data.witnessedById },
      select: { id: true, isActive: true },
    });
    if (!witness || !witness.isActive) {
      throw new AppError('Witness must be an active user.', 400, 'INVALID_WITNESS');
    }
  }

  try {
    const created = await prisma.$transaction(async (tx) => {
      // Duplicate scheduled slot check when scheduledFor is provided
      if (data.scheduledFor) {
        const existingSlot = await tx.medicationAdministration.findFirst({
          where: {
            medicationRecordId: medicationId,
            scheduledFor: data.scheduledFor,
          },
          select: { id: true },
        });
        if (existingSlot) {
          throw new AppError(
            'An administration entry already exists for this scheduled slot.',
            409,
            'DUPLICATE_MAR_SLOT'
          );
        }
      }

      return tx.medicationAdministration.create({
        data: {
          medicationRecordId: medication.id,
          serviceUserId: medication.serviceUserId,
          medicationNameSnapshot: medication.medicationName,
          doseSnapshot: medication.dose,
          routeSnapshot: medication.route,
          frequencySnapshot: medication.frequency,
          instructionsSnapshot: medication.instructions,
          isPrnSnapshot: medication.isPrn,
          scheduledFor: data.scheduledFor,
          administeredAt: data.administeredAt,
          outcome: data.outcome,
          outcomeReason: data.outcomeReason,
          prnReason: data.prnReason,
          escalationRequired: data.escalationRequired,
          escalationNotes: data.escalationNotes,
          administeredById: actor.id,
          witnessedById: data.witnessedById,
        },
        select: ADMINISTRATION_SELECT,
      });
    });

    return enrichAdministration(created);
  } catch (err) {
    rethrowIfConflict(
      err,
      'An administration entry already exists for this scheduled slot.',
      'DUPLICATE_MAR_SLOT'
    );
  }
}

export async function addAdministrationCorrection(adminId, data, actor, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  return prisma.$transaction(async (tx) => {
    // Parent row-level lock prevents concurrent correctionNumber collisions
    await tx.$executeRaw`SELECT id FROM "medication_administrations" WHERE id = ${adminId} FOR UPDATE`;

    const admin = await tx.medicationAdministration.findUnique({
      where: { id: adminId },
      select: ADMINISTRATION_SELECT,
    });

    if (!admin) {
      throw new AppError('Administration record not found.', 404, 'RECORD_NOT_FOUND');
    }

    await assertAssignedServiceUserAccess(admin.serviceUserId, actor, prisma);

    const existingCorrections = admin.corrections || [];
    const latest =
      existingCorrections.length > 0 ? existingCorrections[existingCorrections.length - 1] : null;

    const previousValues = latest
      ? latest.correctedValues
      : {
          outcome: admin.outcome,
          outcomeReason: admin.outcomeReason,
          prnReason: admin.prnReason,
          escalationRequired: admin.escalationRequired,
          escalationNotes: admin.escalationNotes,
        };

    const correctedValues = {
      outcome: data.outcome,
      outcomeReason: data.outcomeReason ?? null,
      prnReason: data.prnReason !== undefined ? data.prnReason : previousValues.prnReason,
      escalationRequired:
        data.escalationRequired !== undefined
          ? data.escalationRequired
          : previousValues.escalationRequired,
      escalationNotes:
        data.escalationNotes !== undefined ? data.escalationNotes : previousValues.escalationNotes,
    };

    const nextNumber = (latest?.correctionNumber || 0) + 1;

    await tx.medicationAdministrationCorrection.create({
      data: {
        administrationId: adminId,
        correctionNumber: nextNumber,
        previousValues,
        correctedValues,
        correctionReason: data.correctionReason,
        correctedById: actor.id,
      },
    });

    const refreshed = await tx.medicationAdministration.findUnique({
      where: { id: adminId },
      select: ADMINISTRATION_SELECT,
    });

    return enrichAdministration(refreshed);
  });
}


// Only a medication with nothing recorded against it (no MAR, stock count, or review) can be deleted.
export async function deleteMedication(id, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const existing = await prisma.medicationRecord.findUnique({
    where: { id },
    select: { id: true, _count: { select: { administrations: true, stockCounts: true, reviews: true } } },
  });
  if (!existing) {
    throw new AppError('Medication record not found.', 404, 'RECORD_NOT_FOUND');
  }
  const c = existing._count;
  if (c.administrations + c.stockCounts + c.reviews > 0) {
    throw new AppError(
      'This medication already has MAR entries, stock counts, or reviews. Discontinue it instead.',
      409,
      'MEDICATION_HAS_RECORDS'
    );
  }
  await prisma.medicationRecord.delete({ where: { id } });
  return { deletedId: id };
}
