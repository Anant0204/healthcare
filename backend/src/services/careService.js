import { AppError } from '../utils/AppError.js';
import { NUTRITION_LOG_WHERE } from '../utils/nutritionLogs.js';
import {
  assertAssignedServiceUserAccess,
  getAssignedServiceUserFilter,
} from '../utils/assignmentAccess.js';

const USER_NAME_SELECT = { id: true, firstName: true, lastName: true };
const SERVICE_USER_SELECT = {
  id: true,
  referenceCode: true,
  firstName: true,
  lastName: true,
  preferredName: true,
  status: true,
};

function requireDb(prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }
}

async function buildServiceUserScopeWhere(serviceUserId, actor, prisma) {
  if (serviceUserId) {
    await assertAssignedServiceUserAccess(serviceUserId, actor, prisma);
    return { serviceUserId };
  }
  const assignedIds = await getAssignedServiceUserFilter(actor, prisma);
  if (assignedIds !== null) {
    return { serviceUserId: { in: assignedIds } };
  }
  return {};
}

async function assertServiceUserExists(serviceUserId, prisma) {
  const su = await prisma.serviceUser.findUnique({
    where: { id: serviceUserId },
    select: { id: true, status: true },
  });
  if (!su) {
    throw new AppError('Service user not found.', 404, 'SERVICE_USER_NOT_FOUND');
  }
  if (su.status === 'ARCHIVED') {
    throw new AppError('Cannot record new entries for an archived service user.', 400, 'SERVICE_USER_ARCHIVED');
  }
  return su;
}

export async function listAuthorisedServiceUsers(actor, prisma) {
  requireDb(prisma);
  const assignedIds = await getAssignedServiceUserFilter(actor, prisma);
  const where = {
    status: { not: 'ARCHIVED' },
    ...(assignedIds !== null ? { id: { in: assignedIds } } : {}),
  };

  return prisma.serviceUser.findMany({
    where,
    select: SERVICE_USER_SELECT,
    orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
  });
}

export async function listOtherCareRecordsForDailyNotes(query, actor, prisma) {
  requireDb(prisma);
  const scopeWhere = await buildServiceUserScopeWhere(query?.serviceUserId, actor, prisma);
  const dateStr = query?.date || new Date().toISOString().slice(0, 10);
  const dayStart = new Date(`${dateStr}T00:00:00.000Z`);
  const dayEnd = new Date(`${dateStr}T23:59:59.999Z`);

  const [foodRows, clinicalRows, incidentRows] = await Promise.all([
    prisma.foodNutritionRecord.findMany({
      where: { ...scopeWhere, recordedAt: { gte: dayStart, lte: dayEnd } },
      include: {
        serviceUser: { select: SERVICE_USER_SELECT },
        recordedBy: { select: USER_NAME_SELECT },
      },
      orderBy: { recordedAt: 'desc' },
      take: 25,
    }),
    prisma.clinicalObservation.findMany({
      where: { ...scopeWhere, recordedAt: { gte: dayStart, lte: dayEnd } },
      include: {
        serviceUser: { select: SERVICE_USER_SELECT },
        recordedBy: { select: USER_NAME_SELECT },
      },
      orderBy: { recordedAt: 'desc' },
      take: 25,
    }),
    prisma.incidentReport.findMany({
      where: { ...scopeWhere, occurredAt: { gte: dayStart, lte: dayEnd } },
      include: {
        serviceUser: { select: SERVICE_USER_SELECT },
        recordedBy: { select: USER_NAME_SELECT },
      },
      orderBy: { occurredAt: 'desc' },
      take: 25,
    }),
  ]);

  const items = [
    ...foodRows.map((r) => ({
      id: r.id,
      module: 'FOOD_NUTRITION',
      label: 'Food & Nutrition',
      title: String(r.recordType || 'MEAL').replace(/_/g, ' '),
      summary: [
        r.mealType,
        r.foodItems,
        r.intakeAmount ? `Ate: ${r.intakeAmount}` : null,
        r.fluidMl !== null && r.fluidMl !== undefined ? `${r.fluidMl} ml fluid` : null,
        r.weightKg !== null && r.weightKg !== undefined ? `${r.weightKg} kg` : null,
        r.notes,
      ]
        .filter(Boolean)
        .join(' • '),
      occurredAt: r.recordedAt,
      serviceUser: r.serviceUser,
      recordedBy: r.recordedBy,
      path: '/care/food-nutrition',
    })),
    ...clinicalRows.map((r) => ({
      id: r.id,
      module: 'CLINICAL',
      label: 'Clinical Observation',
      title: r.title || String(r.category || 'OBSERVATION').replace(/_/g, ' '),
      summary: [
        r.temperatureC !== null && r.temperatureC !== undefined ? `${r.temperatureC}°C` : null,
        r.pulseBpm !== null && r.pulseBpm !== undefined ? `${r.pulseBpm} bpm` : null,
        r.bloodPressure ? `BP ${r.bloodPressure}` : null,
        r.observationNotes,
      ]
        .filter(Boolean)
        .join(' • '),
      occurredAt: r.recordedAt,
      serviceUser: r.serviceUser,
      recordedBy: r.recordedBy,
      path: '/care/clinical-care',
    })),
    ...incidentRows.map((r) => ({
      id: r.id,
      module: 'INCIDENT',
      label: 'Incident Report',
      title: r.title || String(r.category || 'INCIDENT').replace(/_/g, ' '),
      summary: r.description || '',
      severity: r.severity,
      status: r.status,
      occurredAt: r.occurredAt,
      serviceUser: r.serviceUser,
      recordedBy: r.recordedBy,
      path: '/care/incidents',
    })),
  ].sort((a, b) => new Date(b.occurredAt) - new Date(a.occurredAt));

  return { date: dateStr, items };
}

export async function getServiceUserCareContext(serviceUserId, actor, prisma) {
  requireDb(prisma);
  await assertAssignedServiceUserAccess(serviceUserId, actor, prisma);

  const serviceUser = await prisma.serviceUser.findUnique({
    where: { id: serviceUserId },
    select: {
      ...SERVICE_USER_SELECT,
      dateOfBirth: true,
      emergencyContactName: true,
      emergencyContactPhone: true,
      emergencyContactRel: true,
    },
  });
  if (!serviceUser) {
    throw new AppError('Service user not found.', 404, 'SERVICE_USER_NOT_FOUND');
  }

  const [carePlans, riskAssessments, recentNotes] = await Promise.all([
    prisma.carePlan.findMany({
      where: { serviceUserId, status: { in: ['ACTIVE', 'UNDER_REVIEW'] } },
      select: {
        id: true,
        planReference: true,
        title: true,
        domain: true,
        summary: true,
        goals: true,
        supportNeeds: true,
        preferences: true,
        status: true,
        nextReviewDate: true,
      },
      orderBy: { updatedAt: 'desc' },
      take: 10,
    }),
    prisma.riskAssessment.findMany({
      where: { serviceUserId, status: { in: ['ACTIVE', 'UNDER_REVIEW'] } },
      select: {
        id: true,
        assessmentRef: true,
        title: true,
        category: true,
        riskLevel: true,
        hazardDescription: true,
        existingControls: true,
        status: true,
      },
      orderBy: { updatedAt: 'desc' },
      take: 10,
    }),
    prisma.dailyCareNote.findMany({
      where: { serviceUserId },
      select: {
        id: true,
        activityAt: true,
        shiftType: true,
        category: true,
        noteText: true,
        hasConcern: true,
        escalationRequired: true,
      },
      orderBy: { activityAt: 'desc' },
      take: 5,
    }),
  ]);

  return {
    serviceUser,
    carePlans,
    riskAssessments: riskAssessments.map(({ assessmentRef, hazardDescription, existingControls, ...ra }) => ({
      ...ra,
      assessmentReference: assessmentRef,
      summary: hazardDescription,
      mitigationPlan: existingControls,
    })),
    recentNotes,
  };
}

async function paginate(delegate, where, orderBy, { page = 1, limit = 20 }, include) {
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    delegate.findMany({ where, include, orderBy, skip, take: limit }),
    delegate.count({ where }),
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

// 1. Food & Nutrition
export async function listFoodNutrition(query, actor, prisma) {
  requireDb(prisma);
  const scopeWhere = await buildServiceUserScopeWhere(query.serviceUserId, actor, prisma);
  const where = {
    ...scopeWhere,
    ...(query.recordType ? { recordType: query.recordType } : {}),
    ...(query.log ? { AND: [NUTRITION_LOG_WHERE[query.log]] } : {}),
  };
  const pageRes = await paginate(
    prisma.foodNutritionRecord,
    where,
    { recordedAt: 'desc' },
    query,
    {
      serviceUser: { select: SERVICE_USER_SELECT },
      recordedBy: { select: USER_NAME_SELECT },
      carePlan: { select: { id: true, planReference: true, title: true } },
      riskAssessment: { select: { id: true, assessmentRef: true, title: true, riskLevel: true } },
    }
  );
  return {
    ...pageRes,
    items: pageRes.items.map((item) => ({
      ...item,
      riskAssessment: item.riskAssessment
        ? { ...item.riskAssessment, assessmentReference: item.riskAssessment.assessmentRef }
        : null,
    })),
  };
}

export async function createFoodNutrition(data, actor, prisma) {
  requireDb(prisma);
  await assertAssignedServiceUserAccess(data.serviceUserId, actor, prisma);
  await assertServiceUserExists(data.serviceUserId, prisma);

  if (data.carePlanId) {
    const cp = await prisma.carePlan.findUnique({ where: { id: data.carePlanId }, select: { serviceUserId: true } });
    if (!cp || cp.serviceUserId !== data.serviceUserId) {
      throw new AppError('Linked care plan does not belong to this service user.', 400, 'INVALID_CARE_PLAN');
    }
  }
  if (data.riskAssessmentId) {
    const ra = await prisma.riskAssessment.findUnique({ where: { id: data.riskAssessmentId }, select: { serviceUserId: true } });
    if (!ra || ra.serviceUserId !== data.serviceUserId) {
      throw new AppError('Linked risk assessment does not belong to this service user.', 400, 'INVALID_RISK_ASSESSMENT');
    }
  }

  return prisma.foodNutritionRecord.create({
    data: {
      serviceUserId: data.serviceUserId,
      carePlanId: data.carePlanId || null,
      riskAssessmentId: data.riskAssessmentId || null,
      recordType: data.recordType,
      recordedAt: data.recordedAt || new Date(),
      mealType: data.mealType,
      foodItems: data.foodItems,
      intakeAmount: data.intakeAmount,
      fluidMl: data.fluidMl ?? null,
      weightKg: data.weightKg ?? null,
      bmi: data.bmi ?? null,
      dietaryNotes: data.dietaryNotes,
      concernFlag: data.concernFlag,
      notes: data.notes,
      recordedById: actor.id,
    },
    include: {
      serviceUser: { select: SERVICE_USER_SELECT },
      recordedBy: { select: USER_NAME_SELECT },
    },
  });
}

// 2. Clinical Observations (Clinical Care, Health Recordings, Mental Health & Wellbeing)
export async function listClinicalObservations(query, actor, prisma) {
  requireDb(prisma);
  const scopeWhere = await buildServiceUserScopeWhere(query.serviceUserId, actor, prisma);
  const cats = query.categories
    ? query.categories.split(',').map((s) => s.trim()).filter(Boolean)
    : query.category
      ? [query.category]
      : null;

  const where = {
    ...scopeWhere,
    ...(cats?.length ? { category: { in: cats } } : {}),
  };

  return paginate(
    prisma.clinicalObservation,
    where,
    { recordedAt: 'desc' },
    query,
    { serviceUser: { select: SERVICE_USER_SELECT }, recordedBy: { select: USER_NAME_SELECT } }
  );
}

export async function createClinicalObservation(data, actor, prisma) {
  requireDb(prisma);
  await assertAssignedServiceUserAccess(data.serviceUserId, actor, prisma);
  await assertServiceUserExists(data.serviceUserId, prisma);

  return prisma.clinicalObservation.create({
    data: {
      serviceUserId: data.serviceUserId,
      category: data.category,
      recordedAt: data.recordedAt || new Date(),
      title: data.title,
      temperatureC: data.temperatureC ?? null,
      pulseBpm: data.pulseBpm ?? null,
      bloodPressure: data.bloodPressure,
      respiratoryRate: data.respiratoryRate ?? null,
      oxygenSatPct: data.oxygenSatPct ?? null,
      bloodGlucose: data.bloodGlucose ?? null,
      moodScore: data.moodScore ?? null,
      observationNotes: data.observationNotes,
      followUpRequired: data.followUpRequired,
      followUpNotes: data.followUpNotes,
      recordedById: actor.id,
    },
    include: { serviceUser: { select: SERVICE_USER_SELECT }, recordedBy: { select: USER_NAME_SELECT } },
  });
}

// 3. Personal Care (stored in DailyCareNote with category = 'Personal Care')
function mapPersonalCareNote(note) {
  const details = note.structuredDetails && typeof note.structuredDetails === 'object' ? note.structuredDetails : {};
  return {
    id: note.id,
    serviceUserId: note.serviceUserId,
    supportType: details.supportType || 'PERSONAL_CARE',
    recordedAt: note.activityAt,
    assistanceLevel: details.assistanceLevel || 'ASSISTED',
    dignityChecked: details.dignityChecked ?? true,
    independenceNotes: details.independenceNotes ?? null,
    notes: note.noteText,
    recordedById: note.recordedById,
    createdAt: note.createdAt,
    serviceUser: note.serviceUser,
    recordedBy: note.recordedBy,
  };
}

export async function listPersonalCare(query, actor, prisma) {
  requireDb(prisma);
  const scopeWhere = await buildServiceUserScopeWhere(query.serviceUserId, actor, prisma);
  const where = {
    ...scopeWhere,
    category: 'Personal Care',
    ...(query.supportType
      ? { structuredDetails: { path: ['supportType'], equals: query.supportType } }
      : {}),
  };
  const result = await paginate(
    prisma.dailyCareNote,
    where,
    { activityAt: 'desc' },
    query,
    { serviceUser: { select: SERVICE_USER_SELECT }, recordedBy: { select: USER_NAME_SELECT } }
  );
  return { ...result, items: result.items.map(mapPersonalCareNote) };
}

export async function createPersonalCare(data, actor, prisma) {
  requireDb(prisma);
  await assertAssignedServiceUserAccess(data.serviceUserId, actor, prisma);
  await assertServiceUserExists(data.serviceUserId, prisma);

  const created = await prisma.dailyCareNote.create({
    data: {
      serviceUserId: data.serviceUserId,
      category: 'Personal Care',
      activityAt: data.recordedAt || new Date(),
      noteText: data.notes,
      structuredDetails: {
        recordType: 'PERSONAL_CARE',
        supportType: data.supportType,
        assistanceLevel: data.assistanceLevel,
        dignityChecked: data.dignityChecked,
        independenceNotes: data.independenceNotes ?? null,
      },
      recordedById: actor.id,
    },
    include: { serviceUser: { select: SERVICE_USER_SELECT }, recordedBy: { select: USER_NAME_SELECT } },
  });
  return mapPersonalCareNote(created);
}

// 4. Activities & Social Engagement (shared with Family Portal)
export async function listActivities(query, actor, prisma) {
  requireDb(prisma);
  const scopeWhere = await buildServiceUserScopeWhere(query.serviceUserId, actor, prisma);
  return paginate(
    prisma.serviceUserActivity,
    scopeWhere,
    { occurredAt: 'desc' },
    query,
    { serviceUser: { select: SERVICE_USER_SELECT }, createdBy: { select: USER_NAME_SELECT } }
  );
}

export async function createActivity(data, actor, prisma) {
  requireDb(prisma);
  await assertAssignedServiceUserAccess(data.serviceUserId, actor, prisma);
  await assertServiceUserExists(data.serviceUserId, prisma);

  return prisma.serviceUserActivity.create({
    data: {
      serviceUserId: data.serviceUserId,
      title: data.title,
      category: data.category,
      description: data.description,
      engagementLevel: data.engagementLevel,
      occurredAt: data.occurredAt || new Date(),
      visibility: data.visibility,
      createdById: actor.id,
    },
    include: { serviceUser: { select: SERVICE_USER_SELECT }, createdBy: { select: USER_NAME_SELECT } },
  });
}

export async function updateActivityVisibility(id, visibility, actor, prisma) {
  requireDb(prisma);
  const existing = await prisma.serviceUserActivity.findUnique({ where: { id }, select: { serviceUserId: true } });
  if (!existing) throw new AppError('Activity not found.', 404, 'RECORD_NOT_FOUND');
  await assertAssignedServiceUserAccess(existing.serviceUserId, actor, prisma);

  return prisma.serviceUserActivity.update({
    where: { id },
    data: { visibility },
    include: { serviceUser: { select: SERVICE_USER_SELECT }, createdBy: { select: USER_NAME_SELECT } },
  });
}

// 5. Health Visits & Appointments (shared with Family Portal)
export async function listAppointments(query, actor, prisma) {
  requireDb(prisma);
  const scopeWhere = await buildServiceUserScopeWhere(query.serviceUserId, actor, prisma);
  const where = {
    ...scopeWhere,
    ...(query.status ? { status: query.status } : {}),
  };
  return paginate(
    prisma.serviceUserAppointment,
    where,
    { startsAt: 'asc' },
    query,
    { serviceUser: { select: SERVICE_USER_SELECT }, createdBy: { select: USER_NAME_SELECT } }
  );
}

export async function createAppointment(data, actor, prisma) {
  requireDb(prisma);
  await assertAssignedServiceUserAccess(data.serviceUserId, actor, prisma);
  await assertServiceUserExists(data.serviceUserId, prisma);

  return prisma.serviceUserAppointment.create({
    data: {
      serviceUserId: data.serviceUserId,
      title: data.title,
      appointmentType: data.appointmentType,
      clinicianOrOrg: data.clinicianOrOrg,
      location: data.location,
      startsAt: data.startsAt,
      endsAt: data.endsAt || null,
      outcomeNotes: data.outcomeNotes,
      shareWithFamily: data.shareWithFamily,
      familyVisibleNote: data.familyVisibleNote,
      internalNote: data.internalNote,
      createdById: actor.id,
    },
    include: { serviceUser: { select: SERVICE_USER_SELECT }, createdBy: { select: USER_NAME_SELECT } },
  });
}

export async function updateAppointment(id, data, actor, prisma) {
  requireDb(prisma);
  const existing = await prisma.serviceUserAppointment.findUnique({ where: { id }, select: { serviceUserId: true } });
  if (!existing) throw new AppError('Appointment not found.', 404, 'RECORD_NOT_FOUND');
  await assertAssignedServiceUserAccess(existing.serviceUserId, actor, prisma);

  return prisma.serviceUserAppointment.update({
    where: { id },
    data,
    include: { serviceUser: { select: SERVICE_USER_SELECT }, createdBy: { select: USER_NAME_SELECT } },
  });
}

const INCIDENT_INCLUDE = {
  serviceUser: { select: SERVICE_USER_SELECT },
  recordedBy: { select: USER_NAME_SELECT },
  debriefBy: { select: USER_NAME_SELECT },
  signedOffBy: { select: USER_NAME_SELECT },
};

// 6. Incidents & Safeguarding
export async function listIncidents(query, actor, prisma) {
  requireDb(prisma);
  const scopeWhere = await buildServiceUserScopeWhere(query.serviceUserId, actor, prisma);
  const cats = query.categories
    ? query.categories.split(',').map((s) => s.trim()).filter(Boolean)
    : query.category
      ? [query.category]
      : null;

  const where = {
    ...scopeWhere,
    ...(cats?.length ? { category: { in: cats } } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.debriefPending ? { debriefAt: null } : {}),
  };

  return paginate(
    prisma.incidentReport,
    where,
    { occurredAt: 'desc' },
    query,
    INCIDENT_INCLUDE
  );
}

export async function createIncident(data, actor, prisma) {
  requireDb(prisma);
  await assertAssignedServiceUserAccess(data.serviceUserId, actor, prisma);
  await assertServiceUserExists(data.serviceUserId, prisma);

  return prisma.incidentReport.create({
    data: {
      serviceUserId: data.serviceUserId,
      category: data.category,
      incidentTypes: data.incidentTypes || [],
      severity: data.severity,
      occurredAt: data.occurredAt || new Date(),
      location: data.location,
      title: data.title,
      description: data.description,
      immediateAction: data.immediateAction,
      followUpActions: data.followUpActions,
      safeguardingReferralRef: data.safeguardingReferralRef,
      recordedById: actor.id,
    },
    include: INCIDENT_INCLUDE,
  });
}

export async function updateIncident(id, data, actor, prisma) {
  requireDb(prisma);
  const existing = await prisma.incidentReport.findUnique({
    where: { id },
    select: { serviceUserId: true, signedOffAt: true },
  });
  if (!existing) throw new AppError('Incident report not found.', 404, 'RECORD_NOT_FOUND');
  await assertAssignedServiceUserAccess(existing.serviceUserId, actor, prisma);

  if (existing.signedOffAt) {
    throw new AppError('Signed-off incidents are read-only and cannot be edited.', 409, 'INCIDENT_SIGNED_OFF');
  }

  return prisma.incidentReport.update({
    where: { id },
    data,
    include: INCIDENT_INCLUDE,
  });
}

export async function completeIncidentDebrief(id, data, actor, prisma) {
  requireDb(prisma);
  const existing = await prisma.incidentReport.findUnique({
    where: { id },
    select: { serviceUserId: true, signedOffAt: true },
  });
  if (!existing) throw new AppError('Incident report not found.', 404, 'RECORD_NOT_FOUND');
  await assertAssignedServiceUserAccess(existing.serviceUserId, actor, prisma);

  if (existing.signedOffAt) {
    throw new AppError('Signed-off incidents are read-only and cannot be edited.', 409, 'INCIDENT_SIGNED_OFF');
  }

  return prisma.incidentReport.update({
    where: { id },
    data: {
      debriefNotes: data.debriefNotes,
      debriefLearning: data.debriefLearning,
      debriefById: actor.id,
      debriefAt: new Date(),
    },
    include: INCIDENT_INCLUDE,
  });
}

export async function signOffIncident(id, data, actor, prisma) {
  requireDb(prisma);
  const existing = await prisma.incidentReport.findUnique({
    where: { id },
    select: { serviceUserId: true, debriefAt: true, signedOffAt: true },
  });
  if (!existing) throw new AppError('Incident report not found.', 404, 'RECORD_NOT_FOUND');
  await assertAssignedServiceUserAccess(existing.serviceUserId, actor, prisma);

  if (existing.signedOffAt) {
    throw new AppError('Incident is already signed off.', 409, 'INCIDENT_SIGNED_OFF');
  }
  if (!existing.debriefAt) {
    throw new AppError('Staff debrief must be completed before manager sign-off.', 400, 'DEBRIEF_REQUIRED');
  }

  return prisma.incidentReport.update({
    where: { id },
    data: {
      managementFeedback: data.managementFeedback,
      signedOffById: actor.id,
      signedOffAt: new Date(),
      status: 'CLOSED',
    },
    include: INCIDENT_INCLUDE,
  });
}

// 7. Daily Handover
export async function listHandovers(query, actor, prisma) {
  requireDb(prisma);
  const assignedIds = await getAssignedServiceUserFilter(actor, prisma);
  const where = {
    ...(query.direction ? { direction: query.direction } : {}),
    ...(query.serviceUserId
      ? await buildServiceUserScopeWhere(query.serviceUserId, actor, prisma)
      : assignedIds !== null
        ? { OR: [{ serviceUserId: { in: assignedIds } }, { serviceUserId: null }] }
        : {}),
  };

  return paginate(
    prisma.shiftHandover,
    where,
    [{ shiftDate: 'desc' }, { createdAt: 'desc' }],
    query,
    { serviceUser: { select: SERVICE_USER_SELECT }, recordedBy: { select: USER_NAME_SELECT } }
  );
}

export async function createHandover(data, actor, prisma) {
  requireDb(prisma);
  if (data.serviceUserId) {
    await assertAssignedServiceUserAccess(data.serviceUserId, actor, prisma);
    await assertServiceUserExists(data.serviceUserId, prisma);
  }

  return prisma.shiftHandover.create({
    data: {
      serviceUserId: data.serviceUserId || null,
      direction: data.direction,
      shiftDate: data.shiftDate || new Date(),
      shiftType: data.shiftType,
      summary: data.summary,
      importantUpdates: data.importantUpdates,
      outstandingTasks: data.outstandingTasks,
      risksAndConcerns: data.risksAndConcerns,
      recordedById: actor.id,
    },
    include: { serviceUser: { select: SERVICE_USER_SELECT }, recordedBy: { select: USER_NAME_SELECT } },
  });
}

// 8. Behaviour Monitoring (ABC Charts — stored in DailyCareNote with category = 'Behaviour Monitoring')
function mapBehaviourNote(note) {
  const details = note.structuredDetails && typeof note.structuredDetails === 'object' ? note.structuredDetails : {};
  return {
    id: note.id,
    serviceUserId: note.serviceUserId,
    occurredAt: note.activityAt,
    severity: details.severity || 'LOW',
    antecedent: details.antecedent || '',
    behaviour: details.behaviour || '',
    consequence: details.consequence || '',
    deEscalationUsed: details.deEscalationUsed ?? null,
    followUpNotes: details.followUpNotes ?? null,
    recordedById: note.recordedById,
    createdAt: note.createdAt,
    serviceUser: note.serviceUser,
    recordedBy: note.recordedBy,
  };
}

export async function listBehaviours(query, actor, prisma) {
  requireDb(prisma);
  const scopeWhere = await buildServiceUserScopeWhere(query.serviceUserId, actor, prisma);
  const where = { ...scopeWhere, category: 'Behaviour Monitoring' };
  const result = await paginate(
    prisma.dailyCareNote,
    where,
    { activityAt: 'desc' },
    query,
    { serviceUser: { select: SERVICE_USER_SELECT }, recordedBy: { select: USER_NAME_SELECT } }
  );
  return { ...result, items: result.items.map(mapBehaviourNote) };
}

export async function createBehaviour(data, actor, prisma) {
  requireDb(prisma);
  await assertAssignedServiceUserAccess(data.serviceUserId, actor, prisma);
  await assertServiceUserExists(data.serviceUserId, prisma);

  const severity = data.severity || 'LOW';
  const created = await prisma.dailyCareNote.create({
    data: {
      serviceUserId: data.serviceUserId,
      category: 'Behaviour Monitoring',
      activityAt: data.occurredAt || new Date(),
      noteText: `A: ${data.antecedent} | B: ${data.behaviour} | C: ${data.consequence}`,
      hasConcern: severity === 'HIGH' || severity === 'CRITICAL',
      escalationRequired: severity === 'CRITICAL',
      structuredDetails: {
        recordType: 'BEHAVIOUR_ABC',
        severity,
        antecedent: data.antecedent,
        behaviour: data.behaviour,
        consequence: data.consequence,
        deEscalationUsed: data.deEscalationUsed ?? null,
        followUpNotes: data.followUpNotes ?? null,
      },
      recordedById: actor.id,
    },
    include: { serviceUser: { select: SERVICE_USER_SELECT }, recordedBy: { select: USER_NAME_SELECT } },
  });
  return mapBehaviourNote(created);
}

// 9. One-to-One Support (stored in DailyCareNote with category = 'One-to-One Support')
function mapOneToOneNote(note) {
  const details = note.structuredDetails && typeof note.structuredDetails === 'object' ? note.structuredDetails : {};
  return {
    id: note.id,
    serviceUserId: note.serviceUserId,
    sessionDate: note.activityAt,
    durationMinutes: details.durationMinutes ?? 60,
    supportFocus: details.supportFocus || '',
    sessionSummary: details.sessionSummary || note.noteText,
    progressNotes: details.progressNotes ?? null,
    goalsLinked: details.goalsLinked ?? null,
    recordedById: note.recordedById,
    createdAt: note.createdAt,
    serviceUser: note.serviceUser,
    recordedBy: note.recordedBy,
  };
}

export async function listOneToOne(query, actor, prisma) {
  requireDb(prisma);
  const scopeWhere = await buildServiceUserScopeWhere(query.serviceUserId, actor, prisma);
  const where = { ...scopeWhere, category: 'One-to-One Support' };
  const result = await paginate(
    prisma.dailyCareNote,
    where,
    { activityAt: 'desc' },
    query,
    { serviceUser: { select: SERVICE_USER_SELECT }, recordedBy: { select: USER_NAME_SELECT } }
  );
  return { ...result, items: result.items.map(mapOneToOneNote) };
}

export async function createOneToOne(data, actor, prisma) {
  requireDb(prisma);
  await assertAssignedServiceUserAccess(data.serviceUserId, actor, prisma);
  await assertServiceUserExists(data.serviceUserId, prisma);

  const created = await prisma.dailyCareNote.create({
    data: {
      serviceUserId: data.serviceUserId,
      category: 'One-to-One Support',
      activityAt: data.sessionDate || new Date(),
      noteText: `${data.supportFocus}: ${data.sessionSummary}`,
      structuredDetails: {
        recordType: 'ONE_TO_ONE',
        durationMinutes: data.durationMinutes,
        supportFocus: data.supportFocus,
        sessionSummary: data.sessionSummary,
        progressNotes: data.progressNotes ?? null,
        goalsLinked: data.goalsLinked ?? null,
      },
      recordedById: actor.id,
    },
    include: { serviceUser: { select: SERVICE_USER_SELECT }, recordedBy: { select: USER_NAME_SELECT } },
  });
  return mapOneToOneNote(created);
}

// 10. Tasks & Daily Checks
export async function listDailyChecks(query, actor, prisma) {
  requireDb(prisma);
  const scopeWhere = await buildServiceUserScopeWhere(query.serviceUserId, actor, prisma);
  const where = {
    ...scopeWhere,
    ...(query.status ? { status: query.status } : {}),
  };
  return paginate(
    prisma.dailyTaskCheck,
    where,
    [{ taskDate: 'desc' }, { createdAt: 'desc' }],
    query,
    {
      serviceUser: { select: SERVICE_USER_SELECT },
      createdBy: { select: USER_NAME_SELECT },
      completedBy: { select: USER_NAME_SELECT },
    }
  );
}

export async function createDailyCheck(data, actor, prisma) {
  requireDb(prisma);
  await assertAssignedServiceUserAccess(data.serviceUserId, actor, prisma);
  await assertServiceUserExists(data.serviceUserId, prisma);

  return prisma.dailyTaskCheck.create({
    data: {
      serviceUserId: data.serviceUserId,
      taskDate: data.taskDate || new Date(),
      shiftType: data.shiftType,
      category: data.category,
      title: data.title,
      notes: data.notes,
      createdById: actor.id,
    },
    include: {
      serviceUser: { select: SERVICE_USER_SELECT },
      createdBy: { select: USER_NAME_SELECT },
      completedBy: { select: USER_NAME_SELECT },
    },
  });
}

export async function updateDailyCheck(id, data, actor, prisma) {
  requireDb(prisma);
  const existing = await prisma.dailyTaskCheck.findUnique({ where: { id }, select: { serviceUserId: true } });
  if (!existing) throw new AppError('Daily check task not found.', 404, 'RECORD_NOT_FOUND');
  await assertAssignedServiceUserAccess(existing.serviceUserId, actor, prisma);

  return prisma.dailyTaskCheck.update({
    where: { id },
    data: {
      status: data.status,
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
      completedAt: data.status === 'COMPLETED' ? new Date() : null,
      completedById: data.status === 'COMPLETED' ? actor.id : null,
    },
    include: {
      serviceUser: { select: SERVICE_USER_SELECT },
      createdBy: { select: USER_NAME_SELECT },
      completedBy: { select: USER_NAME_SELECT },
    },
  });
}
