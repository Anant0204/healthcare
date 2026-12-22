import { AppError } from '../utils/AppError.js';
import { attachmentDeleteOp, destroyStoredFiles, findAttachmentsForEntities } from './attachmentService.js';

const SUPERVISION_INCLUDE = {
  staffProfile: {
    select: {
      id: true,
      employeeCode: true,
      firstName: true,
      lastName: true,
      jobTitle: true,
      department: true,
      userId: true,
    },
  },
  supervisor: { select: { id: true, firstName: true, lastName: true, email: true } },
  acknowledgedBy: { select: { id: true, firstName: true, lastName: true } },
  createdBy: { select: { id: true, firstName: true, lastName: true } },
};

function requireDb(prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }
}

export async function listSupervisions(query, prisma) {
  requireDb(prisma);
  const { page = 1, limit = 20, staffProfileId, sessionType, status, overdue } = query;
  const where = {};

  if (staffProfileId) where.staffProfileId = staffProfileId;
  if (sessionType) where.sessionType = sessionType;
  if (status) where.status = status;
  if (overdue) {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    where.nextSessionDue = { lt: today };
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    prisma.staffSupervision.findMany({
      where,
      include: SUPERVISION_INCLUDE,
      orderBy: [{ sessionDate: 'desc' }, { createdAt: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.staffSupervision.count({ where }),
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

export async function listMySupervisions(actorId, prisma) {
  requireDb(prisma);
  const staffProfile = await prisma.staffProfile.findUnique({
    where: { userId: actorId },
    select: { id: true },
  });

  if (!staffProfile) {
    return { items: [], pendingCount: 0, linked: false };
  }

  const items = await prisma.staffSupervision.findMany({
    where: {
      staffProfileId: staffProfile.id,
      status: { in: ['SUBMITTED', 'ACKNOWLEDGED'] },
    },
    include: SUPERVISION_INCLUDE,
    orderBy: [{ sessionDate: 'desc' }, { createdAt: 'desc' }],
  });

  const pendingCount = items.filter((item) => item.status === 'SUBMITTED').length;
  return { items, pendingCount, linked: true };
}

export async function getSupervisionById(id, actor, prisma) {
  requireDb(prisma);
  const record = await prisma.staffSupervision.findUnique({
    where: { id },
    include: SUPERVISION_INCLUDE,
  });
  if (!record) {
    throw new AppError('Supervision record not found.', 404, 'NOT_FOUND');
  }

  const isManager = actor?.permissions?.includes('staff_records:manage');
  const isOwner = record.staffProfile?.userId && record.staffProfile.userId === actor?.id;
  if (!isManager && !isOwner) {
    throw new AppError('You do not have permission to view this supervision.', 403, 'FORBIDDEN');
  }
  if (!isManager && record.status === 'DRAFT') {
    throw new AppError('This supervision is still a draft.', 403, 'FORBIDDEN');
  }

  return record;
}

export async function createSupervision(data, actorId, prisma) {
  requireDb(prisma);
  const staff = await prisma.staffProfile.findUnique({
    where: { id: data.staffProfileId },
    select: { id: true },
  });
  if (!staff) {
    throw new AppError('Staff profile not found.', 404, 'STAFF_NOT_FOUND');
  }

  const supervisorId = data.supervisorId || actorId;
  return prisma.staffSupervision.create({
    data: {
      staffProfileId: data.staffProfileId,
      supervisorId,
      sessionType: data.sessionType,
      sessionDate: data.sessionDate,
      location: data.location ?? null,
      wellbeing: data.wellbeing ?? null,
      performance: data.performance ?? null,
      trainingNeeds: data.trainingNeeds ?? null,
      discussionNotes: data.discussionNotes,
      agreedActions: data.agreedActions ?? null,
      outcome: data.outcome ?? null,
      nextSessionDue: data.nextSessionDue ?? null,
      status: 'DRAFT',
      createdById: actorId,
    },
    include: SUPERVISION_INCLUDE,
  });
}

export async function updateSupervision(id, data, actorId, prisma) {
  requireDb(prisma);
  const existing = await prisma.staffSupervision.findUnique({
    where: { id },
    select: { id: true, status: true },
  });
  if (!existing) {
    throw new AppError('Supervision record not found.', 404, 'NOT_FOUND');
  }
  if (existing.status !== 'DRAFT') {
    throw new AppError(
      'Only DRAFT supervisions can be edited. Submitted or acknowledged records are locked.',
      409,
      'RECORD_LOCKED'
    );
  }

  return prisma.staffSupervision.update({
    where: { id },
    data: {
      ...(data.sessionType !== undefined ? { sessionType: data.sessionType } : {}),
      ...(data.sessionDate !== undefined ? { sessionDate: data.sessionDate } : {}),
      ...(data.location !== undefined ? { location: data.location } : {}),
      ...(data.wellbeing !== undefined ? { wellbeing: data.wellbeing } : {}),
      ...(data.performance !== undefined ? { performance: data.performance } : {}),
      ...(data.trainingNeeds !== undefined ? { trainingNeeds: data.trainingNeeds } : {}),
      ...(data.discussionNotes !== undefined ? { discussionNotes: data.discussionNotes } : {}),
      ...(data.agreedActions !== undefined ? { agreedActions: data.agreedActions } : {}),
      ...(data.outcome !== undefined ? { outcome: data.outcome } : {}),
      ...(data.nextSessionDue !== undefined ? { nextSessionDue: data.nextSessionDue } : {}),
      updatedById: actorId,
    },
    include: SUPERVISION_INCLUDE,
  });
}

export async function submitSupervision(id, actorId, prisma) {
  requireDb(prisma);
  const existing = await prisma.staffSupervision.findUnique({
    where: { id },
    select: { id: true, status: true },
  });
  if (!existing) {
    throw new AppError('Supervision record not found.', 404, 'NOT_FOUND');
  }
  if (existing.status !== 'DRAFT') {
    throw new AppError('Supervision has already been submitted.', 409, 'ALREADY_SUBMITTED');
  }

  return prisma.staffSupervision.update({
    where: { id },
    data: {
      status: 'SUBMITTED',
      submittedAt: new Date(),
      updatedById: actorId,
    },
    include: SUPERVISION_INCLUDE,
  });
}

export async function acknowledgeSupervision(id, data, actorId, prisma) {
  requireDb(prisma);
  const existing = await prisma.staffSupervision.findUnique({
    where: { id },
    include: { staffProfile: { select: { userId: true } } },
  });
  if (!existing) {
    throw new AppError('Supervision record not found.', 404, 'NOT_FOUND');
  }
  if (!existing.staffProfile?.userId || existing.staffProfile.userId !== actorId) {
    throw new AppError('Only the supervised staff member can acknowledge this record.', 403, 'FORBIDDEN');
  }
  if (existing.status === 'ACKNOWLEDGED') {
    throw new AppError('This supervision has already been acknowledged.', 409, 'ALREADY_ACKNOWLEDGED');
  }
  if (existing.status !== 'SUBMITTED') {
    throw new AppError('Only submitted supervisions can be acknowledged.', 409, 'INVALID_STATUS');
  }

  return prisma.staffSupervision.update({
    where: { id },
    data: {
      status: 'ACKNOWLEDGED',
      staffAgrees: data.staffAgrees,
      staffComments: data.staffComments ?? null,
      acknowledgedAt: new Date(),
      acknowledgedByUserId: actorId,
    },
    include: SUPERVISION_INCLUDE,
  });
}

// Only drafts can be deleted (e.g. created by mistake); submitted records are part of the staff file.
export async function deleteSupervision(id, prisma) {
  requireDb(prisma);
  const existing = await prisma.staffSupervision.findUnique({
    where: { id },
    select: { id: true, status: true },
  });
  if (!existing) {
    throw new AppError('Supervision record not found.', 404, 'NOT_FOUND');
  }
  if (existing.status !== 'DRAFT') {
    throw new AppError(
      'Only DRAFT supervisions can be deleted. Submitted or acknowledged records are kept for the staff file.',
      409,
      'RECORD_LOCKED'
    );
  }
  const files = await findAttachmentsForEntities([{ entityType: 'SUPERVISION', entityId: id }], prisma);
  await prisma.$transaction([attachmentDeleteOp(files, prisma), prisma.staffSupervision.delete({ where: { id } })]);
  await destroyStoredFiles(files);
  return { deletedId: id };
}
