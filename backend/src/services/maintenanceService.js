import { AppError } from '../utils/AppError.js';

const MAINTENANCE_INCLUDE = {
  reportedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
};

function requireDb(prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }
}

export async function listMaintenanceRequests(query, prisma) {
  requireDb(prisma);
  const { page = 1, limit = 20, status } = query;
  const where = status ? { status } : {};
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    prisma.maintenanceRequest.findMany({
      where,
      include: MAINTENANCE_INCLUDE,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.maintenanceRequest.count({ where }),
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

export async function createMaintenanceRequest(data, actorId, prisma) {
  requireDb(prisma);
  return prisma.maintenanceRequest.create({
    data: {
      title: data.title,
      location: data.location ?? null,
      description: data.description,
      priority: data.priority ?? 'MEDIUM',
      status: 'OPEN',
      reportedById: actorId,
    },
    include: MAINTENANCE_INCLUDE,
  });
}

export async function updateMaintenanceRequest(id, data, prisma) {
  requireDb(prisma);
  const existing = await prisma.maintenanceRequest.findUnique({
    where: { id },
    select: { id: true, status: true, completedAt: true },
  });
  if (!existing) {
    throw new AppError('Maintenance request not found.', 404, 'NOT_FOUND');
  }

  const nextCompletedAt =
    data.status === 'COMPLETED'
      ? existing.completedAt || new Date()
      : data.status
        ? null
        : undefined;

  return prisma.maintenanceRequest.update({
    where: { id },
    data: {
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.priority !== undefined ? { priority: data.priority } : {}),
      ...(data.completionNotes !== undefined ? { completionNotes: data.completionNotes } : {}),
      ...(nextCompletedAt !== undefined ? { completedAt: nextCompletedAt } : {}),
    },
    include: MAINTENANCE_INCLUDE,
  });
}

// Only OPEN requests can be deleted (e.g. raised by mistake); work in progress or done stays in the log.
export async function deleteMaintenanceRequest(id, prisma) {
  requireDb(prisma);
  const existing = await prisma.maintenanceRequest.findUnique({
    where: { id },
    select: { id: true, status: true },
  });
  if (!existing) {
    throw new AppError('Maintenance request not found.', 404, 'NOT_FOUND');
  }
  if (existing.status !== 'OPEN') {
    throw new AppError(
      'Only OPEN maintenance requests can be deleted. In-progress or completed requests stay in the log.',
      409,
      'RECORD_LOCKED'
    );
  }
  await prisma.maintenanceRequest.delete({ where: { id } });
  return { deletedId: id };
}
