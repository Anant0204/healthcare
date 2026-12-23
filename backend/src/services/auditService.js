import { AppError } from '../utils/AppError.js';
import { attachmentDeleteOp, destroyStoredFiles, findAttachmentsForEntities } from './attachmentService.js';
import { rethrowIfConflict } from '../utils/staffLinking.js';

function requireDb(prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }
}

export function computeAuditScores(answers = []) {
  const sectionMap = new Map();
  let totalCompliant = 0;
  let totalNonCompliant = 0;
  let totalNa = 0;
  let totalUnanswered = 0;

  for (const ans of answers) {
    const key = ans.sectionTitle || 'General';
    if (!sectionMap.has(key)) {
      sectionMap.set(key, {
        sectionTitle: key,
        compliant: 0,
        nonCompliant: 0,
        notApplicable: 0,
        unanswered: 0,
        total: 0,
      });
    }
    const sec = sectionMap.get(key);
    sec.total += 1;

    if (ans.result === 'COMPLIANT') {
      sec.compliant += 1;
      totalCompliant += 1;
    } else if (ans.result === 'NON_COMPLIANT') {
      sec.nonCompliant += 1;
      totalNonCompliant += 1;
    } else if (ans.result === 'NOT_APPLICABLE') {
      sec.notApplicable += 1;
      totalNa += 1;
    } else {
      sec.unanswered += 1;
      totalUnanswered += 1;
    }
  }

  const sections = Array.from(sectionMap.values()).map((sec) => {
    const denom = sec.compliant + sec.nonCompliant;
    return {
      ...sec,
      scorePercent: denom > 0 ? Math.round((sec.compliant / denom) * 1000) / 10 : null,
    };
  });

  const overallDenom = totalCompliant + totalNonCompliant;
  return {
    overall: {
      compliant: totalCompliant,
      nonCompliant: totalNonCompliant,
      notApplicable: totalNa,
      unanswered: totalUnanswered,
      total: answers.length,
      scorePercent: overallDenom > 0 ? Math.round((totalCompliant / overallDenom) * 1000) / 10 : null,
    },
    sections,
  };
}

export function computeNextDueDate(auditDate, frequency) {
  if (!auditDate || !frequency) return null;
  const base = auditDate instanceof Date ? new Date(auditDate.getTime()) : new Date(auditDate);
  if (Number.isNaN(base.getTime())) return null;

  const y = base.getUTCFullYear();
  const m = base.getUTCMonth();
  const d = base.getUTCDate();

  if (frequency === 'WEEKLY') return new Date(Date.UTC(y, m, d + 7));
  if (frequency === 'MONTHLY') return new Date(Date.UTC(y, m + 1, d));
  if (frequency === 'QUARTERLY') return new Date(Date.UTC(y, m + 3, d));
  if (frequency === 'SIX_MONTHLY') return new Date(Date.UTC(y, m + 6, d));
  if (frequency === 'YEARLY') return new Date(Date.UTC(y + 1, m, d));
  return null;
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
        signedOffBy: { select: { id: true, firstName: true, lastName: true } },
        template: { select: { id: true, title: true, frequency: true } },
        _count: { select: { findings: true, answers: true } },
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
      signedOffBy: { select: { id: true, firstName: true, lastName: true } },
      template: { select: { id: true, title: true, frequency: true } },
      answers: {
        orderBy: [{ sectionOrder: 'asc' }, { questionOrder: 'asc' }],
        include: {
          answeredBy: { select: { id: true, firstName: true, lastName: true } },
        },
      },
      findings: {
        orderBy: { findingNumber: 'asc' },
        include: {
          createdBy: { select: { id: true, firstName: true, lastName: true } },
          answer: { select: { id: true, sectionTitle: true, questionText: true } },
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
  return {
    ...audit,
    scoreSummary: computeAuditScores(audit.answers || []),
  };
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

  let answerSnapshots = [];
  let resolvedFrequency = data.frequency ?? null;

  if (data.templateId) {
    const template = await prisma.auditTemplate.findUnique({
      where: { id: data.templateId },
      include: {
        sections: {
          orderBy: { sortOrder: 'asc' },
          include: {
            questions: { orderBy: { sortOrder: 'asc' } },
          },
        },
      },
    });
    if (!template) {
      throw new AppError('Selected audit template not found.', 404, 'TEMPLATE_NOT_FOUND');
    }
    if (!resolvedFrequency) resolvedFrequency = template.frequency;
    for (let sIdx = 0; sIdx < template.sections.length; sIdx += 1) {
      const sec = template.sections[sIdx];
      for (let qIdx = 0; qIdx < sec.questions.length; qIdx += 1) {
        const q = sec.questions[qIdx];
        answerSnapshots.push({
          templateQuestionId: q.id,
          sectionTitle: sec.title,
          questionText: q.text,
          sectionOrder: sec.sortOrder ?? sIdx,
          questionOrder: q.sortOrder ?? qIdx,
        });
      }
    }
  } else if (data.customSections?.length) {
    for (let sIdx = 0; sIdx < data.customSections.length; sIdx += 1) {
      const sec = data.customSections[sIdx];
      for (let qIdx = 0; qIdx < sec.questions.length; qIdx += 1) {
        const q = sec.questions[qIdx];
        answerSnapshots.push({
          templateQuestionId: null,
          sectionTitle: sec.title,
          questionText: q.text,
          sectionOrder: sIdx,
          questionOrder: qIdx,
        });
      }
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
        templateId: data.templateId ?? null,
        frequency: resolvedFrequency,
        completedAt: data.status === 'COMPLETED' ? new Date() : null,
        createdById: actorId,
        ...(answerSnapshots.length > 0 ? { answers: { create: answerSnapshots } } : {}),
      },
      include: {
        auditor: { select: { id: true, firstName: true, lastName: true } },
        serviceUser: { select: { id: true, referenceCode: true, firstName: true, lastName: true } },
        template: { select: { id: true, title: true, frequency: true } },
        answers: { orderBy: [{ sectionOrder: 'asc' }, { questionOrder: 'asc' }] },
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
      select: { id: true, status: true, serviceUserId: true, completedAt: true, signedOffAt: true, updatedAt: true },
    });
    if (!existing) {
      throw new AppError('Audit record not found.', 404, 'AUDIT_NOT_FOUND');
    }
    if (existing.signedOffAt) {
      throw new AppError('Signed-off audits are read-only and cannot be edited.', 409, 'AUDIT_SIGNED_OFF');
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
    const locked = await tx.$queryRaw`SELECT id, "signedOffAt" FROM "audit_records" WHERE id = ${auditId} FOR UPDATE`;
    if (!locked || locked.length === 0) {
      throw new AppError('Audit record not found.', 404, 'AUDIT_NOT_FOUND');
    }
    if (locked[0].signedOffAt) {
      throw new AppError('Signed-off audits are read-only and cannot be edited.', 409, 'AUDIT_SIGNED_OFF');
    }

    if (data.answerId) {
      const ans = await tx.auditAnswer.findFirst({
        where: { id: data.answerId, auditId },
        select: { id: true },
      });
      if (!ans) {
        throw new AppError('Referenced audit answer not found for this audit.', 404, 'ANSWER_NOT_FOUND');
      }
    }

    const latest = await tx.auditFinding.findFirst({
      where: { auditId },
      orderBy: { findingNumber: 'desc' },
      select: { findingNumber: true },
    });

    return tx.auditFinding.create({
      data: {
        auditId,
        answerId: data.answerId ?? null,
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
    select: { id: true, status: true, resolvedAt: true, audit: { select: { signedOffAt: true } } },
  });
  if (!existing) {
    throw new AppError('Audit finding not found.', 404, 'AUDIT_FINDING_NOT_FOUND');
  }
  if (existing.audit?.signedOffAt) {
    throw new AppError('Signed-off audits are read-only and cannot be edited.', 409, 'AUDIT_SIGNED_OFF');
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

const TEMPLATE_INCLUDE = {
  createdBy: { select: { id: true, firstName: true, lastName: true } },
  sections: {
    orderBy: { sortOrder: 'asc' },
    include: {
      questions: { orderBy: { sortOrder: 'asc' } },
    },
  },
};

export async function listAuditTemplates(prisma) {
  requireDb(prisma);
  return prisma.auditTemplate.findMany({
    include: TEMPLATE_INCLUDE,
    orderBy: [{ isActive: 'desc' }, { updatedAt: 'desc' }],
  });
}

export async function getAuditTemplateById(templateId, prisma) {
  requireDb(prisma);
  const template = await prisma.auditTemplate.findUnique({
    where: { id: templateId },
    include: TEMPLATE_INCLUDE,
  });
  if (!template) {
    throw new AppError('Audit template not found.', 404, 'TEMPLATE_NOT_FOUND');
  }
  return template;
}

export async function createAuditTemplate(data, actorId, prisma) {
  requireDb(prisma);
  return prisma.auditTemplate.create({
    data: {
      title: data.title,
      description: data.description ?? null,
      auditType: data.auditType,
      frequency: data.frequency ?? 'MONTHLY',
      isActive: data.isActive ?? true,
      createdById: actorId,
      sections: {
        create: data.sections.map((sec, sIdx) => ({
          title: sec.title,
          sortOrder: sec.sortOrder ?? sIdx,
          questions: {
            create: sec.questions.map((q, qIdx) => ({
              text: q.text,
              guidance: q.guidance ?? null,
              sortOrder: q.sortOrder ?? qIdx,
            })),
          },
        })),
      },
    },
    include: TEMPLATE_INCLUDE,
  });
}

export async function updateAuditTemplate(templateId, data, actorId, prisma) {
  requireDb(prisma);
  return prisma.$transaction(async (tx) => {
    const existing = await tx.auditTemplate.findUnique({
      where: { id: templateId },
      select: { id: true },
    });
    if (!existing) {
      throw new AppError('Audit template not found.', 404, 'TEMPLATE_NOT_FOUND');
    }

    if (data.sections) {
      await tx.auditTemplateSection.deleteMany({ where: { templateId } });
    }

    return tx.auditTemplate.update({
      where: { id: templateId },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.auditType !== undefined ? { auditType: data.auditType } : {}),
        ...(data.frequency !== undefined ? { frequency: data.frequency } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        updatedById: actorId,
        ...(data.sections
          ? {
              sections: {
                create: data.sections.map((sec, sIdx) => ({
                  title: sec.title,
                  sortOrder: sec.sortOrder ?? sIdx,
                  questions: {
                    create: sec.questions.map((q, qIdx) => ({
                      text: q.text,
                      guidance: q.guidance ?? null,
                      sortOrder: q.sortOrder ?? qIdx,
                    })),
                  },
                })),
              },
            }
          : {}),
      },
      include: TEMPLATE_INCLUDE,
    });
  });
}

export async function addCustomAuditQuestion(auditId, data, actor, prisma) {
  requireDb(prisma);
  const audit = await prisma.auditRecord.findUnique({
    where: { id: auditId },
    select: { id: true, auditorId: true, signedOffAt: true },
  });
  if (!audit) throw new AppError('Audit record not found.', 404, 'AUDIT_NOT_FOUND');
  if (audit.signedOffAt) {
    throw new AppError('Signed-off audits are read-only and cannot be edited.', 409, 'AUDIT_SIGNED_OFF');
  }
  const canManage = actor?.permissions?.includes('audits:manage');
  if (!canManage && audit.auditorId !== actor.id) {
    throw new AppError('Only the assigned auditor or an audit manager can add questions.', 403, 'FORBIDDEN');
  }

  const existingAnswers = await prisma.auditAnswer.findMany({
    where: { auditId },
    select: { sectionTitle: true, sectionOrder: true, questionOrder: true },
  });

  const matchingSection = existingAnswers.find((a) => a.sectionTitle === data.sectionTitle);
  const maxSectionOrder = existingAnswers.reduce((m, a) => Math.max(m, a.sectionOrder), -1);
  const sectionOrder = matchingSection ? matchingSection.sectionOrder : maxSectionOrder + 1;
  const maxQOrder = existingAnswers
    .filter((a) => a.sectionTitle === data.sectionTitle)
    .reduce((m, a) => Math.max(m, a.questionOrder), -1);

  return prisma.auditAnswer.create({
    data: {
      auditId,
      templateQuestionId: null,
      sectionTitle: data.sectionTitle,
      questionText: data.questionText,
      sectionOrder,
      questionOrder: maxQOrder + 1,
    },
  });
}

export async function answerAuditQuestion(auditId, answerId, data, actor, prisma) {
  requireDb(prisma);
  const audit = await prisma.auditRecord.findUnique({
    where: { id: auditId },
    select: { id: true, status: true, auditorId: true, signedOffAt: true },
  });
  if (!audit) throw new AppError('Audit record not found.', 404, 'AUDIT_NOT_FOUND');
  if (audit.signedOffAt) {
    throw new AppError('Signed-off audits are read-only and cannot be edited.', 409, 'AUDIT_SIGNED_OFF');
  }
  const canManage = actor?.permissions?.includes('audits:manage');
  if (!canManage && audit.auditorId !== actor.id) {
    throw new AppError('Only the assigned auditor or an audit manager can conduct this audit.', 403, 'FORBIDDEN');
  }

  if (data.result === 'NON_COMPLIANT' && (!data.evidence || !data.evidence.trim())) {
    throw new AppError('Evidence is required for non-compliant answers.', 400, 'EVIDENCE_REQUIRED');
  }

  const answer = await prisma.auditAnswer.findFirst({
    where: { id: answerId, auditId },
    select: { id: true },
  });
  if (!answer) throw new AppError('Audit question not found.', 404, 'ANSWER_NOT_FOUND');

  return prisma.$transaction(async (tx) => {
    const updatedAnswer = await tx.auditAnswer.update({
      where: { id: answerId },
      data: {
        result: data.result,
        evidence: data.evidence ?? null,
        answeredById: actor.id,
        answeredAt: new Date(),
      },
      include: { answeredBy: { select: { id: true, firstName: true, lastName: true } } },
    });

    if (audit.status === 'PLANNED') {
      await tx.auditRecord.update({
        where: { id: auditId },
        data: { status: 'IN_PROGRESS', updatedById: actor.id },
      });
    }

    const allAnswers = await tx.auditAnswer.findMany({
      where: { auditId },
      orderBy: [{ sectionOrder: 'asc' }, { questionOrder: 'asc' }],
    });

    return {
      answer: updatedAnswer,
      scoreSummary: computeAuditScores(allAnswers),
    };
  });
}

export async function completeAudit(auditId, actor, prisma) {
  requireDb(prisma);
  const audit = await prisma.auditRecord.findUnique({
    where: { id: auditId },
    include: {
      answers: { orderBy: [{ sectionOrder: 'asc' }, { questionOrder: 'asc' }] },
    },
  });
  if (!audit) throw new AppError('Audit record not found.', 404, 'AUDIT_NOT_FOUND');
  if (audit.signedOffAt) {
    throw new AppError('Signed-off audits are read-only.', 409, 'AUDIT_SIGNED_OFF');
  }

  const canManage = actor?.permissions?.includes('audits:manage');
  if (!canManage && audit.auditorId !== actor.id) {
    throw new AppError('Only the assigned auditor or an audit manager can complete this audit.', 403, 'FORBIDDEN');
  }

  if (audit.answers.some((a) => !a.result)) {
    throw new AppError('All audit questions must be answered before completing the audit.', 400, 'UNANSWERED_QUESTIONS');
  }

  const scoreSummary = computeAuditScores(audit.answers);
  const nextDueDate = computeNextDueDate(audit.auditDate, audit.frequency);

  const updated = await prisma.auditRecord.update({
    where: { id: auditId },
    data: {
      status: 'COMPLETED',
      completedAt: audit.completedAt || new Date(),
      scorePercent: scoreSummary.overall.scorePercent,
      nextDueDate,
      updatedById: actor.id,
    },
    include: {
      auditor: { select: { id: true, firstName: true, lastName: true } },
      serviceUser: { select: { id: true, referenceCode: true, firstName: true, lastName: true } },
      signedOffBy: { select: { id: true, firstName: true, lastName: true } },
      template: { select: { id: true, title: true, frequency: true } },
    },
  });

  return { audit: updated, scoreSummary };
}

export async function signOffAudit(auditId, data, actor, prisma) {
  requireDb(prisma);
  const audit = await prisma.auditRecord.findUnique({
    where: { id: auditId },
    select: { id: true, auditorId: true, status: true, signedOffAt: true },
  });
  if (!audit) throw new AppError('Audit record not found.', 404, 'AUDIT_NOT_FOUND');
  if (audit.auditorId === actor.id) {
    throw new AppError('The auditor who conducted this audit cannot sign it off.', 403, 'SELF_SIGN_OFF_FORBIDDEN');
  }
  if (audit.status !== 'COMPLETED') {
    throw new AppError('Only completed audits can be signed off.', 400, 'AUDIT_NOT_COMPLETED');
  }
  if (audit.signedOffAt) {
    throw new AppError('This audit is already signed off.', 409, 'AUDIT_SIGNED_OFF');
  }

  return prisma.auditRecord.update({
    where: { id: auditId },
    data: {
      managerReviewNotes: data.managerReviewNotes,
      signedOffById: actor.id,
      signedOffAt: new Date(),
      updatedById: actor.id,
    },
    include: {
      auditor: { select: { id: true, firstName: true, lastName: true } },
      signedOffBy: { select: { id: true, firstName: true, lastName: true } },
    },
  });
}

export async function listAuditActionPlans(auditId, prisma) {
  requireDb(prisma);
  const audit = await prisma.auditRecord.findUnique({ where: { id: auditId }, select: { id: true } });
  if (!audit) throw new AppError('Audit record not found.', 404, 'AUDIT_NOT_FOUND');

  return prisma.actionPlan.findMany({
    where: {
      auditFinding: { auditId },
    },
    include: {
      owner: { select: { id: true, firstName: true, lastName: true } },
      auditFinding: { select: { id: true, findingNumber: true, severity: true, status: true } },
    },
    orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
  });
}

export async function getAuditSchedule(prisma, now = new Date()) {
  requireDb(prisma);
  const templates = await prisma.auditTemplate.findMany({
    where: { isActive: true },
    include: {
      audits: {
        where: { status: 'COMPLETED' },
        orderBy: [{ auditDate: 'desc' }, { completedAt: 'desc' }],
        take: 1,
        select: { id: true, auditRef: true, auditDate: true, completedAt: true, nextDueDate: true },
      },
    },
    orderBy: { title: 'asc' },
  });

  const todayKey = (now instanceof Date ? now : new Date(now)).toISOString().slice(0, 10);

  return templates.map((t) => {
    const lastAudit = t.audits?.[0] || null;
    const nextDue =
      lastAudit?.nextDueDate ||
      (lastAudit?.auditDate ? computeNextDueDate(lastAudit.auditDate, t.frequency) : null);
    const nextDueKey = nextDue ? new Date(nextDue).toISOString().slice(0, 10) : null;

    let dueStatus = 'DUE';
    if (nextDueKey) {
      if (nextDueKey < todayKey) dueStatus = 'OVERDUE';
      else if (nextDueKey === todayKey) dueStatus = 'DUE';
      else dueStatus = 'UPCOMING';
    }

    return {
      templateId: t.id,
      title: t.title,
      auditType: t.auditType,
      frequency: t.frequency,
      lastCompletedAt: lastAudit?.completedAt || lastAudit?.auditDate || null,
      lastAuditId: lastAudit?.id || null,
      lastAuditRef: lastAudit?.auditRef || null,
      nextDueDate: nextDueKey,
      dueStatus,
    };
  });
}


// Only a PLANNED audit with no findings can be deleted (e.g. scheduled by mistake). Its blank answers go with it.
export async function deleteAudit(id, prisma) {
  requireDb(prisma);
  const existing = await prisma.auditRecord.findUnique({
    where: { id },
    select: { id: true, status: true, signedOffAt: true, _count: { select: { findings: true } } },
  });
  if (!existing) {
    throw new AppError('Audit record not found.', 404, 'AUDIT_NOT_FOUND');
  }
  if (existing.status !== 'PLANNED' || existing.signedOffAt) {
    throw new AppError('Only PLANNED audits that have not started can be deleted.', 409, 'RECORD_LOCKED');
  }
  if (existing._count.findings > 0) {
    throw new AppError('This audit already has findings and cannot be deleted.', 409, 'AUDIT_HAS_FINDINGS');
  }
  // Question photos are attachments on each answer; remove them with the audit.
  const answers = await prisma.auditAnswer.findMany({ where: { auditId: id }, select: { id: true } });
  const files = await findAttachmentsForEntities(
    answers.map((a) => ({ entityType: 'AUDIT_ANSWER', entityId: a.id })),
    prisma
  );
  await prisma.$transaction([attachmentDeleteOp(files, prisma), prisma.auditRecord.delete({ where: { id } })]);
  await destroyStoredFiles(files);
  return { deletedId: id };
}
