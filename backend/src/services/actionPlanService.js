import { AppError } from '../utils/AppError.js';
import { rethrowIfConflict } from '../utils/staffLinking.js';

function requireDb(prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }
}

export async function listActionPlans(query, prisma) {
  requireDb(prisma);
  const { page = 1, limit = 10, sourceModule, priority, status, ownerId, serviceUserId, search = '', sort = 'dueDate_asc' } = query;
  const where = {};

  if (sourceModule) where.sourceModule = sourceModule;
  if (priority) where.priority = priority;
  if (status) where.status = status;
  if (ownerId) where.ownerId = ownerId;
  if (serviceUserId) where.serviceUserId = serviceUserId;
  if (search) {
    where.OR = [
      { actionRef: { contains: search, mode: 'insensitive' } },
      { title: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
    ];
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    prisma.actionPlan.findMany({
      where,
      include: {
        owner: { select: { id: true, firstName: true, lastName: true } },
        serviceUser: { select: { id: true, referenceCode: true, firstName: true, lastName: true } },
        auditFinding: { select: { id: true, findingNumber: true, audit: { select: { id: true, auditRef: true } } } },
        complianceRecord: { select: { id: true, complianceRef: true, scope: true } },
        riskControlAction: { select: { id: true, description: true, riskAssessmentId: true } },
      },
      orderBy: sort === 'createdAt_asc' ? [{ createdAt: 'asc' }] : [{ dueDate: 'asc' }, { createdAt: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.actionPlan.count({ where }),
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

export async function getActionPlanById(id, prisma) {
  requireDb(prisma);
  const actionPlan = await prisma.actionPlan.findUnique({
    where: { id },
    include: {
      owner: { select: { id: true, firstName: true, lastName: true } },
      serviceUser: { select: { id: true, referenceCode: true, firstName: true, lastName: true } },
      auditFinding: { include: { audit: { select: { id: true, auditRef: true, title: true } } } },
      complianceRecord: { select: { id: true, complianceRef: true, title: true, scope: true } },
      riskControlAction: {
        include: { riskAssessment: { select: { id: true, assessmentRef: true, title: true } } },
      },
      createdBy: { select: { id: true, firstName: true, lastName: true } },
    },
  });

  if (!actionPlan) {
    throw new AppError('Action plan not found.', 404, 'ACTION_PLAN_NOT_FOUND');
  }
  return actionPlan;
}

export async function createActionPlan(data, actorId, prisma) {
  requireDb(prisma);

  try {
    return await prisma.$transaction(async (tx) => {
      const owner = await tx.user.findUnique({
        where: { id: data.ownerId },
        select: { id: true, isActive: true },
      });
      if (!owner || !owner.isActive) {
        throw new AppError('Selected action plan owner is invalid or inactive.', 400, 'INVALID_OWNER');
      }

      const { sourceModule, auditFindingId, complianceRecordId, riskControlActionId } = data;
      let resolvedServiceUserId = data.serviceUserId ?? null;

      if (sourceModule === 'GENERAL') {
        if (auditFindingId || complianceRecordId || riskControlActionId) {
          throw new AppError(
            'GENERAL action plans must not link to audit, compliance, or risk source records.',
            400,
            'INVALID_ACTION_SOURCE'
          );
        }
      } else if (sourceModule === 'AUDIT') {
        if (!auditFindingId || complianceRecordId || riskControlActionId) {
          throw new AppError('AUDIT action plans require auditFindingId only.', 400, 'INVALID_ACTION_SOURCE');
        }
        const rows = await tx.$queryRaw`
          SELECT ar."serviceUserId"
          FROM "audit_findings" af
          JOIN "audit_records" ar ON ar."id" = af."auditId"
          WHERE af."id" = ${auditFindingId}
          FOR SHARE OF ar
        `;
        if (!rows || rows.length === 0) {
          throw new AppError('Referenced audit finding not found.', 404, 'AUDIT_FINDING_NOT_FOUND');
        }
        const parentSuId = rows[0].serviceUserId;
        if (parentSuId) {
          if (resolvedServiceUserId && resolvedServiceUserId !== parentSuId) {
            throw new AppError(
              'Action plan serviceUserId must match the linked audit record.',
              400,
              'SERVICE_USER_MISMATCH'
            );
          }
          resolvedServiceUserId = parentSuId;
        }
      } else if (sourceModule === 'COMPLIANCE') {
        if (!complianceRecordId || auditFindingId || riskControlActionId) {
          throw new AppError('COMPLIANCE action plans require complianceRecordId only.', 400, 'INVALID_ACTION_SOURCE');
        }
        const rows = await tx.$queryRaw`
          SELECT "scope"::text AS "scope", "serviceUserId"
          FROM "compliance_records"
          WHERE "id" = ${complianceRecordId}
          FOR SHARE
        `;
        if (!rows || rows.length === 0) {
          throw new AppError('Referenced compliance record not found.', 404, 'COMPLIANCE_NOT_FOUND');
        }
        const { scope, serviceUserId: parentSuId } = rows[0];
        if (scope === 'SERVICE_USER') {
          if (resolvedServiceUserId && resolvedServiceUserId !== parentSuId) {
            throw new AppError(
              'Action plan serviceUserId must match the linked compliance record.',
              400,
              'SERVICE_USER_MISMATCH'
            );
          }
          resolvedServiceUserId = parentSuId;
        } else if (resolvedServiceUserId !== null) {
          throw new AppError(
            `Action plan serviceUserId must be empty for ${scope} compliance records.`,
            400,
            'SERVICE_USER_NOT_ALLOWED'
          );
        }
      } else if (sourceModule === 'RISK') {
        if (!riskControlActionId || auditFindingId || complianceRecordId) {
          throw new AppError('RISK action plans require riskControlActionId only.', 400, 'INVALID_ACTION_SOURCE');
        }
        const rows = await tx.$queryRaw`
          SELECT ra."serviceUserId"
          FROM "risk_control_actions" rca
          JOIN "risk_assessments" ra ON ra."id" = rca."riskAssessmentId"
          WHERE rca."id" = ${riskControlActionId}
          FOR SHARE OF ra
        `;
        if (!rows || rows.length === 0) {
          throw new AppError('Referenced risk control action not found.', 404, 'RISK_ACTION_NOT_FOUND');
        }
        const parentSuId = rows[0].serviceUserId;
        if (resolvedServiceUserId && resolvedServiceUserId !== parentSuId) {
          throw new AppError(
            'Action plan serviceUserId must match the linked risk assessment.',
            400,
            'SERVICE_USER_MISMATCH'
          );
        }
        resolvedServiceUserId = parentSuId;
      }

      if (resolvedServiceUserId) {
        const su = await tx.serviceUser.findUnique({ where: { id: resolvedServiceUserId }, select: { id: true } });
        if (!su) {
          throw new AppError('Referenced service user not found.', 404, 'SERVICE_USER_NOT_FOUND');
        }
      }

      return tx.actionPlan.create({
        data: {
          actionRef: data.actionRef,
          title: data.title,
          description: data.description,
          sourceModule,
          priority: data.priority ?? 'MEDIUM',
          status: data.status ?? 'OPEN',
          dueDate: data.dueDate,
          completedAt: data.status === 'COMPLETED' ? new Date() : null,
          ownerId: data.ownerId,
          auditFindingId: auditFindingId ?? null,
          complianceRecordId: complianceRecordId ?? null,
          riskControlActionId: riskControlActionId ?? null,
          serviceUserId: resolvedServiceUserId,
          createdById: actorId,
        },
        include: {
          owner: { select: { id: true, firstName: true, lastName: true } },
          serviceUser: { select: { id: true, referenceCode: true, firstName: true, lastName: true } },
        },
      });
    });
  } catch (err) {
    rethrowIfConflict(err, 'An action plan with this reference already exists.', 'DUPLICATE_ACTION_REF');
  }
}

export async function updateActionPlan(id, data, actorId, prisma) {
  requireDb(prisma);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.actionPlan.findUnique({
      where: { id },
      select: { id: true, status: true, completedAt: true, updatedAt: true },
    });
    if (!existing) {
      throw new AppError('Action plan not found.', 404, 'ACTION_PLAN_NOT_FOUND');
    }

    if (data.ownerId) {
      const owner = await tx.user.findUnique({
        where: { id: data.ownerId },
        select: { id: true, isActive: true },
      });
      if (!owner || !owner.isActive) {
        throw new AppError('Selected action plan owner is invalid or inactive.', 400, 'INVALID_OWNER');
      }
    }

    let nextCompletedAt = existing.completedAt;
    if (data.status !== undefined) {
      nextCompletedAt = data.status === 'COMPLETED' ? existing.completedAt || new Date() : null;
    }

    const expectedUpdatedAt = data.expectedUpdatedAt ?? existing.updatedAt;
    const casResult = await tx.actionPlan.updateMany({
      where: { id, updatedAt: expectedUpdatedAt },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.priority !== undefined ? { priority: data.priority } : {}),
        ...(data.status !== undefined ? { status: data.status, completedAt: nextCompletedAt } : {}),
        ...(data.dueDate !== undefined ? { dueDate: data.dueDate } : {}),
        ...(data.ownerId !== undefined ? { ownerId: data.ownerId } : {}),
        updatedById: actorId,
      },
    });
    if (casResult.count === 0) {
      throw new AppError(
        'This action plan was modified by another user. Refresh and try again.',
        409,
        'VERSION_CONFLICT'
      );
    }

    return tx.actionPlan.findUnique({
      where: { id },
      include: {
        owner: { select: { id: true, firstName: true, lastName: true } },
        serviceUser: { select: { id: true, referenceCode: true, firstName: true, lastName: true } },
      },
    });
  });
}

export async function deleteActionPlan(id, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const existing = await prisma.actionPlan.findUnique({
    where: { id },
    select: { id: true, status: true },
  });
  if (!existing) {
    throw new AppError('Action plan not found.', 404, 'RECORD_NOT_FOUND');
  }
  if (existing.status === 'COMPLETED') {
    throw new AppError(
      'Completed action plans are preserved for governance audit history and cannot be deleted.',
      409,
      'CANNOT_DELETE_COMPLETED_ACTION_PLAN'
    );
  }

  await prisma.actionPlan.delete({ where: { id } });
  return { deletedId: id };
}

