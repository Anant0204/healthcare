import { AppError } from '../utils/AppError.js';
import { migrateUserPolicyAcknowledgementsToStaff, rethrowIfConflict, syncLinkedUserEmail } from '../utils/staffLinking.js';
import { deactivateTerminatedLogin } from './userService.js';
import { attachmentDeleteOp, destroyStoredFiles, findAttachmentsForEntities } from './attachmentService.js';

const STAFF_USER_SELECT = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  isActive: true,
  role: { select: { id: true, name: true } },
};

const STAFF_INCLUDE = {
  user: { select: STAFF_USER_SELECT },
  createdBy: { select: { id: true, firstName: true, lastName: true } },
  updatedBy: { select: { id: true, firstName: true, lastName: true } },
};

function requireDb(prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }
}

function redactStaffHealthFields(staff, actor) {
  if (!staff) return staff;
  const canManage = actor?.permissions?.includes('staff_records:manage');
  if (canManage) {
    return { ...staff, healthRestricted: false };
  }
  const { disabilityNotes, allergies, reasonableAdjustments, ...rest } = staff;
  return { ...rest, healthRestricted: true };
}

export async function listLinkableUsers(prisma) {
  requireDb(prisma);
  return prisma.user.findMany({
    where: { isActive: true, staffProfile: null },
    select: STAFF_USER_SELECT,
    orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
  });
}

export async function listStaffProfiles(query, prisma, actor) {
  requireDb(prisma);
  const { page = 1, limit = 10, employmentStatus, department, search = '' } = query;
  const where = {};

  if (employmentStatus) where.employmentStatus = employmentStatus;
  if (department) where.department = { contains: department, mode: 'insensitive' };
  if (search) {
    where.OR = [
      { employeeCode: { contains: search, mode: 'insensitive' } },
      { firstName: { contains: search, mode: 'insensitive' } },
      { lastName: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
      { jobTitle: { contains: search, mode: 'insensitive' } },
    ];
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    prisma.staffProfile.findMany({
      where,
      include: STAFF_INCLUDE,
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      skip,
      take: limit,
    }),
    prisma.staffProfile.count({ where }),
  ]);

  return {
    items: items.map((item) => redactStaffHealthFields(item, actor)),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getStaffProfileById(id, prisma, actor) {
  requireDb(prisma);
  const staff = await prisma.staffProfile.findUnique({
    where: { id },
    include: {
      ...STAFF_INCLUDE,
      documents: { orderBy: [{ expiryDate: 'asc' }, { createdAt: 'desc' }] },
      trainingRecords: {
        include: { course: { select: { id: true, code: true, title: true, isMandatory: true } } },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!staff) {
    throw new AppError('Staff profile not found.', 404, 'STAFF_NOT_FOUND');
  }
  return redactStaffHealthFields(staff, actor);
}

export async function createStaffProfile(data, actor, prisma) {
  requireDb(prisma);

  try {
    return await prisma.$transaction(async (tx) => {
      let resolvedEmail = data.email.trim().toLowerCase();

      if (data.userId) {
        const user = await tx.user.findUnique({
          where: { id: data.userId },
          select: { id: true, email: true, staffProfile: { select: { id: true } } },
        });
        if (!user) {
          throw new AppError('Linked user account not found.', 400, 'USER_NOT_FOUND');
        }
        if (user.staffProfile) {
          throw new AppError('This user account is already linked to another staff profile.', 409, 'USER_ALREADY_LINKED');
        }
        await syncLinkedUserEmail(tx, user, resolvedEmail, data.confirmUserEmailSync);
        if (data.employmentStatus === 'TERMINATED') {
          await deactivateTerminatedLogin(tx, data.userId, actor);
        }
      }

      const created = await tx.staffProfile.create({
        data: {
          employeeCode: data.employeeCode,
          userId: data.userId ?? null,
          firstName: data.firstName,
          lastName: data.lastName,
          email: resolvedEmail,
          phone: data.phone ?? null,
          jobTitle: data.jobTitle,
          department: data.department ?? null,
          employmentType: data.employmentType ?? null,
          employmentStatus: data.employmentStatus ?? 'ACTIVE',
          startDate: data.startDate,
          endDate: data.endDate ?? null,
          nextOfKinName: data.nextOfKinName ?? null,
          nextOfKinRelationship: data.nextOfKinRelationship ?? null,
          nextOfKinPhone: data.nextOfKinPhone ?? null,
          nextOfKinEmail: data.nextOfKinEmail ?? null,
          nextOfKinAddress: data.nextOfKinAddress ?? null,
          disabilityNotes: data.disabilityNotes ?? null,
          allergies: data.allergies ?? null,
          reasonableAdjustments: data.reasonableAdjustments ?? null,
          createdById: actor.id,
        },
        include: STAFF_INCLUDE,
      });

      if (data.userId) {
        await migrateUserPolicyAcknowledgementsToStaff(tx, data.userId, created.id);
      }

      return created;
    });
  } catch (err) {
    rethrowIfConflict(err, 'Employee code or email already exists.', 'STAFF_CONFLICT');
  }
}

export async function updateStaffProfile(id, data, actor, prisma) {
  requireDb(prisma);

  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.staffProfile.findUnique({
        where: { id },
        select: {
          id: true,
          userId: true,
          email: true,
          startDate: true,
          employmentStatus: true,
          updatedAt: true,
        },
      });
      if (!existing) {
        throw new AppError('Staff profile not found.', 404, 'STAFF_NOT_FOUND');
      }

      const nextStartDate = data.startDate ?? existing.startDate;
      if (data.endDate && data.endDate < nextStartDate) {
        throw new AppError('End date must be on or after start date.', 400, 'INVALID_DATES');
      }

      const targetUserId = data.userId !== undefined ? data.userId : existing.userId;
      const nextEmail = data.email !== undefined ? data.email.trim().toLowerCase() : existing.email;

      let linkedUser = null;
      if (data.userId !== undefined && data.userId !== null && data.userId !== existing.userId) {
        const user = await tx.user.findUnique({
          where: { id: data.userId },
          select: { id: true, email: true, staffProfile: { select: { id: true } } },
        });
        if (!user) {
          throw new AppError('Linked user account not found.', 400, 'USER_NOT_FOUND');
        }
        if (user.staffProfile && user.staffProfile.id !== id) {
          throw new AppError('This user account is already linked to another staff profile.', 409, 'USER_ALREADY_LINKED');
        }
        linkedUser = user;
      }

      if (targetUserId && (data.email !== undefined || data.userId !== undefined)) {
        const userToCheck = linkedUser ?? (await tx.user.findUnique({
          where: { id: targetUserId },
          select: { id: true, email: true },
        }));
        await syncLinkedUserEmail(tx, userToCheck, nextEmail, data.confirmUserEmailSync);
      }

      const expectedUpdatedAt = data.expectedUpdatedAt ?? existing.updatedAt;
      const casResult = await tx.staffProfile.updateMany({
        where: { id, updatedAt: expectedUpdatedAt },
        data: {
          ...(data.userId !== undefined ? { userId: data.userId } : {}),
          ...(data.firstName !== undefined ? { firstName: data.firstName } : {}),
          ...(data.lastName !== undefined ? { lastName: data.lastName } : {}),
          ...(data.email !== undefined ? { email: nextEmail } : {}),
          ...(data.phone !== undefined ? { phone: data.phone } : {}),
          ...(data.jobTitle !== undefined ? { jobTitle: data.jobTitle } : {}),
          ...(data.department !== undefined ? { department: data.department } : {}),
          ...(data.employmentType !== undefined ? { employmentType: data.employmentType } : {}),
          ...(data.employmentStatus !== undefined ? { employmentStatus: data.employmentStatus } : {}),
          ...(data.startDate !== undefined ? { startDate: data.startDate } : {}),
          ...(data.endDate !== undefined ? { endDate: data.endDate } : {}),
          ...(data.nextOfKinName !== undefined ? { nextOfKinName: data.nextOfKinName } : {}),
          ...(data.nextOfKinRelationship !== undefined ? { nextOfKinRelationship: data.nextOfKinRelationship } : {}),
          ...(data.nextOfKinPhone !== undefined ? { nextOfKinPhone: data.nextOfKinPhone } : {}),
          ...(data.nextOfKinEmail !== undefined ? { nextOfKinEmail: data.nextOfKinEmail } : {}),
          ...(data.nextOfKinAddress !== undefined ? { nextOfKinAddress: data.nextOfKinAddress } : {}),
          ...(data.disabilityNotes !== undefined ? { disabilityNotes: data.disabilityNotes } : {}),
          ...(data.allergies !== undefined ? { allergies: data.allergies } : {}),
          ...(data.reasonableAdjustments !== undefined ? { reasonableAdjustments: data.reasonableAdjustments } : {}),
          updatedById: actor.id,
        },
      });
      if (casResult.count === 0) {
        throw new AppError(
          'This staff profile was modified by another user. Refresh and try again.',
          409,
          'VERSION_CONFLICT'
        );
      }

      // Only when the termination or the link is new, so later edits to a terminated
      // profile don't undo an administrator's decision to reactivate the login.
      const nextStatus = data.employmentStatus ?? existing.employmentStatus;
      const isNewlyTerminated =
        existing.employmentStatus !== 'TERMINATED' || targetUserId !== existing.userId;
      if (targetUserId && nextStatus === 'TERMINATED' && isNewlyTerminated) {
        await deactivateTerminatedLogin(tx, targetUserId, actor);
      }

      const updated = await tx.staffProfile.findUnique({
        where: { id },
        include: STAFF_INCLUDE,
      });

      if (data.userId && data.userId !== existing.userId) {
        await migrateUserPolicyAcknowledgementsToStaff(tx, data.userId, id);
      }

      return updated;
    });
  } catch (err) {
    rethrowIfConflict(err, 'Email or user link conflicts with an existing record.', 'STAFF_CONFLICT');
  }
}

export async function addStaffDocument(staffId, data, actorId, prisma) {
  requireDb(prisma);
  const staff = await prisma.staffProfile.findUnique({ where: { id: staffId }, select: { id: true } });
  if (!staff) {
    throw new AppError('Staff profile not found.', 404, 'STAFF_NOT_FOUND');
  }

  return prisma.staffDocument.create({
    data: {
      staffId,
      documentType: data.documentType,
      title: data.title,
      referenceNumber: data.referenceNumber ?? null,
      issuedDate: data.issuedDate ?? null,
      expiryDate: data.expiryDate ?? null,
      status: data.status ?? 'VALID',
      notes: data.notes ?? null,
      createdById: actorId,
    },
  });
}

export async function updateStaffDocument(staffId, docId, data, actorId, prisma) {
  requireDb(prisma);
  const existing = await prisma.staffDocument.findFirst({
    where: { id: docId, staffId },
    select: { id: true, issuedDate: true, expiryDate: true },
  });
  if (!existing) {
    throw new AppError('Staff document not found.', 404, 'STAFF_DOCUMENT_NOT_FOUND');
  }

  const nextIssued = data.issuedDate !== undefined ? data.issuedDate : existing.issuedDate;
  const nextExpiry = data.expiryDate !== undefined ? data.expiryDate : existing.expiryDate;
  if (nextIssued && nextExpiry && nextExpiry < nextIssued) {
    throw new AppError('Expiry date must be on or after issued date.', 400, 'INVALID_DATES');
  }

  return prisma.staffDocument.update({
    where: { id: docId },
    data: {
      ...(data.documentType !== undefined ? { documentType: data.documentType } : {}),
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.referenceNumber !== undefined ? { referenceNumber: data.referenceNumber } : {}),
      ...(data.issuedDate !== undefined ? { issuedDate: data.issuedDate } : {}),
      ...(data.expiryDate !== undefined ? { expiryDate: data.expiryDate } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
      updatedById: actorId,
    },
  });
}

export async function deleteStaffDocument(staffId, docId, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const existing = await prisma.staffDocument.findFirst({
    where: { id: docId, staffId },
    select: { id: true },
  });
  if (!existing) {
    throw new AppError('Staff document not found.', 404, 'RECORD_NOT_FOUND');
  }

  const files = await findAttachmentsForEntities([{ entityType: 'STAFF_DOCUMENT', entityId: docId }], prisma);
  await prisma.$transaction([attachmentDeleteOp(files, prisma), prisma.staffDocument.delete({ where: { id: docId } })]);
  await destroyStoredFiles(files);
  return { deletedId: docId };
}

export async function deleteStaffProfile(id, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const existing = await prisma.staffProfile.findUnique({
    where: { id },
    select: {
      id: true,
      hiredFrom: { select: { id: true } },
      _count: {
        select: {
          trainingRecords: true,
          complianceItems: true,
          policyAcks: true,
          supervisions: true,
        },
      },
    },
  });
  if (!existing) {
    throw new AppError('Staff profile not found.', 404, 'RECORD_NOT_FOUND');
  }

  const { trainingRecords, complianceItems, policyAcks, supervisions } = existing._count;
  if (trainingRecords + complianceItems + policyAcks + supervisions > 0 || existing.hiredFrom) {
    throw new AppError(
      'Cannot delete staff profile with linked training, compliance, policy acknowledgement, supervision, or hire records. Set employment status to TERMINATED instead.',
      409,
      'STAFF_HAS_HISTORICAL_RECORDS'
    );
  }

  const docs = await prisma.staffDocument.findMany({ where: { staffId: id }, select: { id: true } });
  const files = await findAttachmentsForEntities(
    [
      { entityType: 'STAFF_PROFILE', entityId: id },
      ...docs.map((d) => ({ entityType: 'STAFF_DOCUMENT', entityId: d.id })),
    ],
    prisma
  );

  await prisma.$transaction([
    attachmentDeleteOp(files, prisma),
    prisma.staffDocument.deleteMany({ where: { staffId: id } }),
    prisma.staffProfile.delete({ where: { id } }),
  ]);
  await destroyStoredFiles(files);

  return { deletedId: id };
}

