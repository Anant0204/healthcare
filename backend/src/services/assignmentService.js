import { AppError } from '../utils/AppError.js';

const ASSIGNMENT_SELECT = {
  id: true,
  serviceUserId: true,
  userId: true,
  assignedById: true,
  assignmentSource: true,
  isActive: true,
  startsAt: true,
  endsAt: true,
  createdAt: true,
  updatedAt: true,
  serviceUser: {
    select: {
      id: true,
      referenceCode: true,
      firstName: true,
      lastName: true,
      status: true,
    },
  },
  user: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      isActive: true,
      role: { select: { name: true } },
    },
  },
  assignedBy: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
    },
  },
};

export async function listAssignableWorkers(prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  return prisma.user.findMany({
    where: {
      isActive: true,
      role: { name: 'CARE_WORKER' },
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      role: { select: { name: true } },
    },
    orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
  });
}

export async function listAssignments({ serviceUserId, userId, activeOnly }, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  return prisma.serviceUserAssignment.findMany({
    where: {
      ...(serviceUserId ? { serviceUserId } : {}),
      ...(userId ? { userId } : {}),
      ...(activeOnly ? { isActive: true } : {}),
    },
    select: ASSIGNMENT_SELECT,
    orderBy: [{ isActive: 'desc' }, { startsAt: 'desc' }],
  });
}

export async function createAssignment({ serviceUserId, userId }, actorId, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const [serviceUser, worker, existingActive] = await Promise.all([
    prisma.serviceUser.findUnique({
      where: { id: serviceUserId },
      select: { id: true, status: true },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, isActive: true, role: { select: { name: true } } },
    }),
    prisma.serviceUserAssignment.findFirst({
      where: { serviceUserId, userId, isActive: true },
      select: { id: true },
    }),
  ]);

  if (!serviceUser) {
    throw new AppError('Service user not found.', 404, 'RECORD_NOT_FOUND');
  }
  if (serviceUser.status === 'ARCHIVED') {
    throw new AppError(
      'Cannot assign workers to an archived service user.',
      400,
      'ARCHIVED_SERVICE_USER'
    );
  }
  if (!worker || !worker.isActive) {
    throw new AppError('Selected user must be an active user.', 400, 'INVALID_USER');
  }
  if (worker.role?.name !== 'CARE_WORKER') {
    throw new AppError(
      'Only users with the CARE_WORKER role can be assigned as support workers.',
      400,
      'INELIGIBLE_ASSIGNMENT_USER'
    );
  }
  if (existingActive) {
    throw new AppError(
      'This worker already has an active assignment for this service user.',
      409,
      'DUPLICATE_ACTIVE_ASSIGNMENT'
    );
  }

  try {
    return await prisma.serviceUserAssignment.create({
      data: {
        serviceUserId,
        userId,
        assignedById: actorId,
        assignmentSource: 'MANUAL',
        isActive: true,
      },
      select: ASSIGNMENT_SELECT,
    });
  } catch (err) {
    if (err?.code === 'P2002') {
      throw new AppError(
        'This worker already has an active assignment for this service user.',
        409,
        'DUPLICATE_ACTIVE_ASSIGNMENT'
      );
    }
    throw err;
  }
}

export async function revokeAssignment(id, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const existing = await prisma.serviceUserAssignment.findUnique({
    where: { id },
    select: { id: true, isActive: true },
  });

  if (!existing) {
    throw new AppError('Assignment not found.', 404, 'RECORD_NOT_FOUND');
  }
  if (!existing.isActive) {
    throw new AppError('Assignment is already revoked.', 400, 'ASSIGNMENT_ALREADY_REVOKED');
  }

  return prisma.serviceUserAssignment.update({
    where: { id },
    data: {
      isActive: false,
      endsAt: new Date(),
    },
    select: ASSIGNMENT_SELECT,
  });
}

