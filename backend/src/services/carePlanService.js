import { AppError } from '../utils/AppError.js';
import { attachmentDeleteOp, destroyStoredFiles, findAttachmentsForEntities } from './attachmentService.js';

const USER_PUBLIC_NAME_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
};

const SERVICE_USER_SUMMARY_SELECT = {
  id: true,
  referenceCode: true,
  firstName: true,
  lastName: true,
  preferredName: true,
  status: true,
};

const CARE_PLAN_LIST_SELECT = {
  id: true,
  planReference: true,
  serviceUserId: true,
  serviceUser: { select: SERVICE_USER_SUMMARY_SELECT },
  title: true,
  domain: true,
  status: true,
  currentVersion: true,
  startDate: true,
  nextReviewDate: true,
  lastReviewedAt: true,
  leadOwnerId: true,
  leadOwner: { select: USER_PUBLIC_NAME_SELECT },
  createdAt: true,
  updatedAt: true,
};

const CARE_PLAN_DETAIL_SELECT = {
  ...CARE_PLAN_LIST_SELECT,
  summary: true,
  goals: true,
  supportNeeds: true,
  preferences: true,
  archivedAt: true,
  createdById: true,
  updatedById: true,
  createdBy: { select: USER_PUBLIC_NAME_SELECT },
  updatedBy: { select: USER_PUBLIC_NAME_SELECT },
  versions: {
    select: {
      id: true,
      versionNumber: true,
      snapshot: true,
      changeReason: true,
      createdById: true,
      createdBy: { select: USER_PUBLIC_NAME_SELECT },
      createdAt: true,
    },
    orderBy: { versionNumber: 'desc' },
  },
  reviews: {
    select: {
      id: true,
      reviewedById: true,
      reviewedBy: { select: USER_PUBLIC_NAME_SELECT },
      reviewedAt: true,
      outcome: true,
      notes: true,
      nextReviewDate: true,
      resultingVersion: true,
    },
    orderBy: { reviewedAt: 'desc' },
  },
};

const ALLOWED_STATUS_TRANSITIONS = {
  DRAFT: ['ACTIVE', 'ARCHIVED'],
  ACTIVE: ['UNDER_REVIEW', 'ARCHIVED'],
  UNDER_REVIEW: ['ACTIVE', 'ARCHIVED'],
  ARCHIVED: ['ACTIVE'],
};

const REVIEW_REMINDER_DAYS = 14;

function buildSnapshot(plan) {
  return {
    title: plan.title,
    domain: plan.domain,
    summary: plan.summary,
    goals: plan.goals,
    supportNeeds: plan.supportNeeds,
    preferences: plan.preferences,
    nextReviewDate: plan.nextReviewDate instanceof Date
      ? plan.nextReviewDate.toISOString().slice(0, 10)
      : plan.nextReviewDate,
    leadOwnerId: plan.leadOwnerId,
  };
}

const CARE_WORKER_VISIBLE_STATUSES = ['ACTIVE', 'UNDER_REVIEW'];

function isRestrictedToOwnPlans(actor) {
  return actor?.role?.name === 'CARE_WORKER' || !actor?.permissions?.includes('service_users:view');
}

async function buildRestrictedCarePlanWhere(actor, requestedStatus, prisma) {
  const assignments = await prisma.serviceUserAssignment.findMany({
    where: { userId: actor.id },
    select: { serviceUserId: true, isActive: true },
  });

  const activeServiceUserIds = [];
  const allAssignedServiceUserIds = new Set();

  for (const a of assignments) {
    allAssignedServiceUserIds.add(a.serviceUserId);
    if (a.isActive) {
      activeServiceUserIds.push(a.serviceUserId);
    }
  }

  const allowedStatuses = requestedStatus
    ? CARE_WORKER_VISIBLE_STATUSES.includes(requestedStatus)
      ? [requestedStatus]
      : []
    : CARE_WORKER_VISIBLE_STATUSES;

  const assignedList = Array.from(allAssignedServiceUserIds);

  return {
    status: { in: allowedStatuses },
    OR: [
      ...(activeServiceUserIds.length > 0
        ? [{ serviceUserId: { in: activeServiceUserIds } }]
        : []),
      {
        AND: [
          { leadOwnerId: actor.id },
          ...(assignedList.length > 0
            ? [{ serviceUserId: { notIn: assignedList } }]
            : []),
        ],
      },
    ],
  };
}

export async function listCarePlanOwners(prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  return prisma.user.findMany({
    where: { isActive: true },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      role: { select: { name: true } },
    },
    orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
  });
}

export async function listCarePlans(
  { page, limit, serviceUserId, status, reviewDueOnly, search },
  actor,
  prisma
) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const dueCutoff = new Date();
  dueCutoff.setUTCHours(23, 59, 59, 999);
  dueCutoff.setUTCDate(dueCutoff.getUTCDate() + REVIEW_REMINDER_DAYS);

  const restricted = isRestrictedToOwnPlans(actor);
  const restrictedWhere = restricted
    ? await buildRestrictedCarePlanWhere(actor, status, prisma)
    : null;

  const andConditions = [];
  if (restricted) {
    andConditions.push(restrictedWhere);
  } else if (status) {
    andConditions.push({ status });
  }
  if (reviewDueOnly) {
    andConditions.push({
      status: { in: ['ACTIVE', 'UNDER_REVIEW'] },
      nextReviewDate: { lte: dueCutoff },
    });
  }
  if (search) {
    andConditions.push({
      OR: [
        { planReference: { contains: search, mode: 'insensitive' } },
        { title: { contains: search, mode: 'insensitive' } },
        { domain: { contains: search, mode: 'insensitive' } },
      ],
    });
  }

  const where = {
    ...(serviceUserId ? { serviceUserId } : {}),
    ...(andConditions.length > 0 ? { AND: andConditions } : {}),
  };

  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    prisma.carePlan.findMany({
      where,
      select: CARE_PLAN_LIST_SELECT,
      orderBy: [{ nextReviewDate: 'asc' }, { updatedAt: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.carePlan.count({ where }),
  ]);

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

export async function getCarePlanById(id, actor, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const carePlan = await prisma.carePlan.findUnique({
    where: { id },
    select: CARE_PLAN_DETAIL_SELECT,
  });

  if (!carePlan) {
    throw new AppError('Care plan not found.', 404, 'RECORD_NOT_FOUND');
  }

  if (isRestrictedToOwnPlans(actor)) {
    if (!CARE_WORKER_VISIBLE_STATUSES.includes(carePlan.status)) {
      throw new AppError(
        'You do not have permission to access this care plan.',
        403,
        'FORBIDDEN'
      );
    }

    const assignments = await prisma.serviceUserAssignment.findMany({
      where: {
        serviceUserId: carePlan.serviceUserId,
        userId: actor.id,
      },
      select: { isActive: true },
    });

    if (assignments.length > 0) {
      const hasActive = assignments.some((a) => a.isActive === true);
      if (!hasActive) {
        throw new AppError(
          'Your assignment for this service user has been revoked.',
          403,
          'FORBIDDEN'
        );
      }
    } else if (carePlan.leadOwnerId !== actor.id) {
      throw new AppError(
        'You do not have permission to access this care plan.',
        403,
        'FORBIDDEN'
      );
    }
  }

  return carePlan;
}

export async function createCarePlan(data, actorId, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const [serviceUser, leadOwner, existingRef] = await Promise.all([
    prisma.serviceUser.findUnique({
      where: { id: data.serviceUserId },
      select: { id: true, status: true },
    }),
    prisma.user.findUnique({
      where: { id: data.leadOwnerId },
      select: { id: true, isActive: true },
    }),
    prisma.carePlan.findUnique({
      where: { planReference: data.planReference },
      select: { id: true },
    }),
  ]);

  if (!serviceUser) {
    throw new AppError('Selected service user was not found.', 404, 'RECORD_NOT_FOUND');
  }
  if (serviceUser.status === 'ARCHIVED') {
    throw new AppError(
      'Cannot create a care plan for an archived service user.',
      400,
      'ARCHIVED_SERVICE_USER'
    );
  }
  if (!leadOwner || !leadOwner.isActive) {
    throw new AppError('Selected lead owner must be an active user.', 400, 'INVALID_LEAD_OWNER');
  }
  if (existingRef) {
    throw new AppError(
      `A care plan with reference "${data.planReference}" already exists.`,
      409,
      'DUPLICATE_PLAN_REFERENCE'
    );
  }

  return prisma.$transaction(async (tx) => {
    const created = await tx.carePlan.create({
      data: {
        planReference: data.planReference,
        serviceUserId: data.serviceUserId,
        title: data.title,
        domain: data.domain,
        summary: data.summary,
        goals: data.goals,
        supportNeeds: data.supportNeeds,
        preferences: data.preferences,
        status: 'DRAFT',
        currentVersion: 1,
        startDate: data.startDate,
        nextReviewDate: data.nextReviewDate,
        leadOwnerId: data.leadOwnerId,
        createdById: actorId,
      },
      select: { id: true },
    });

    await tx.carePlanVersion.create({
      data: {
        carePlanId: created.id,
        versionNumber: 1,
        snapshot: buildSnapshot(data),
        changeReason: 'Initial care plan created',
        createdById: actorId,
      },
    });

    return tx.carePlan.findUnique({
      where: { id: created.id },
      select: CARE_PLAN_DETAIL_SELECT,
    });
  });
}

export async function updateCarePlan(id, data, actorId, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const existing = await prisma.carePlan.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      currentVersion: true,
      startDate: true,
      title: true,
      domain: true,
      summary: true,
      goals: true,
      supportNeeds: true,
      preferences: true,
      nextReviewDate: true,
      leadOwnerId: true,
    },
  });

  if (!existing) {
    throw new AppError('Care plan not found.', 404, 'RECORD_NOT_FOUND');
  }

  if (existing.status === 'ARCHIVED') {
    throw new AppError(
      'Archived care plans cannot be edited. Restore the plan first.',
      400,
      'CANNOT_EDIT_ARCHIVED_PLAN'
    );
  }

  if (data.nextReviewDate && data.nextReviewDate < existing.startDate) {
    throw new AppError(
      'Next review date cannot be earlier than the care plan start date.',
      400,
      'VALIDATION_ERROR'
    );
  }

  if (data.leadOwnerId) {
    const owner = await prisma.user.findUnique({
      where: { id: data.leadOwnerId },
      select: { id: true, isActive: true },
    });
    if (!owner || !owner.isActive) {
      throw new AppError('Selected lead owner must be an active user.', 400, 'INVALID_LEAD_OWNER');
    }
  }

  const nextState = {
    title: data.title ?? existing.title,
    domain: data.domain ?? existing.domain,
    summary: data.summary ?? existing.summary,
    goals: data.goals ?? existing.goals,
    supportNeeds: data.supportNeeds ?? existing.supportNeeds,
    preferences: data.preferences !== undefined ? data.preferences : existing.preferences,
    nextReviewDate: data.nextReviewDate ?? existing.nextReviewDate,
    leadOwnerId: data.leadOwnerId ?? existing.leadOwnerId,
  };

  const nextVersion = data.expectedVersion + 1;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.carePlan.updateMany({
      where: {
        id,
        currentVersion: data.expectedVersion,
      },
      data: {
        ...nextState,
        currentVersion: nextVersion,
        updatedById: actorId,
      },
    });

    if (updated.count === 0) {
      throw new AppError(
        'This care plan was modified by another user. Please refresh and try again.',
        409,
        'VERSION_CONFLICT'
      );
    }

    await tx.carePlanVersion.create({
      data: {
        carePlanId: id,
        versionNumber: nextVersion,
        snapshot: buildSnapshot(nextState),
        changeReason: data.changeReason,
        createdById: actorId,
      },
    });

    return tx.carePlan.findUnique({
      where: { id },
      select: CARE_PLAN_DETAIL_SELECT,
    });
  });
}

export async function addCarePlanReview(id, data, actorId, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "care_plans" WHERE id = ${id} FOR UPDATE`;

    const existing = await tx.carePlan.findUnique({
      where: { id },
      select: { id: true, status: true, currentVersion: true },
    });

    if (!existing) {
      throw new AppError('Care plan not found.', 404, 'RECORD_NOT_FOUND');
    }

    if (existing.status === 'ARCHIVED') {
      throw new AppError('Cannot record a review on an archived care plan.', 400, 'CANNOT_REVIEW_ARCHIVED_PLAN');
    }

    const nextStatus =
      data.outcome === 'ESCALATED_FOR_CLINICAL_REVIEW' && existing.status === 'ACTIVE'
        ? 'UNDER_REVIEW'
        : existing.status;

    await tx.carePlanReview.create({
      data: {
        carePlanId: id,
        reviewedById: actorId,
        outcome: data.outcome,
        notes: data.notes,
        nextReviewDate: data.nextReviewDate,
        resultingVersion: existing.currentVersion,
      },
    });

    await tx.carePlan.update({
      where: { id },
      data: {
        lastReviewedAt: new Date(),
        nextReviewDate: data.nextReviewDate,
        status: nextStatus,
        updatedById: actorId,
      },
    });

    return tx.carePlan.findUnique({
      where: { id },
      select: CARE_PLAN_DETAIL_SELECT,
    });
  });
}

export async function updateCarePlanStatus(id, nextStatus, actorId, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const existing = await prisma.carePlan.findUnique({
    where: { id },
    select: { id: true, status: true, archivedAt: true },
  });

  if (!existing) {
    throw new AppError('Care plan not found.', 404, 'RECORD_NOT_FOUND');
  }

  const allowed = ALLOWED_STATUS_TRANSITIONS[existing.status] || [];
  if (!allowed.includes(nextStatus)) {
    throw new AppError(
      `Cannot transition care plan from ${existing.status} to ${nextStatus}.`,
      400,
      'INVALID_STATUS_TRANSITION'
    );
  }

  const archivedAt = nextStatus === 'ARCHIVED' ? existing.archivedAt || new Date() : null;

  return prisma.carePlan.update({
    where: { id },
    data: {
      status: nextStatus,
      archivedAt,
      updatedById: actorId,
    },
    select: CARE_PLAN_DETAIL_SELECT,
  });
}


// Only a DRAFT with nothing recorded against it can be deleted (e.g. created by mistake).
export async function deleteCarePlan(id, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const existing = await prisma.carePlan.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      _count: { select: { reviews: true, dailyCareNotes: true, foodNutritionRecords: true, familyShares: true } },
    },
  });
  if (!existing) {
    throw new AppError('Care plan not found.', 404, 'RECORD_NOT_FOUND');
  }
  if (existing.status !== 'DRAFT') {
    throw new AppError('Only DRAFT care plans can be deleted. Archive active plans instead.', 409, 'RECORD_LOCKED');
  }
  const c = existing._count;
  if (c.reviews + c.dailyCareNotes + c.foodNutritionRecords + c.familyShares > 0) {
    throw new AppError(
      'This care plan already has reviews, care notes, nutrition records, or family shares. Archive it instead.',
      409,
      'CARE_PLAN_HAS_RECORDS'
    );
  }
  const files = await findAttachmentsForEntities([{ entityType: 'CARE_PLAN', entityId: id }], prisma);
  await prisma.$transaction([attachmentDeleteOp(files, prisma), prisma.carePlan.delete({ where: { id } })]);
  await destroyStoredFiles(files);
  return { deletedId: id };
}
