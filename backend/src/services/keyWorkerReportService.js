import { AppError } from '../utils/AppError.js';
import { attachmentDeleteOp, destroyStoredFiles, findAttachmentsForEntities } from './attachmentService.js';
import { assertAssignedServiceUserAccess, getAssignedServiceUserFilter } from '../utils/assignmentAccess.js';

const REPORT_INCLUDE = {
  serviceUser: {
    select: { id: true, referenceCode: true, firstName: true, lastName: true },
  },
  keyWorker: { select: { id: true, firstName: true, lastName: true, email: true } },
  reviewedBy: { select: { id: true, firstName: true, lastName: true } },
};

function requireDb(prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }
}

export async function listKeyWorkerReports(query, actor, prisma) {
  requireDb(prisma);
  const { page = 1, limit = 20, serviceUserId, status, periodStart, periodEnd } = query;
  const where = {};

  const assignedIds = await getAssignedServiceUserFilter(actor, prisma);
  if (assignedIds !== null) {
    if (serviceUserId && !assignedIds.includes(serviceUserId)) {
      return { items: [], pagination: { page, limit, total: 0, totalPages: 1 } };
    }
    where.serviceUserId = serviceUserId || { in: assignedIds };
  } else if (serviceUserId) {
    where.serviceUserId = serviceUserId;
  }

  if (status) where.status = status;
  if (periodStart) where.periodStart = { gte: periodStart };
  if (periodEnd) where.periodEnd = { lte: periodEnd };

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    prisma.keyWorkerReport.findMany({
      where,
      include: REPORT_INCLUDE,
      orderBy: [{ periodEnd: 'desc' }, { createdAt: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.keyWorkerReport.count({ where }),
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

export async function getKeyWorkerReportById(id, actor, prisma) {
  requireDb(prisma);
  const report = await prisma.keyWorkerReport.findUnique({
    where: { id },
    include: REPORT_INCLUDE,
  });
  if (!report) {
    throw new AppError('Key worker report not found.', 404, 'NOT_FOUND');
  }
  await assertAssignedServiceUserAccess(report.serviceUserId, actor, prisma);
  return report;
}

export async function createKeyWorkerReport(data, actor, prisma) {
  requireDb(prisma);
  const su = await prisma.serviceUser.findUnique({
    where: { id: data.serviceUserId },
    select: { id: true },
  });
  if (!su) {
    throw new AppError('Service user not found.', 404, 'NOT_FOUND');
  }
  await assertAssignedServiceUserAccess(data.serviceUserId, actor, prisma);

  return prisma.keyWorkerReport.create({
    data: {
      serviceUserId: data.serviceUserId,
      keyWorkerId: actor.id,
      periodStart: data.periodStart,
      periodEnd: data.periodEnd,
      healthAndWellbeing: data.healthAndWellbeing,
      activitiesAndInterests: data.activitiesAndInterests ?? null,
      familyAndRelationships: data.familyAndRelationships ?? null,
      goalsProgress: data.goalsProgress ?? null,
      concerns: data.concerns ?? null,
      nextSteps: data.nextSteps ?? null,
      status: 'DRAFT',
    },
    include: REPORT_INCLUDE,
  });
}

export async function updateKeyWorkerReport(id, data, actor, prisma) {
  requireDb(prisma);
  const existing = await prisma.keyWorkerReport.findUnique({
    where: { id },
    select: { id: true, serviceUserId: true, status: true, periodStart: true, periodEnd: true },
  });
  if (!existing) {
    throw new AppError('Key worker report not found.', 404, 'NOT_FOUND');
  }
  await assertAssignedServiceUserAccess(existing.serviceUserId, actor, prisma);
  if (existing.status !== 'DRAFT') {
    throw new AppError(
      'Only DRAFT reports can be edited. Submitted or reviewed reports are locked.',
      409,
      'RECORD_LOCKED'
    );
  }

  const nextStart = data.periodStart ?? existing.periodStart;
  const nextEnd = data.periodEnd ?? existing.periodEnd;
  if (nextEnd < nextStart) {
    throw new AppError('Period end must be on or after period start.', 400, 'INVALID_DATES');
  }

  return prisma.keyWorkerReport.update({
    where: { id },
    data: {
      ...(data.periodStart !== undefined ? { periodStart: data.periodStart } : {}),
      ...(data.periodEnd !== undefined ? { periodEnd: data.periodEnd } : {}),
      ...(data.healthAndWellbeing !== undefined ? { healthAndWellbeing: data.healthAndWellbeing } : {}),
      ...(data.activitiesAndInterests !== undefined ? { activitiesAndInterests: data.activitiesAndInterests } : {}),
      ...(data.familyAndRelationships !== undefined ? { familyAndRelationships: data.familyAndRelationships } : {}),
      ...(data.goalsProgress !== undefined ? { goalsProgress: data.goalsProgress } : {}),
      ...(data.concerns !== undefined ? { concerns: data.concerns } : {}),
      ...(data.nextSteps !== undefined ? { nextSteps: data.nextSteps } : {}),
    },
    include: REPORT_INCLUDE,
  });
}

export async function submitKeyWorkerReport(id, actor, prisma) {
  requireDb(prisma);
  const existing = await prisma.keyWorkerReport.findUnique({
    where: { id },
    select: { id: true, serviceUserId: true, status: true },
  });
  if (!existing) {
    throw new AppError('Key worker report not found.', 404, 'NOT_FOUND');
  }
  await assertAssignedServiceUserAccess(existing.serviceUserId, actor, prisma);
  if (existing.status !== 'DRAFT') {
    throw new AppError('Report has already been submitted or reviewed.', 409, 'RECORD_LOCKED');
  }

  return prisma.keyWorkerReport.update({
    where: { id },
    data: { status: 'SUBMITTED', submittedAt: new Date() },
    include: REPORT_INCLUDE,
  });
}

export async function reviewKeyWorkerReport(id, data, actor, prisma) {
  requireDb(prisma);
  const existing = await prisma.keyWorkerReport.findUnique({
    where: { id },
    select: { id: true, serviceUserId: true, status: true },
  });
  if (!existing) {
    throw new AppError('Key worker report not found.', 404, 'NOT_FOUND');
  }
  if (existing.status === 'REVIEWED') {
    throw new AppError('Report has already been reviewed.', 409, 'ALREADY_REVIEWED');
  }
  if (existing.status !== 'SUBMITTED') {
    throw new AppError('Only submitted reports can be reviewed.', 409, 'INVALID_STATUS');
  }

  return prisma.keyWorkerReport.update({
    where: { id },
    data: {
      status: 'REVIEWED',
      reviewedById: actor.id,
      reviewedAt: new Date(),
      reviewNotes: data.reviewNotes ?? null,
    },
    include: REPORT_INCLUDE,
  });
}

// Only drafts can be deleted; submitted and reviewed reports are part of the care record.
export async function deleteKeyWorkerReport(id, actor, prisma) {
  requireDb(prisma);
  const existing = await prisma.keyWorkerReport.findUnique({
    where: { id },
    select: { id: true, serviceUserId: true, status: true },
  });
  if (!existing) {
    throw new AppError('Key worker report not found.', 404, 'NOT_FOUND');
  }
  await assertAssignedServiceUserAccess(existing.serviceUserId, actor, prisma);
  if (existing.status !== 'DRAFT') {
    throw new AppError(
      'Only DRAFT reports can be deleted. Submitted or reviewed reports are kept in the care record.',
      409,
      'RECORD_LOCKED'
    );
  }
  const files = await findAttachmentsForEntities([{ entityType: 'KEY_WORKER_REPORT', entityId: id }], prisma);
  await prisma.$transaction([attachmentDeleteOp(files, prisma), prisma.keyWorkerReport.delete({ where: { id } })]);
  await destroyStoredFiles(files);
  return { deletedId: id };
}
