import { AppError } from '../utils/AppError.js';
import { rethrowIfConflict } from '../utils/staffLinking.js';

function requireDb(prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }
}

async function validateScopeAndTargets(tx, scope, staffId, serviceUserId) {
  if (scope === 'ORGANIZATION') {
    if (staffId || serviceUserId) {
      throw new AppError(
        'ORGANIZATION compliance records must not specify staffId or serviceUserId.',
        400,
        'INVALID_COMPLIANCE_SCOPE'
      );
    }
  } else if (scope === 'STAFF') {
    if (!staffId || serviceUserId) {
      throw new AppError(
        'STAFF compliance records require staffId and must not specify serviceUserId.',
        400,
        'INVALID_COMPLIANCE_SCOPE'
      );
    }
    const staff = await tx.staffProfile.findUnique({ where: { id: staffId }, select: { id: true } });
    if (!staff) {
      throw new AppError('Referenced staff profile not found.', 404, 'STAFF_NOT_FOUND');
    }
  } else if (scope === 'SERVICE_USER') {
    if (!serviceUserId || staffId) {
      throw new AppError(
        'SERVICE_USER compliance records require serviceUserId and must not specify staffId.',
        400,
        'INVALID_COMPLIANCE_SCOPE'
      );
    }
    const su = await tx.serviceUser.findUnique({ where: { id: serviceUserId }, select: { id: true } });
    if (!su) {
      throw new AppError('Referenced service user not found.', 404, 'SERVICE_USER_NOT_FOUND');
    }
  }
}

const FIXED_COMPLIANCE_CATEGORIES = [
  'Complaints',
  'Compliments',
  'Meeting Minutes',
  'Organisational Framework',
];

export async function listComplianceRecords(query, prisma) {
  requireDb(prisma);
  const { page = 1, limit = 10, scope, status, staffId, serviceUserId, category, meetingGroup, other, search = '' } = query;
  const where = {};

  if (scope) where.scope = scope;
  if (status) where.status = status;
  if (staffId) where.staffId = staffId;
  if (meetingGroup) where.meetingGroup = meetingGroup;
  if (serviceUserId) where.serviceUserId = serviceUserId;
  if (other) {
    where.AND = FIXED_COMPLIANCE_CATEGORIES.map((cat) => ({
      NOT: { category: { equals: cat, mode: 'insensitive' } },
    }));
  } else if (category) {
    where.category = { equals: category, mode: 'insensitive' };
  }
  if (search) {
    where.OR = [
      { complianceRef: { contains: search, mode: 'insensitive' } },
      { title: { contains: search, mode: 'insensitive' } },
      { category: { contains: search, mode: 'insensitive' } },
    ];
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    prisma.complianceRecord.findMany({
      where,
      include: {
        ownerUser: { select: { id: true, firstName: true, lastName: true } },
        staff: { select: { id: true, employeeCode: true, firstName: true, lastName: true } },
        serviceUser: { select: { id: true, referenceCode: true, firstName: true, lastName: true } },
        _count: { select: { actionPlans: true } },
      },
      orderBy: [{ dueDate: 'asc' }, { updatedAt: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.complianceRecord.count({ where }),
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

export async function getComplianceRecordById(id, prisma) {
  requireDb(prisma);
  const record = await prisma.complianceRecord.findUnique({
    where: { id },
    include: {
      ownerUser: { select: { id: true, firstName: true, lastName: true } },
      staff: { select: { id: true, employeeCode: true, firstName: true, lastName: true } },
      serviceUser: { select: { id: true, referenceCode: true, firstName: true, lastName: true } },
      createdBy: { select: { id: true, firstName: true, lastName: true } },
      actionPlans: {
        include: {
          owner: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { dueDate: 'asc' },
      },
    },
  });

  if (!record) {
    throw new AppError('Compliance record not found.', 404, 'COMPLIANCE_NOT_FOUND');
  }
  return record;
}

export async function createComplianceRecord(data, actorId, prisma) {
  requireDb(prisma);

  try {
    return await prisma.$transaction(async (tx) => {
      const owner = await tx.user.findUnique({
        where: { id: data.ownerUserId },
        select: { id: true, isActive: true },
      });
      if (!owner || !owner.isActive) {
        throw new AppError('Selected compliance owner is invalid or inactive.', 400, 'INVALID_OWNER');
      }

      await validateScopeAndTargets(tx, data.scope, data.staffId, data.serviceUserId);

      return tx.complianceRecord.create({
        data: {
          complianceRef: data.complianceRef,
          scope: data.scope,
          category: data.category,
          meetingGroup: data.meetingGroup ?? null,
          title: data.title,
          description: data.description ?? null,
          status: data.status ?? 'COMPLIANT',
          dueDate: data.dueDate,
          ownerUserId: data.ownerUserId,
          staffId: data.staffId ?? null,
          serviceUserId: data.serviceUserId ?? null,
          createdById: actorId,
        },
        include: {
          ownerUser: { select: { id: true, firstName: true, lastName: true } },
          staff: { select: { id: true, employeeCode: true, firstName: true, lastName: true } },
          serviceUser: { select: { id: true, referenceCode: true, firstName: true, lastName: true } },
        },
      });
    });
  } catch (err) {
    rethrowIfConflict(err, 'A compliance record with this reference already exists.', 'DUPLICATE_COMPLIANCE_REF');
  }
}

export async function updateComplianceRecord(id, data, actorId, prisma) {
  requireDb(prisma);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.complianceRecord.findUnique({
      where: { id },
      select: { id: true, scope: true, staffId: true, serviceUserId: true, updatedAt: true },
    });
    if (!existing) {
      throw new AppError('Compliance record not found.', 404, 'COMPLIANCE_NOT_FOUND');
    }

    if (data.ownerUserId) {
      const owner = await tx.user.findUnique({
        where: { id: data.ownerUserId },
        select: { id: true, isActive: true },
      });
      if (!owner || !owner.isActive) {
        throw new AppError('Selected compliance owner is invalid or inactive.', 400, 'INVALID_OWNER');
      }
    }

    const nextScope = data.scope ?? existing.scope;
    const nextStaffId = data.staffId !== undefined ? data.staffId : existing.staffId;
    const nextServiceUserId = data.serviceUserId !== undefined ? data.serviceUserId : existing.serviceUserId;

    await validateScopeAndTargets(tx, nextScope, nextStaffId, nextServiceUserId);

    // Pre-check ActionPlan consistency before DB trigger fires
    if (nextScope !== existing.scope || nextServiceUserId !== existing.serviceUserId) {
      const linkedPlans = await tx.actionPlan.findMany({
        where: { complianceRecordId: id, sourceModule: 'COMPLIANCE' },
        select: { id: true, serviceUserId: true },
      });
      const hasConflict = linkedPlans.some((p) =>
        nextScope === 'SERVICE_USER' ? p.serviceUserId !== nextServiceUserId : p.serviceUserId !== null
      );
      if (hasConflict) {
        throw new AppError(
          'Cannot change compliance scope or service user while inconsistent action plans exist.',
          409,
          'COMPLIANCE_ACTION_PLAN_CONFLICT'
        );
      }
    }

    const expectedUpdatedAt = data.expectedUpdatedAt ?? existing.updatedAt;
    const casResult = await tx.complianceRecord.updateMany({
      where: { id, updatedAt: expectedUpdatedAt },
      data: {
        ...(data.scope !== undefined ? { scope: data.scope } : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.meetingGroup !== undefined ? { meetingGroup: data.meetingGroup } : {}),
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.dueDate !== undefined ? { dueDate: data.dueDate } : {}),
        ...(data.ownerUserId !== undefined ? { ownerUserId: data.ownerUserId } : {}),
        ...(data.staffId !== undefined ? { staffId: data.staffId } : {}),
        ...(data.serviceUserId !== undefined ? { serviceUserId: data.serviceUserId } : {}),
        ...(data.markChecked ? { lastCheckedAt: new Date() } : {}),
        updatedById: actorId,
      },
    });
    if (casResult.count === 0) {
      throw new AppError(
        'This compliance record was modified by another user. Refresh and try again.',
        409,
        'VERSION_CONFLICT'
      );
    }

    return tx.complianceRecord.findUnique({
      where: { id },
      include: {
        ownerUser: { select: { id: true, firstName: true, lastName: true } },
        staff: { select: { id: true, employeeCode: true, firstName: true, lastName: true } },
        serviceUser: { select: { id: true, referenceCode: true, firstName: true, lastName: true } },
      },
    });
  });
}

export async function deleteComplianceRecord(id, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const existing = await prisma.complianceRecord.findUnique({
    where: { id },
    select: { id: true, category: true, _count: { select: { actionPlans: true } } },
  });
  if (!existing) {
    throw new AppError('Compliance record not found.', 404, 'RECORD_NOT_FOUND');
  }
  if (existing.category === 'Complaints') {
    throw new AppError(
      'Complaints are kept as a permanent record and cannot be deleted. Archive the complaint instead.',
      409,
      'COMPLAINT_DELETE_NOT_ALLOWED'
    );
  }
  if (existing._count.actionPlans > 0) {
    throw new AppError(
      'Cannot delete a compliance record that has linked action plans. Archive it instead.',
      409,
      'COMPLIANCE_HAS_ACTION_PLANS'
    );
  }

  await prisma.complianceRecord.delete({ where: { id } });
  return { deletedId: id };
}

