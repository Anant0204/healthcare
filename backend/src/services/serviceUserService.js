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

