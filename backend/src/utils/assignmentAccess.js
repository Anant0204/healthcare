import { AppError } from './AppError.js';

export function isWorkerRestricted(actor) {
  return actor?.role?.name === 'CARE_WORKER' || !actor?.permissions?.includes('service_users:view');
}

/**
 * Returns active assigned serviceUserIds for restricted workers, or null if unrestricted.
 */
export async function getAssignedServiceUserFilter(actor, prisma) {
  if (!isWorkerRestricted(actor)) {
    return null;
  }

  const assignments = await prisma.serviceUserAssignment.findMany({
    where: { userId: actor.id, isActive: true },
    select: { serviceUserId: true },
  });

  return assignments.map((a) => a.serviceUserId);
}

/**
 * Verifies a restricted worker has an active assignment for the target serviceUserId.
 */
export async function assertAssignedServiceUserAccess(serviceUserId, actor, prisma) {
  if (!isWorkerRestricted(actor)) {
    return;
  }

  const active = await prisma.serviceUserAssignment.findFirst({
    where: {
      serviceUserId,
      userId: actor.id,
      isActive: true,
    },
    select: { id: true },
  });

  if (!active) {
    throw new AppError(
      'You do not have an active assignment for this service user.',
      403,
      'FORBIDDEN'
    );
  }
}

