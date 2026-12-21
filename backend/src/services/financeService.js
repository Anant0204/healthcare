import { AppError } from '../utils/AppError.js';

function requireDb(prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }
}

export async function listFinanceEntries({ serviceUserId }, prisma) {
  requireDb(prisma);

  const rows = await prisma.financeEntry.findMany({
    where: {
      serviceUserId: serviceUserId || null,
    },
    include: {
      createdBy: { select: { id: true, firstName: true, lastName: true } },
    },
    orderBy: [{ entryDate: 'asc' }, { createdAt: 'asc' }],
  });

  let running = 0;
  const entries = rows.map((row) => {
    const num = Number(row.amount);
    running = Math.round((running + (row.type === 'IN' ? num : -num)) * 100) / 100;
    return {
      ...row,
      amount: num,
      runningBalance: running,
    };
  });

  return {
    serviceUserId: serviceUserId || null,
    currentBalance: running,
    entries,
  };
}

export async function createFinanceEntry(data, actorId, prisma) {
  requireDb(prisma);

  if (data.serviceUserId) {
    const su = await prisma.serviceUser.findUnique({
      where: { id: data.serviceUserId },
      select: { id: true },
    });
    if (!su) {
      throw new AppError('Referenced service user not found.', 404, 'SERVICE_USER_NOT_FOUND');
    }
  }

  const created = await prisma.financeEntry.create({
    data: {
      serviceUserId: data.serviceUserId ?? null,
      entryDate: data.entryDate,
      description: data.description,
      type: data.type,
      amount: Number(data.amount).toFixed(2),
      createdById: actorId,
    },
    include: {
      createdBy: { select: { id: true, firstName: true, lastName: true } },
    },
  });

  return {
    ...created,
    amount: Number(created.amount),
  };
}
