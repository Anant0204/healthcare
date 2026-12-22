import crypto from 'crypto';
import { AppError } from '../utils/AppError.js';
import { rethrowIfConflict } from '../utils/staffLinking.js';
import { attachmentDeleteOp, destroyStoredFiles, findAttachmentsForEntities } from './attachmentService.js';

function requireDb(prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }
}

function sha256(text) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

export async function listPolicies(query, actor, prisma) {
  requireDb(prisma);
  const { page = 1, limit = 10, status, category, excludeCategory, search = '' } = query;
  const perms = new Set(actor?.permissions || []);
  const hasFullView = perms.has('policies:view') || perms.has('policies:manage');

  const where = {};
  if (!hasFullView) {
    where.status = 'ACTIVE';
  } else if (status) {
    where.status = status;
  }

  if (category && excludeCategory) {
    where.AND = [
      { category: { contains: category, mode: 'insensitive' } },
      { category: { not: excludeCategory } },
    ];
  } else if (category) {
    where.category = { contains: category, mode: 'insensitive' };
  } else if (excludeCategory) {
    where.category = { not: excludeCategory };
  }
  if (search) {
    where.OR = [
      { policyCode: { contains: search, mode: 'insensitive' } },
      { title: { contains: search, mode: 'insensitive' } },
      { category: { contains: search, mode: 'insensitive' } },
    ];
  }

  const skip = (page - 1) * limit;
  const actorStaff = actor?.id
    ? await prisma.staffProfile.findUnique({ where: { userId: actor.id }, select: { id: true } })
    : null;

  const [items, total, totalStaffCount] = await Promise.all([
    prisma.policyDocument.findMany({
      where,
      include: {
        owner: { select: { id: true, firstName: true, lastName: true } },
        _count: { select: { versions: true } },
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 1,
          select: {
            id: true,
            versionNumber: true,
            acknowledgements: {
              where: { supersededAt: null },
              select: { staffId: true, userId: true },
            },
          },
        },
      },
      orderBy: [{ reviewDate: 'asc' }, { updatedAt: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.policyDocument.count({ where }),
    hasFullView
      ? prisma.staffProfile.count({
          where: { employmentStatus: 'ACTIVE', user: { isActive: true } },
        })
      : Promise.resolve(0),
  ]);

  const enrichedItems = items.map(({ versions, ...policy }) => {
    const latest = versions?.[0];
    const acks = latest?.acknowledgements || [];
    const hasRead = acks.some(
      (a) =>
        (actorStaff?.id && a.staffId === actorStaff.id) ||
        (actor?.id && a.userId === actor.id)
    );
    return {
      ...policy,
      hasRead,
      ...(hasFullView ? { readByCount: acks.length, totalStaffCount } : {}),
    };
  });

  return {
    items: enrichedItems,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getPolicyById(id, actor, prisma) {
  requireDb(prisma);
  const perms = new Set(actor?.permissions || []);
  const hasFullView = perms.has('policies:view') || perms.has('policies:manage');

  let ackWhere;
  if (!hasFullView) {
    const actorStaff = await prisma.staffProfile.findUnique({
      where: { userId: actor.id },
      select: { id: true },
    });
    ackWhere = actorStaff
      ? { OR: [{ staffId: actorStaff.id }, { userId: actor.id }] }
      : { userId: actor.id };
  }

  const policy = await prisma.policyDocument.findUnique({
    where: { id },
    include: {
      owner: { select: { id: true, firstName: true, lastName: true } },
      createdBy: { select: { id: true, firstName: true, lastName: true } },
      versions: {
        orderBy: { versionNumber: 'desc' },
        include: {
          createdBy: { select: { id: true, firstName: true, lastName: true } },
          acknowledgements: {
            ...(ackWhere ? { where: ackWhere } : {}),
            include: {
              staff: { select: { id: true, employeeCode: true, firstName: true, lastName: true } },
              user: { select: { id: true, firstName: true, lastName: true } },
              recordedBy: { select: { id: true, firstName: true, lastName: true } },
            },
            orderBy: { acknowledgedAt: 'desc' },
          },
        },
      },
    },
  });

  if (!policy) {
    throw new AppError('Policy document not found.', 404, 'POLICY_NOT_FOUND');
  }
  if (!hasFullView && policy.status !== 'ACTIVE') {
    throw new AppError('You do not have permission to view non-active policies.', 403, 'FORBIDDEN');
  }

  // Whether the signed-in user has acknowledged the current version (self or admin-recorded).
  let acknowledgedByMe = false;
  const currentVersion = policy.versions.find((v) => v.versionNumber === policy.currentVersion);
  if (actor?.id && currentVersion) {
    const actorStaff = await prisma.staffProfile.findUnique({
      where: { userId: actor.id },
      select: { id: true },
    });
    const count = await prisma.policyAcknowledgement.count({
      where: {
        policyVersionId: currentVersion.id,
        OR: [{ userId: actor.id }, ...(actorStaff ? [{ staffId: actorStaff.id }] : [])],
      },
    });
    acknowledgedByMe = count > 0;
  }

  return { ...policy, acknowledgedByMe };
}

export async function getPolicyReadStatus(id, prisma) {
  requireDb(prisma);
  const policy = await prisma.policyDocument.findUnique({
    where: { id },
    select: {
      id: true,
      currentVersion: true,
      versions: {
        orderBy: { versionNumber: 'desc' },
        take: 1,
        select: {
          id: true,
          versionNumber: true,
          acknowledgements: {
            where: { supersededAt: null },
            include: {
              staff: {
                select: {
                  id: true,
                  employeeCode: true,
                  firstName: true,
                  lastName: true,
                  department: true,
                  userId: true,
                },
              },
              user: { select: { id: true, firstName: true, lastName: true, email: true } },
            },
            orderBy: { acknowledgedAt: 'desc' },
          },
        },
      },
    },
  });

  if (!policy) {
    throw new AppError('Policy document not found.', 404, 'POLICY_NOT_FOUND');
  }

  const latest = policy.versions?.[0];
  const acks = latest?.acknowledgements || [];

  const activeStaff = await prisma.staffProfile.findMany({
    where: { employmentStatus: 'ACTIVE', user: { isActive: true } },
    select: {
      id: true,
      employeeCode: true,
      firstName: true,
      lastName: true,
      department: true,
      userId: true,
    },
    orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
  });

  const ackStaffIds = new Set(acks.map((a) => a.staffId).filter(Boolean));
  const ackUserIds = new Set(acks.map((a) => a.userId || a.staff?.userId).filter(Boolean));

  const acknowledged = acks.map((a) => ({
    id: a.id,
    staffId: a.staffId,
    userId: a.userId || a.staff?.userId || null,
    employeeCode: a.staff?.employeeCode || null,
    department: a.staff?.department || null,
    name: a.staff
      ? `${a.staff.firstName} ${a.staff.lastName}`
      : a.user
        ? `${a.user.firstName} ${a.user.lastName}`
        : 'Staff',
    acknowledgedAt: a.acknowledgedAt,
    method: a.acknowledgementMethod,
  }));

  const notYet = activeStaff
    .filter((s) => !ackStaffIds.has(s.id) && (!s.userId || !ackUserIds.has(s.userId)))
    .map((s) => ({
      staffId: s.id,
      userId: s.userId,
      employeeCode: s.employeeCode,
      department: s.department,
      name: `${s.firstName} ${s.lastName}`,
    }));

  return {
    policyId: policy.id,
    versionNumber: latest?.versionNumber ?? policy.currentVersion,
    acknowledged,
    notYet,
    totalStaffCount: activeStaff.length,
  };
}

export async function createPolicy(data, actorId, prisma) {
  requireDb(prisma);
  const owner = await prisma.user.findUnique({
    where: { id: data.ownerId },
    select: { id: true, isActive: true },
  });
  if (!owner || !owner.isActive) {
    throw new AppError('Selected policy owner is invalid or inactive.', 400, 'INVALID_POLICY_OWNER');
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const policy = await tx.policyDocument.create({
        data: {
          policyCode: data.policyCode,
          title: data.title,
          category: data.category,
          status: data.status ?? 'DRAFT',
          currentVersion: 1,
          effectiveDate: data.effectiveDate ?? null,
          reviewDate: data.reviewDate,
          ownerId: data.ownerId,
          createdById: actorId,
        },
      });

      const version = await tx.policyVersion.create({
        data: {
          policyId: policy.id,
          versionNumber: 1,
          contentText: data.contentText,
          externalDocumentUrl: data.externalDocumentUrl ?? null,
          contentChecksum: sha256(data.contentText),
          changeReason: data.changeReason || 'Initial policy creation',
          createdById: actorId,
        },
      });

      return { ...policy, versions: [version] };
    });
  } catch (err) {
    rethrowIfConflict(err, 'A policy with this code already exists.', 'DUPLICATE_POLICY_CODE');
  }
}

export async function updatePolicy(id, data, actorId, prisma) {
  requireDb(prisma);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.policyDocument.findUnique({
      where: { id },
      include: {
        versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
      },
    });
    if (!existing) {
      throw new AppError('Policy document not found.', 404, 'POLICY_NOT_FOUND');
    }
    if (existing.status === 'ARCHIVED') {
      throw new AppError('Archived policies cannot be edited. Restore status first.', 400, 'CANNOT_EDIT_ARCHIVED_POLICY');
    }

    if (data.ownerId) {
      const owner = await tx.user.findUnique({
        where: { id: data.ownerId },
        select: { id: true, isActive: true },
      });
      if (!owner || !owner.isActive) {
        throw new AppError('Selected policy owner is invalid or inactive.', 400, 'INVALID_POLICY_OWNER');
      }
    }

    const updatedCount = await tx.policyDocument.updateMany({
      where: { id, currentVersion: data.expectedVersion },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.effectiveDate !== undefined ? { effectiveDate: data.effectiveDate } : {}),
        ...(data.reviewDate !== undefined ? { reviewDate: data.reviewDate } : {}),
        ...(data.ownerId !== undefined ? { ownerId: data.ownerId } : {}),
        currentVersion: data.expectedVersion + 1,
        updatedById: actorId,
      },
    });

    if (updatedCount.count === 0) {
      throw new AppError(
        'This policy was modified by another user. Refresh and try again.',
        409,
        'VERSION_CONFLICT'
      );
    }

    const latestVersion = existing.versions[0];
    const nextContentText = data.contentText ?? latestVersion?.contentText ?? '';
    const nextExternalUrl =
      data.externalDocumentUrl !== undefined
        ? data.externalDocumentUrl
        : latestVersion?.externalDocumentUrl ?? null;

    await tx.policyVersion.create({
      data: {
        policyId: id,
        versionNumber: data.expectedVersion + 1,
        contentText: nextContentText,
        externalDocumentUrl: nextExternalUrl,
        contentChecksum: sha256(nextContentText),
        changeReason: data.changeReason,
        createdById: actorId,
      },
    });

    return tx.policyDocument.findUnique({
      where: { id },
      include: {
        owner: { select: { id: true, firstName: true, lastName: true } },
        versions: { orderBy: { versionNumber: 'desc' } },
      },
    });
  });
}

export async function updatePolicyStatus(id, status, actorId, prisma) {
  requireDb(prisma);
  const existing = await prisma.policyDocument.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    throw new AppError('Policy document not found.', 404, 'POLICY_NOT_FOUND');
  }

  return prisma.policyDocument.update({
    where: { id },
    data: {
      status,
      archivedAt: status === 'ARCHIVED' ? new Date() : null,
      updatedById: actorId,
    },
  });
}

export async function acknowledgePolicy(policyId, data, actor, prisma) {
  requireDb(prisma);
  const perms = new Set(actor?.permissions || []);
  const method = data.acknowledgementMethod || 'SELF_SERVICE';

  if (method === 'ADMIN_RECORDED' && !perms.has('policies:manage')) {
    throw new AppError('Only authorized managers can record ADMIN_RECORDED acknowledgements.', 403, 'FORBIDDEN');
  }
  if (method === 'SELF_SERVICE' && !perms.has('policies:acknowledge') && !perms.has('policies:manage')) {
    throw new AppError('You do not have permission to acknowledge policies.', 403, 'FORBIDDEN');
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const policy = await tx.policyDocument.findUnique({
        where: { id: policyId },
        include: { versions: { orderBy: { versionNumber: 'desc' } } },
      });
      if (!policy) {
        throw new AppError('Policy document not found.', 404, 'POLICY_NOT_FOUND');
      }
      if (policy.status !== 'ACTIVE') {
        throw new AppError('Only ACTIVE policies can be acknowledged.', 400, 'POLICY_NOT_ACTIVE');
      }

      const targetVersion = data.policyVersionId
        ? policy.versions.find((v) => v.id === data.policyVersionId)
        : policy.versions.find((v) => v.versionNumber === policy.currentVersion);

      if (!targetVersion) {
        throw new AppError('Policy version not found for this policy.', 404, 'POLICY_VERSION_NOT_FOUND');
      }

      let resolvedStaffId = null;
      let resolvedUserId = null;

      if (method === 'SELF_SERVICE') {
        const actorStaff = await tx.staffProfile.findUnique({
          where: { userId: actor.id },
          select: { id: true },
        });
        if (data.userId && data.userId !== actor.id) {
          throw new AppError('SELF_SERVICE acknowledgements cannot be submitted for another user.', 403, 'FORBIDDEN');
        }
        if (data.staffId && (!actorStaff || data.staffId !== actorStaff.id)) {
          throw new AppError('SELF_SERVICE acknowledgements cannot be submitted for another staff member.', 403, 'FORBIDDEN');
        }
        if (actorStaff) {
          resolvedStaffId = actorStaff.id;
        } else {
          resolvedUserId = actor.id;
        }
      } else {
        // ADMIN_RECORDED
        if ((data.staffId && data.userId) || (!data.staffId && !data.userId)) {
          throw new AppError(
            'Provide exactly one of staffId or userId for ADMIN_RECORDED acknowledgement.',
            400,
            'INVALID_ACK_SUBJECT'
          );
        }
        if (data.staffId) {
          const staff = await tx.staffProfile.findUnique({ where: { id: data.staffId }, select: { id: true } });
          if (!staff) {
            throw new AppError('Staff profile not found.', 404, 'STAFF_NOT_FOUND');
          }
          resolvedStaffId = staff.id;
        } else {
          const user = await tx.user.findUnique({
            where: { id: data.userId },
            select: { id: true, staffProfile: { select: { id: true } } },
          });
          if (!user) {
            throw new AppError('User account not found.', 404, 'USER_NOT_FOUND');
          }
          if (user.staffProfile) {
            resolvedStaffId = user.staffProfile.id;
          } else {
            resolvedUserId = user.id;
          }
        }
      }

      const existingAck = await tx.policyAcknowledgement.findFirst({
        where: {
          policyVersionId: targetVersion.id,
          supersededAt: null,
          ...(resolvedStaffId ? { staffId: resolvedStaffId } : { userId: resolvedUserId }),
        },
        select: { id: true },
      });
      if (existingAck) {
        throw new AppError(
          'This policy version has already been acknowledged by the subject.',
          409,
          'ALREADY_ACKNOWLEDGED'
        );
      }

      return await tx.policyAcknowledgement.create({
        data: {
          policyVersionId: targetVersion.id,
          staffId: resolvedStaffId,
          userId: resolvedUserId,
          recordedById: actor.id,
          acknowledgementMethod: method,
        },
        include: {
          staff: { select: { id: true, employeeCode: true, firstName: true, lastName: true } },
          user: { select: { id: true, firstName: true, lastName: true } },
          recordedBy: { select: { id: true, firstName: true, lastName: true } },
        },
      });
    });
  } catch (err) {
    rethrowIfConflict(err, 'This policy version has already been acknowledged by the subject.', 'ALREADY_ACKNOWLEDGED');
  }
}

export async function deletePolicy(id, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const existing = await prisma.policyDocument.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      versions: {
        select: {
          _count: { select: { acknowledgements: true } },
        },
      },
    },
  });
  if (!existing) {
    throw new AppError('Policy not found.', 404, 'RECORD_NOT_FOUND');
  }
  if (existing.status !== 'DRAFT') {
    throw new AppError(
      'Only DRAFT policies can be deleted. Archive active or reviewed policies instead.',
      409,
      'POLICY_NOT_DELETABLE'
    );
  }

  const totalAcks = existing.versions.reduce((sum, v) => sum + v._count.acknowledgements, 0);
  if (totalAcks > 0) {
    throw new AppError(
      'Policies with acknowledgements cannot be deleted.',
      409,
      'POLICY_HAS_ACKNOWLEDGEMENTS'
    );
  }

  const files = await findAttachmentsForEntities([{ entityType: 'POLICY', entityId: id }], prisma);
  await prisma.$transaction([
    attachmentDeleteOp(files, prisma),
    prisma.policyVersion.deleteMany({ where: { policyId: id } }),
    prisma.policyDocument.delete({ where: { id } }),
  ]);
  await destroyStoredFiles(files);

  return { deletedId: id };
}

