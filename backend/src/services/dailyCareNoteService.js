import { AppError } from '../utils/AppError.js';
import {
  assertAssignedServiceUserAccess,
  getAssignedServiceUserFilter,
  isWorkerRestricted,
} from '../utils/assignmentAccess.js';

const USER_NAME_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
};

const NOTE_SELECT = {
  id: true,
  serviceUserId: true,
  serviceUser: {
    select: { id: true, referenceCode: true, firstName: true, lastName: true, status: true },
  },
  carePlanId: true,
  carePlan: {
    select: { id: true, planReference: true, title: true },
  },
  recordedById: true,
  recordedBy: { select: USER_NAME_SELECT },
  activityAt: true,
  shiftType: true,
  category: true,
  noteText: true,
  structuredDetails: true,
  hasConcern: true,
  escalationRequired: true,
  escalationNotes: true,
  handoverHighlight: true,
  isAmended: true,
  createdAt: true,
};

const NOTE_DETAIL_SELECT = {
  ...NOTE_SELECT,
  amendments: {
    select: {
      id: true,
      amendmentNumber: true,
      amendmentText: true,
      reason: true,
      amendedById: true,
      amendedBy: { select: USER_NAME_SELECT },
      createdAt: true,
    },
    orderBy: { amendmentNumber: 'asc' },
  },
};

export async function listDailyCareNotes(
  { page, limit, serviceUserId, category, dateFrom, dateTo, concernsOnly, search },
  actor,
  prisma
) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const assignedIds = await getAssignedServiceUserFilter(actor, prisma);
  if (assignedIds !== null && assignedIds.length === 0) {
    return { items: [], pagination: { page, limit, total: 0, totalPages: 1 } };
  }

  const activityRange = {};
  if (dateFrom) activityRange.gte = new Date(dateFrom);
  if (dateTo) {
    const end = new Date(dateTo);
    end.setUTCHours(23, 59, 59, 999);
    activityRange.lte = end;
  }

  const andConditions = [];
  if (concernsOnly) {
    andConditions.push({ OR: [{ hasConcern: true }, { escalationRequired: true }] });
  }
  if (search) {
    andConditions.push({
      OR: [
        { noteText: { contains: search, mode: 'insensitive' } },
        { category: { contains: search, mode: 'insensitive' } },
      ],
    });
  }

  const where = {
    ...(assignedIds !== null ? { serviceUserId: { in: assignedIds } } : {}),
    ...(serviceUserId ? { serviceUserId } : {}),
    ...(category ? { category: { contains: category, mode: 'insensitive' } } : {}),
    ...(Object.keys(activityRange).length > 0 ? { activityAt: activityRange } : {}),
    ...(andConditions.length > 0 ? { AND: andConditions } : {}),
  };

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    prisma.dailyCareNote.findMany({
      where,
      select: NOTE_SELECT,
      orderBy: [{ activityAt: 'desc' }, { createdAt: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.dailyCareNote.count({ where }),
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

export async function getDailyCareNoteById(id, actor, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const note = await prisma.dailyCareNote.findUnique({
    where: { id },
    select: NOTE_DETAIL_SELECT,
  });

  if (!note) {
    throw new AppError('Daily care note not found.', 404, 'RECORD_NOT_FOUND');
  }

  await assertAssignedServiceUserAccess(note.serviceUserId, actor, prisma);
  return note;
}

export async function createDailyCareNote(data, actor, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  await assertAssignedServiceUserAccess(data.serviceUserId, actor, prisma);

  const serviceUser = await prisma.serviceUser.findUnique({
    where: { id: data.serviceUserId },
    select: { id: true, status: true },
  });

  if (!serviceUser) {
    throw new AppError('Service user not found.', 404, 'RECORD_NOT_FOUND');
  }
  if (serviceUser.status === 'ARCHIVED') {
    throw new AppError(
      'Cannot record daily care notes for an archived service user.',
      400,
      'ARCHIVED_SERVICE_USER'
    );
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

  return prisma.dailyCareNote.create({
    data: {
      ...data,
      recordedById: actor.id,
    },
    select: NOTE_DETAIL_SELECT,
  });
}

export async function addDailyCareNoteAmendment(id, data, actor, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const existing = await prisma.dailyCareNote.findUnique({
    where: { id },
    select: { id: true, serviceUserId: true, recordedById: true },
  });

  if (!existing) {
    throw new AppError('Daily care note not found.', 404, 'RECORD_NOT_FOUND');
  }

  await assertAssignedServiceUserAccess(existing.serviceUserId, actor, prisma);

  if (isWorkerRestricted(actor) && existing.recordedById !== actor.id) {
    throw new AppError(
      'Care workers can only amend their own daily care notes.',
      403,
      'FORBIDDEN'
    );
  }

  return prisma.$transaction(async (tx) => {
    // Parent row-level lock prevents concurrent amendmentNumber collisions
    await tx.$executeRaw`SELECT id FROM "daily_care_notes" WHERE id = ${id} FOR UPDATE`;

    const latest = await tx.dailyCareNoteAmendment.findFirst({
      where: { dailyCareNoteId: id },
      orderBy: { amendmentNumber: 'desc' },
      select: { amendmentNumber: true },
    });

    const nextNumber = (latest?.amendmentNumber || 0) + 1;

    await tx.dailyCareNoteAmendment.create({
      data: {
        dailyCareNoteId: id,
        amendmentNumber: nextNumber,
        amendmentText: data.amendmentText,
        reason: data.reason,
        amendedById: actor.id,
      },
    });

    await tx.dailyCareNote.update({
      where: { id },
      data: { isAmended: true },
    });

    return tx.dailyCareNote.findUnique({
      where: { id },
      select: NOTE_DETAIL_SELECT,
    });
  });
}

