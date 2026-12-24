import { AppError } from '../utils/AppError.js';

const USER_SUMMARY_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
};

const SERVICE_USER_SELECT = {
  id: true,
  referenceCode: true,
  firstName: true,
  lastName: true,
  preferredName: true,
  dateOfBirth: true,
  gender: true,
  phone: true,
  email: true,
  addressLine1: true,
  addressLine2: true,
  city: true,
  county: true,
  postcode: true,
  emergencyContactName: true,
  emergencyContactPhone: true,
  emergencyContactRel: true,
  nhsNumber: true,
  doctorName: true,
  doctorPhone: true,
  dentistName: true,
  dentistPhone: true,
  opticianName: true,
  opticianPhone: true,
  localAuthorityName: true,
  localAuthorityPhone: true,
  socialWorkerName: true,
  socialWorkerPhone: true,
  status: true,
  archivedAt: true,
  createdById: true,
  updatedById: true,
  createdBy: { select: USER_SUMMARY_SELECT },
  updatedBy: { select: USER_SUMMARY_SELECT },
  createdAt: true,
  updatedAt: true,
};

export async function listServiceUsers({ page, limit, search, status }, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const where = {
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { referenceCode: { contains: search, mode: 'insensitive' } },
            { firstName: { contains: search, mode: 'insensitive' } },
            { lastName: { contains: search, mode: 'insensitive' } },
            { preferredName: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    prisma.serviceUser.findMany({
      where,
      select: SERVICE_USER_SELECT,
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      skip,
      take: limit,
    }),
    prisma.serviceUser.count({ where }),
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

export async function getServiceUserById(id, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const serviceUser = await prisma.serviceUser.findUnique({
    where: { id },
    select: SERVICE_USER_SELECT,
  });

  if (!serviceUser) {
    throw new AppError('Service user not found.', 404, 'RECORD_NOT_FOUND');
  }

  return serviceUser;
}

export async function createServiceUser(data, actorId, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const existing = await prisma.serviceUser.findUnique({
    where: { referenceCode: data.referenceCode },
    select: { id: true },
  });

  if (existing) {
    throw new AppError(
      `A service user with reference code "${data.referenceCode}" already exists.`,
      409,
      'DUPLICATE_REFERENCE_CODE'
    );
  }

  return prisma.serviceUser.create({
    data: {
      ...data,
      status: 'ACTIVE',
      createdById: actorId,
    },
    select: SERVICE_USER_SELECT,
  });
}

export async function updateServiceUser(id, data, actorId, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const existing = await prisma.serviceUser.findUnique({
    where: { id },
    select: { id: true, referenceCode: true },
  });

  if (!existing) {
    throw new AppError('Service user not found.', 404, 'RECORD_NOT_FOUND');
  }

  if (data.referenceCode && data.referenceCode !== existing.referenceCode) {
    const duplicate = await prisma.serviceUser.findUnique({
      where: { referenceCode: data.referenceCode },
      select: { id: true },
    });
    if (duplicate) {
      throw new AppError(
        `A service user with reference code "${data.referenceCode}" already exists.`,
        409,
        'DUPLICATE_REFERENCE_CODE'
      );
    }
  }

  return prisma.serviceUser.update({
    where: { id },
    data: {
      ...data,
      updatedById: actorId,
    },
    select: SERVICE_USER_SELECT,
  });
}

export async function updateServiceUserStatus(id, status, actorId, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const existing = await prisma.serviceUser.findUnique({
    where: { id },
    select: { id: true, archivedAt: true },
  });

  if (!existing) {
    throw new AppError('Service user not found.', 404, 'RECORD_NOT_FOUND');
  }

  const archivedAt = status === 'ARCHIVED' ? existing.archivedAt || new Date() : null;

  return prisma.serviceUser.update({
    where: { id },
    data: {
      status,
      archivedAt,
      updatedById: actorId,
    },
    select: SERVICE_USER_SELECT,
  });
}

const DIAGNOSIS_SELECT = {
  id: true,
  serviceUserId: true,
  condition: true,
  diagnosedOn: true,
  status: true,
  notes: true,
  createdById: true,
  updatedById: true,
  createdBy: { select: USER_SUMMARY_SELECT },
  updatedBy: { select: USER_SUMMARY_SELECT },
  createdAt: true,
  updatedAt: true,
  archivedAt: true,
};

export async function listServiceUserDiagnoses(serviceUserId, actor, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const su = await prisma.serviceUser.findUnique({ where: { id: serviceUserId }, select: { id: true } });
  if (!su) throw new AppError('Service user not found.', 404, 'RECORD_NOT_FOUND');

  return prisma.serviceUserDiagnosis.findMany({
    where: { serviceUserId, archivedAt: null },
    select: DIAGNOSIS_SELECT,
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
  });
}

export async function createServiceUserDiagnosis(serviceUserId, data, actorId, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }
  const su = await prisma.serviceUser.findUnique({ where: { id: serviceUserId }, select: { id: true } });
  if (!su) throw new AppError('Service user not found.', 404, 'RECORD_NOT_FOUND');

  return prisma.serviceUserDiagnosis.create({
    data: {
      serviceUserId,
      condition: data.condition,
      diagnosedOn: data.diagnosedOn ?? null,
      status: data.status || 'ACTIVE',
      notes: data.notes ?? null,
      createdById: actorId,
    },
    select: DIAGNOSIS_SELECT,
  });
}

export async function updateServiceUserDiagnosis(serviceUserId, diagnosisId, data, actorId, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }
  const existing = await prisma.serviceUserDiagnosis.findFirst({
    where: { id: diagnosisId, serviceUserId, archivedAt: null },
    select: { id: true },
  });
  if (!existing) throw new AppError('Diagnosis not found.', 404, 'RECORD_NOT_FOUND');

  return prisma.serviceUserDiagnosis.update({
    where: { id: diagnosisId },
    data: {
      ...data,
      updatedById: actorId,
    },
    select: DIAGNOSIS_SELECT,
  });
}

export async function archiveServiceUserDiagnosis(serviceUserId, diagnosisId, actorId, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }
  const existing = await prisma.serviceUserDiagnosis.findFirst({
    where: { id: diagnosisId, serviceUserId, archivedAt: null },
    select: { id: true },
  });
  if (!existing) throw new AppError('Diagnosis not found.', 404, 'RECORD_NOT_FOUND');

  return prisma.serviceUserDiagnosis.update({
    where: { id: diagnosisId },
    data: {
      archivedAt: new Date(),
      updatedById: actorId,
    },
    select: DIAGNOSIS_SELECT,
  });
}

export async function getServiceUserOverview(serviceUserId, actor, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const su = await prisma.serviceUser.findUnique({ where: { id: serviceUserId }, select: { id: true } });
  if (!su) throw new AppError('Service user not found.', 404, 'RECORD_NOT_FOUND');

  const [activeMedications, recentIncidents, recentNotes] = await Promise.all([
    prisma.medicationRecord.findMany({
      where: { serviceUserId, status: 'ACTIVE' },
      select: {
        id: true,
        medicationName: true,
        dose: true,
        route: true,
        frequency: true,
        isPrn: true,
        prnIndication: true,
        status: true,
      },
      orderBy: { medicationName: 'asc' },
    }),
    prisma.incidentReport.findMany({
      where: { serviceUserId },
      select: {
        id: true,
        category: true,
        severity: true,
        status: true,
        occurredAt: true,
        title: true,
        incidentTypes: true,
        debriefAt: true,
        signedOffAt: true,
      },
      orderBy: { occurredAt: 'desc' },
      take: 5,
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
        createdAt: true,
        recordedBy: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { activityAt: 'desc' },
      take: 5,
    }),
  ]);

  return {
    activeMedications,
    recentIncidents,
    recentNotes,
  };
}

