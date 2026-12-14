import { AppError } from '../utils/AppError.js';
import { rethrowIfConflict } from '../utils/staffLinking.js';

function requireDb(prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }
}

export async function listAudits(query, prisma) {
  requireDb(prisma);
  const { page = 1, limit = 10, status, auditorId, serviceUserId, search = '' } = query;
  const where = {};

  if (status) where.status = status;
  if (auditorId) where.auditorId = auditorId;
  if (serviceUserId) where.serviceUserId = serviceUserId;
  if (search) {
    where.OR = [
      { auditRef: { contains: search, mode: 'insensitive' } },
      { title: { contains: search, mode: 'insensitive' } },
      { auditType: { contains: search, mode: 'insensitive' } },
    ];
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    prisma.auditRecord.findMany({
      where,
      include: {
        auditor: { select: { id: true, firstName: true, lastName: true } },
        serviceUser: { select: { id: true, referenceCode: true, firstName: true, lastName: true } },
        _count: { select: { findings: true } },
      },
      orderBy: [{ auditDate: 'desc' }, { createdAt: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.auditRecord.count({ where }),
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

export async function getAuditById(id, prisma) {
  requireDb(prisma);
  const audit = await prisma.auditRecord.findUnique({
    where: { id },
    include: {
      auditor: { select: { id: true, firstName: true, lastName: true } },
      serviceUser: { select: { id: true, referenceCode: true, firstName: true, lastName: true } },
      createdBy: { select: { id: true, firstName: true, lastName: true } },
      findings: {
        orderBy: { findingNumber: 'asc' },
        include: {
          createdBy: { select: { id: true, firstName: true, lastName: true } },
          actionPlans: {
            include: { owner: { select: { id: true, firstName: true, lastName: true } } },
            orderBy: { dueDate: 'asc' },
          },
        },
      },
    },
  });

  if (!audit) {
    throw new AppError('Audit record not found.', 404, 'AUDIT_NOT_FOUND');
  }
  return audit;
}

export async function createAudit(data, actorId, prisma) {
  requireDb(prisma);
  const auditor = await prisma.user.findUnique({
    where: { id: data.auditorId },
    select: { id: true, isActive: true },
  });
  if (!auditor || !auditor.isActive) {
    throw new AppError('Selected auditor is invalid or inactive.', 400, 'INVALID_AUDITOR');
  }

  if (data.serviceUserId) {
    const su = await prisma.serviceUser.findUnique({ where: { id: data.serviceUserId }, select: { id: true } });
    if (!su) {
      throw new AppError('Referenced service user not found.', 404, 'SERVICE_USER_NOT_FOUND');
    }
  }

  try {
    return await prisma.auditRecord.create({
      data: {
        auditRef: data.auditRef,
        title: data.title,
        auditType: data.auditType,
        scopeSummary: data.scopeSummary ?? null,
        auditDate: data.auditDate,
        status: data.status ?? 'PLANNED',
        auditorId: data.auditorId,
        serviceUserId: data.serviceUserId ?? null,
        completedAt: data.status === 'COMPLETED' ? new Date() : null,
        createdById: actorId,
      },
      include: {
        auditor: { select: { id: true, firstName: true, lastName: true } },
        serviceUser: { select: { id: true, referenceCode: true, firstName: true, lastName: true } },
      },
    });
  } catch (err) {
    rethrowIfConflict(err, 'An audit record with this reference already exists.', 'DUPLICATE_AUDIT_REF');
  }
}

export async function updateAudit(id, data, actorId, prisma) {
  requireDb(prisma);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.auditRecord.findUnique({
      where: { id },
      select: { id: true, status: true, serviceUserId: true, completedAt: true, updatedAt: true },
    });
    if (!existing) {
      throw new AppError('Audit record not found.', 404, 'AUDIT_NOT_FOUND');
    }

    if (data.auditorId) {
      const auditor = await tx.user.findUnique({
        where: { id: data.auditorId },
        select: { id: true, isActive: true },
      });
      if (!auditor || !auditor.isActive) {
        throw new AppError('Selected auditor is invalid or inactive.', 400, 'INVALID_AUDITOR');
      }
    }

    if (data.serviceUserId) {
      const su = await tx.serviceUser.findUnique({ where: { id: data.serviceUserId }, select: { id: true } });
      if (!su) {
        throw new AppError('Referenced service user not found.', 404, 'SERVICE_USER_NOT_FOUND');
      }
    }

    const nextServiceUserId = data.serviceUserId !== undefined ? data.serviceUserId : existing.serviceUserId;
    if (nextServiceUserId !== existing.serviceUserId) {
      const conflictingPlan = await tx.actionPlan.findFirst({
        where: {
          sourceModule: 'AUDIT',
          auditFinding: { auditId: id },
          ...(nextServiceUserId === null
            ? { serviceUserId: { not: null } }
            : { OR: [{ serviceUserId: { not: nextServiceUserId } }, { serviceUserId: null }] }),
        },
        select: { id: true },
      });
      if (conflictingPlan) {
        throw new AppError(
          'Cannot change audit serviceUserId while inconsistent action plans exist.',
          409,
          'AUDIT_ACTION_PLAN_CONFLICT'
        );
      }
    }

    const nextStatus = data.status ?? existing.status;
    let nextCompletedAt = existing.completedAt;
    if (data.status !== undefined) {
      nextCompletedAt = nextStatus === 'COMPLETED' ? existing.completedAt || new Date() : null;
    }

    const expectedUpdatedAt = data.expectedUpdatedAt ?? existing.updatedAt;
    const casResult = await tx.auditRecord.updateMany({
      where: { id, updatedAt: expectedUpdatedAt },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.auditType !== undefined ? { auditType: data.auditType } : {}),
        ...(data.scopeSummary !== undefined ? { scopeSummary: data.scopeSummary } : {}),
        ...(data.auditDate !== undefined ? { auditDate: data.auditDate } : {}),
        ...(data.status !== undefined ? { status: data.status, completedAt: nextCompletedAt } : {}),
        ...(data.auditorId !== undefined ? { auditorId: data.auditorId } : {}),
        ...(data.serviceUserId !== undefined ? { serviceUserId: data.serviceUserId } : {}),
        updatedById: actorId,
      },
    });
    if (casResult.count === 0) {
      throw new AppError(
        'This audit record was modified by another user. Refresh and try again.',
        409,
        'VERSION_CONFLICT'
      );
    }

    return tx.auditRecord.findUnique({
      where: { id },
      include: {
        auditor: { select: { id: true, firstName: true, lastName: true } },
        serviceUser: { select: { id: true, referenceCode: true, firstName: true, lastName: true } },
      },
    });
  });
}

export async function addAuditFinding(auditId, data, actorId, prisma) {
  requireDb(prisma);

  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw`SELECT id FROM "audit_records" WHERE id = ${auditId} FOR UPDATE`;
    if (!locked || locked.length === 0) {
      throw new AppError('Audit record not found.', 404, 'AUDIT_NOT_FOUND');
    }

    const latest = await tx.auditFinding.findFirst({
      where: { auditId },
      orderBy: { findingNumber: 'desc' },
      select: { findingNumber: true },
    });

    return tx.auditFinding.create({
      data: {
        auditId,
        findingNumber: (latest?.findingNumber ?? 0) + 1,
        severity: data.severity ?? 'MEDIUM',
        description: data.description,
        recommendation: data.recommendation ?? null,
        status: 'OPEN',
        createdById: actorId,
      },
      include: {
        createdBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  });
}

export async function updateAuditFinding(auditId, findingId, data, prisma) {
  requireDb(prisma);
  const existing = await prisma.auditFinding.findFirst({
    where: { id: findingId, auditId },
    select: { id: true, status: true, resolvedAt: true },
  });
  if (!existing) {
    throw new AppError('Audit finding not found.', 404, 'AUDIT_FINDING_NOT_FOUND');
  }

  let nextResolvedAt = existing.resolvedAt;
  if (data.status !== undefined) {
    nextResolvedAt = data.status === 'RESOLVED' ? existing.resolvedAt || new Date() : null;
  }

  return prisma.auditFinding.update({
    where: { id: findingId },
    data: {
      ...(data.severity !== undefined ? { severity: data.severity } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.recommendation !== undefined ? { recommendation: data.recommendation } : {}),
      ...(data.status !== undefined ? { status: data.status, resolvedAt: nextResolvedAt } : {}),
    },
  });
}

