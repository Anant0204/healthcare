import { applyRiskMatrix } from '../utils/riskMatrix.js';
import { AppError } from '../utils/AppError.js';
import { attachmentDeleteOp, destroyStoredFiles, findAttachmentsForEntities } from './attachmentService.js';
import {
  assertAssignedServiceUserAccess,
  getAssignedServiceUserFilter,
} from '../utils/assignmentAccess.js';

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

const RISK_LIST_SELECT = {
  id: true,
  assessmentRef: true,
  serviceUserId: true,
  serviceUser: { select: SERVICE_USER_SUMMARY_SELECT },
  carePlanId: true,
  category: true,
  title: true,
  riskLevel: true,
  status: true,
  currentVersion: true,
  assessedDate: true,
  nextReviewDate: true,
  lastReviewedAt: true,
  responsibleUserId: true,
  responsibleUser: { select: USER_NAME_SELECT },
  createdAt: true,
  updatedAt: true,
};

const RISK_DETAIL_SELECT = {
  ...RISK_LIST_SELECT,
  templateId: true,
  hazardDescription: true,
  likelihoodScore: true,
  severityScore: true,
  riskScore: true,
  scoringMethodology: true,
  existingControls: true,
  additionalControls: true,
  archivedAt: true,
  createdById: true,
  updatedById: true,
  createdBy: { select: USER_NAME_SELECT },
  updatedBy: { select: USER_NAME_SELECT },
  carePlan: {
    select: { id: true, planReference: true, title: true, status: true },
  },
  versions: {
    select: {
      id: true,
      versionNumber: true,
      snapshot: true,
      changeReason: true,
      createdBy: { select: USER_NAME_SELECT },
      createdAt: true,
    },
    orderBy: { versionNumber: 'desc' },
  },
  actions: {
    select: {
      id: true,
      description: true,
      ownerUserId: true,
      ownerUser: { select: USER_NAME_SELECT },
      dueDate: true,
      status: true,
      completedAt: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' },
  },
};

const ALLOWED_TRANSITIONS = {
  DRAFT: ['ACTIVE', 'ARCHIVED'],
  ACTIVE: ['UNDER_REVIEW', 'ARCHIVED'],
  UNDER_REVIEW: ['ACTIVE', 'ARCHIVED'],
  ARCHIVED: ['ACTIVE'],
};

const REVIEW_DUE_DAYS = 14;

function buildSnapshot(data) {
  return {
    category: data.category,
    title: data.title,
    hazardDescription: data.hazardDescription,
    likelihoodScore: data.likelihoodScore ?? null,
    severityScore: data.severityScore ?? null,
    riskScore: data.riskScore ?? null,
    scoringMethodology: data.scoringMethodology ?? null,
    riskLevel: data.riskLevel,
    existingControls: data.existingControls,
    additionalControls: data.additionalControls ?? null,
    responsibleUserId: data.responsibleUserId,
    nextReviewDate:
      data.nextReviewDate instanceof Date
        ? data.nextReviewDate.toISOString().slice(0, 10)
        : data.nextReviewDate,
  };
}

export async function listRiskOwners(prisma) {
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

export async function listRiskAssessments(
  { page, limit, serviceUserId, carePlanId, status, riskLevel, reviewDueOnly, search },
  actor,
  prisma
) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const assignedIds = await getAssignedServiceUserFilter(actor, prisma);
  if (assignedIds !== null && assignedIds.length === 0) {
    return {
      items: [],
      pagination: { page, limit, total: 0, totalPages: 1 },
    };
  }

  const dueCutoff = new Date();
  dueCutoff.setUTCHours(23, 59, 59, 999);
  dueCutoff.setUTCDate(dueCutoff.getUTCDate() + REVIEW_DUE_DAYS);

  const andConditions = [];
  if (status) {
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
        { assessmentRef: { contains: search, mode: 'insensitive' } },
        { title: { contains: search, mode: 'insensitive' } },
        { category: { contains: search, mode: 'insensitive' } },
      ],
    });
  }

  const where = {
    ...(assignedIds !== null ? { serviceUserId: { in: assignedIds } } : {}),
    ...(serviceUserId ? { serviceUserId } : {}),
    ...(carePlanId ? { carePlanId } : {}),
    ...(riskLevel ? { riskLevel } : {}),
    ...(andConditions.length > 0 ? { AND: andConditions } : {}),
  };

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    prisma.riskAssessment.findMany({
      where,
      select: RISK_LIST_SELECT,
      orderBy: [{ nextReviewDate: 'asc' }, { updatedAt: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.riskAssessment.count({ where }),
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

export async function getRiskAssessmentById(id, actor, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const assessment = await prisma.riskAssessment.findUnique({
    where: { id },
    select: RISK_DETAIL_SELECT,
  });

  if (!assessment) {
    throw new AppError('Risk assessment not found.', 404, 'RECORD_NOT_FOUND');
  }

  await assertAssignedServiceUserAccess(assessment.serviceUserId, actor, prisma);
  return assessment;
}

export async function createRiskAssessment(data, actorId, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const [serviceUser, responsibleUser, existingRef] = await Promise.all([
    prisma.serviceUser.findUnique({
      where: { id: data.serviceUserId },
      select: { id: true, status: true },
    }),
    prisma.user.findUnique({
      where: { id: data.responsibleUserId },
      select: { id: true, isActive: true },
    }),
    prisma.riskAssessment.findUnique({
      where: { assessmentRef: data.assessmentRef },
      select: { id: true },
    }),
  ]);

  if (!serviceUser) {
    throw new AppError('Service user not found.', 404, 'RECORD_NOT_FOUND');
  }
  if (serviceUser.status === 'ARCHIVED') {
    throw new AppError(
      'Cannot create a risk assessment for an archived service user.',
      400,
      'ARCHIVED_SERVICE_USER'
    );
  }
  if (!responsibleUser || !responsibleUser.isActive) {
    throw new AppError('Responsible person must be an active user.', 400, 'INVALID_OWNER');
  }
  if (existingRef) {
    throw new AppError(
      `A risk assessment with reference "${data.assessmentRef}" already exists.`,
      409,
      'DUPLICATE_ASSESSMENT_REF'
    );
  }

  if (data.templateId) {
    const template = await prisma.riskAssessmentTemplate.findUnique({
      where: { id: data.templateId },
      select: { id: true, isActive: true },
    });
    if (!template || !template.isActive) {
      throw new AppError('Selected risk assessment template is invalid or inactive.', 400, 'INVALID_TEMPLATE');
    }
  }

  if (data.carePlanId) {
    const cp = await prisma.carePlan.findUnique({
      where: { id: data.carePlanId },
      select: { id: true, serviceUserId: true },
    });
    if (!cp || cp.serviceUserId !== data.serviceUserId) {
      throw new AppError(
        'Selected care plan does not belong to this service user.',
        400,
        'INVALID_CARE_PLAN'
      );
    }
  }

  const scored = applyRiskMatrix(data);

  return prisma.$transaction(async (tx) => {
    const created = await tx.riskAssessment.create({
      data: {
        ...scored,
        status: 'DRAFT',
        currentVersion: 1,
        createdById: actorId,
      },
      select: { id: true },
    });

    await tx.riskAssessmentVersion.create({
      data: {
        riskAssessmentId: created.id,
        versionNumber: 1,
        snapshot: buildSnapshot(scored),
        changeReason: 'Initial risk assessment created',
        createdById: actorId,
      },
    });

    return tx.riskAssessment.findUnique({
      where: { id: created.id },
      select: RISK_DETAIL_SELECT,
    });
  });
}

export async function updateRiskAssessment(id, data, actorId, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const existing = await prisma.riskAssessment.findUnique({
    where: { id },
  });

  if (!existing) {
    throw new AppError('Risk assessment not found.', 404, 'RECORD_NOT_FOUND');
  }
  if (existing.status === 'ARCHIVED') {
    throw new AppError(
      'Archived risk assessments cannot be edited. Restore first.',
      400,
      'CANNOT_EDIT_ARCHIVED_ASSESSMENT'
    );
  }

  if (data.responsibleUserId && data.responsibleUserId !== existing.responsibleUserId) {
    const responsibleUser = await prisma.user.findUnique({
      where: { id: data.responsibleUserId },
      select: { id: true, isActive: true },
    });
    if (!responsibleUser || !responsibleUser.isActive) {
      throw new AppError('Responsible person must be an active user.', 400, 'INVALID_OWNER');
    }
  }

  if (data.carePlanId) {
    const cp = await prisma.carePlan.findUnique({
      where: { id: data.carePlanId },
      select: { id: true, serviceUserId: true },
    });
    if (!cp || cp.serviceUserId !== existing.serviceUserId) {
      throw new AppError(
        'Selected care plan does not belong to this service user.',
        400,
        'INVALID_CARE_PLAN'
      );
    }
  }

  const nextState = applyRiskMatrix({
    carePlanId: data.carePlanId !== undefined ? data.carePlanId : existing.carePlanId,
    category: data.category ?? existing.category,
    title: data.title ?? existing.title,
    hazardDescription: data.hazardDescription ?? existing.hazardDescription,
    likelihoodScore:
      data.likelihoodScore !== undefined ? data.likelihoodScore : existing.likelihoodScore,
    severityScore: data.severityScore !== undefined ? data.severityScore : existing.severityScore,
    riskScore: data.riskScore !== undefined ? data.riskScore : existing.riskScore,
    scoringMethodology:
      data.scoringMethodology !== undefined ? data.scoringMethodology : existing.scoringMethodology,
    riskLevel: data.riskLevel ?? existing.riskLevel,
    existingControls: data.existingControls ?? existing.existingControls,
    additionalControls:
      data.additionalControls !== undefined ? data.additionalControls : existing.additionalControls,
    responsibleUserId: data.responsibleUserId ?? existing.responsibleUserId,
    nextReviewDate: data.nextReviewDate ?? existing.nextReviewDate,
  });

  if (nextState.nextReviewDate < existing.assessedDate) {
    throw new AppError(
      'Next review date cannot be earlier than assessed date.',
      400,
      'VALIDATION_ERROR'
    );
  }

  const nextVersion = data.expectedVersion + 1;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.riskAssessment.updateMany({
      where: { id, currentVersion: data.expectedVersion },
      data: {
        ...nextState,
        currentVersion: nextVersion,
        lastReviewedAt: new Date(),
        updatedById: actorId,
      },
    });

    if (updated.count === 0) {
      throw new AppError(
        'This risk assessment was modified by another user. Refresh and try again.',
        409,
        'VERSION_CONFLICT'
      );
    }

    await tx.riskAssessmentVersion.create({
      data: {
        riskAssessmentId: id,
        versionNumber: nextVersion,
        snapshot: buildSnapshot(nextState),
        changeReason: data.changeReason,
        createdById: actorId,
      },
    });

    return tx.riskAssessment.findUnique({
      where: { id },
      select: RISK_DETAIL_SELECT,
    });
  });
}

export async function addRiskControlAction(id, data, actorId, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const [assessment, owner] = await Promise.all([
    prisma.riskAssessment.findUnique({ where: { id }, select: { id: true, status: true } }),
    prisma.user.findUnique({ where: { id: data.ownerUserId }, select: { id: true, isActive: true } }),
  ]);

  if (!assessment) {
    throw new AppError('Risk assessment not found.', 404, 'RECORD_NOT_FOUND');
  }
  if (assessment.status === 'ARCHIVED') {
    throw new AppError('Cannot add actions to an archived assessment.', 400, 'CANNOT_EDIT_ARCHIVED_ASSESSMENT');
  }
  if (!owner || !owner.isActive) {
    throw new AppError('Action owner must be an active user.', 400, 'INVALID_OWNER');
  }

  await prisma.riskControlAction.create({
    data: {
      riskAssessmentId: id,
      description: data.description,
      ownerUserId: data.ownerUserId,
      dueDate: data.dueDate,
      status: 'OPEN',
      createdById: actorId,
    },
  });

  return prisma.riskAssessment.findUnique({
    where: { id },
    select: RISK_DETAIL_SELECT,
  });
}

export async function updateRiskControlActionStatus(id, actionId, status, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const action = await prisma.riskControlAction.findFirst({
    where: { id: actionId, riskAssessmentId: id },
    select: { id: true },
  });

  if (!action) {
    throw new AppError('Control action not found.', 404, 'RECORD_NOT_FOUND');
  }

  await prisma.riskControlAction.update({
    where: { id: actionId },
    data: {
      status,
      completedAt: status === 'COMPLETED' ? new Date() : null,
    },
  });

  return prisma.riskAssessment.findUnique({
    where: { id },
    select: RISK_DETAIL_SELECT,
  });
}

export async function updateRiskAssessmentStatus(id, nextStatus, actorId, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const existing = await prisma.riskAssessment.findUnique({
    where: { id },
    select: { id: true, status: true, archivedAt: true },
  });

  if (!existing) {
    throw new AppError('Risk assessment not found.', 404, 'RECORD_NOT_FOUND');
  }

  const allowed = ALLOWED_TRANSITIONS[existing.status] || [];
  if (!allowed.includes(nextStatus)) {
    throw new AppError(
      `Cannot transition risk assessment from ${existing.status} to ${nextStatus}.`,
      400,
      'INVALID_STATUS_TRANSITION'
    );
  }

  return prisma.riskAssessment.update({
    where: { id },
    data: {
      status: nextStatus,
      archivedAt: nextStatus === 'ARCHIVED' ? existing.archivedAt || new Date() : null,
      updatedById: actorId,
    },
    select: RISK_DETAIL_SELECT,
  });
}


// Only a DRAFT with nothing recorded against it can be deleted (e.g. created by mistake).
export async function deleteRiskAssessment(id, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const existing = await prisma.riskAssessment.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      _count: { select: { foodNutritionRecords: true } },
      actions: { select: { _count: { select: { actionPlans: true } } } },
    },
  });
  if (!existing) {
    throw new AppError('Risk assessment not found.', 404, 'RECORD_NOT_FOUND');
  }
  if (existing.status !== 'DRAFT') {
    throw new AppError('Only DRAFT risk assessments can be deleted. Archive active ones instead.', 409, 'RECORD_LOCKED');
  }
  const linkedPlans = existing.actions.reduce((sum, a) => sum + a._count.actionPlans, 0);
  if (existing._count.foodNutritionRecords + linkedPlans > 0) {
    throw new AppError(
      'This risk assessment is linked to nutrition records or action plans. Archive it instead.',
      409,
      'RISK_ASSESSMENT_HAS_RECORDS'
    );
  }
  const files = await findAttachmentsForEntities([{ entityType: 'RISK_ASSESSMENT', entityId: id }], prisma);
  await prisma.$transaction([attachmentDeleteOp(files, prisma), prisma.riskAssessment.delete({ where: { id } })]);
  await destroyStoredFiles(files);
  return { deletedId: id };
}
