import { AppError } from '../utils/AppError.js';
import { rethrowIfConflict } from '../utils/staffLinking.js';
import { attachmentDeleteOp, destroyStoredFiles, findAttachmentsForEntities } from './attachmentService.js';

function requireDb(prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }
}

function validateTrainingStatusDates({ status, scheduledDate, completedDate, expiryDate }) {
  if (completedDate && expiryDate && expiryDate < completedDate) {
    throw new AppError('Expiry date must be on or after completed date.', 400, 'INVALID_TRAINING_DATES');
  }

  if (status === 'SCHEDULED') {
    if (!scheduledDate || completedDate) {
      throw new AppError(
        'SCHEDULED training records require a scheduled date and must not have a completed date.',
        400,
        'INVALID_TRAINING_DATES'
      );
    }
  } else if (status === 'COMPLETED') {
    if (!completedDate) {
      throw new AppError('COMPLETED training records require a completed date.', 400, 'INVALID_TRAINING_DATES');
    }
    if (expiryDate && expiryDate < completedDate) {
      throw new AppError('Expiry date must be on or after completed date.', 400, 'INVALID_TRAINING_DATES');
    }
  } else if (status === 'EXPIRED') {
    if (!completedDate || !expiryDate) {
      throw new AppError(
        'EXPIRED training records require both completed date and expiry date.',
        400,
        'INVALID_TRAINING_DATES'
      );
    }
  } else if (status === 'CANCELLED') {
    if (completedDate) {
      throw new AppError('CANCELLED training records must not have a completed date.', 400, 'INVALID_TRAINING_DATES');
    }
  }
}

export async function listTrainingCourses(query, prisma) {
  requireDb(prisma);
  const where = {};
  if (query.isActive !== undefined) where.isActive = query.isActive === 'true';
  if (query.isMandatory !== undefined) where.isMandatory = query.isMandatory === 'true';
  if (query.search) {
    where.OR = [
      { code: { contains: query.search, mode: 'insensitive' } },
      { title: { contains: query.search, mode: 'insensitive' } },
      { category: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  return prisma.trainingCourse.findMany({
    where,
    orderBy: [{ isMandatory: 'desc' }, { title: 'asc' }],
  });
}

export async function createTrainingCourse(data, actorId, prisma) {
  requireDb(prisma);
  try {
    return await prisma.trainingCourse.create({
      data: {
        code: data.code,
        title: data.title,
        category: data.category ?? null,
        isMandatory: data.isMandatory ?? false,
        validityMonths: data.validityMonths ?? null,
        isActive: data.isActive ?? true,
        createdById: actorId,
      },
    });
  } catch (err) {
    rethrowIfConflict(err, 'A training course with this code already exists.', 'DUPLICATE_COURSE_CODE');
  }
}

export async function updateTrainingCourse(id, data, prisma) {
  requireDb(prisma);
  const existing = await prisma.trainingCourse.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    throw new AppError('Training course not found.', 404, 'COURSE_NOT_FOUND');
  }

  return prisma.trainingCourse.update({
    where: { id },
    data: {
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.category !== undefined ? { category: data.category } : {}),
      ...(data.isMandatory !== undefined ? { isMandatory: data.isMandatory } : {}),
      ...(data.validityMonths !== undefined ? { validityMonths: data.validityMonths } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
    },
  });
}

export async function listTrainingRecords(query, prisma) {
  requireDb(prisma);
  const { page = 1, limit = 10, staffId, courseId, status, expiringWithinDays } = query;
  const where = {};

  if (staffId) where.staffId = staffId;
  if (courseId) where.courseId = courseId;
  if (status) where.status = status;
  if (expiringWithinDays) {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const cutoff = new Date(today);
    cutoff.setUTCDate(cutoff.getUTCDate() + Number(expiringWithinDays));
    where.expiryDate = { gte: today, lte: cutoff };
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    prisma.trainingRecord.findMany({
      where,
      include: {
        staff: { select: { id: true, employeeCode: true, firstName: true, lastName: true } },
        course: { select: { id: true, code: true, title: true, isMandatory: true } },
        recordedBy: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: [{ expiryDate: 'asc' }, { scheduledDate: 'asc' }, { createdAt: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.trainingRecord.count({ where }),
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

export async function createTrainingRecord(data, actorId, prisma) {
  requireDb(prisma);
  validateTrainingStatusDates(data);

  const [staff, course] = await Promise.all([
    prisma.staffProfile.findUnique({ where: { id: data.staffId }, select: { id: true } }),
    prisma.trainingCourse.findUnique({ where: { id: data.courseId }, select: { id: true, isActive: true } }),
  ]);
  if (!staff) {
    throw new AppError('Staff profile not found.', 404, 'STAFF_NOT_FOUND');
  }
  if (!course || !course.isActive) {
    throw new AppError('Training course not found or inactive.', 400, 'INVALID_COURSE');
  }

  return prisma.trainingRecord.create({
    data: {
      staffId: data.staffId,
      courseId: data.courseId,
      status: data.status,
      scheduledDate: data.scheduledDate ?? null,
      completedDate: data.completedDate ?? null,
      expiryDate: data.expiryDate ?? null,
      provider: data.provider ?? null,
      certificateRef: data.certificateRef ?? null,
      notes: data.notes ?? null,
      recordedById: actorId,
    },
    include: {
      staff: { select: { id: true, employeeCode: true, firstName: true, lastName: true } },
      course: { select: { id: true, code: true, title: true } },
    },
  });
}

export async function updateTrainingRecord(id, data, actorId, prisma) {
  requireDb(prisma);
  const existing = await prisma.trainingRecord.findUnique({
    where: { id },
    select: { id: true, status: true, scheduledDate: true, completedDate: true, expiryDate: true },
  });
  if (!existing) {
    throw new AppError('Training record not found.', 404, 'TRAINING_RECORD_NOT_FOUND');
  }

  const merged = {
    status: data.status ?? existing.status,
    scheduledDate: data.scheduledDate !== undefined ? data.scheduledDate : existing.scheduledDate,
    completedDate: data.completedDate !== undefined ? data.completedDate : existing.completedDate,
    expiryDate: data.expiryDate !== undefined ? data.expiryDate : existing.expiryDate,
  };
  validateTrainingStatusDates(merged);

  return prisma.trainingRecord.update({
    where: { id },
    data: {
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.scheduledDate !== undefined ? { scheduledDate: data.scheduledDate } : {}),
      ...(data.completedDate !== undefined ? { completedDate: data.completedDate } : {}),
      ...(data.expiryDate !== undefined ? { expiryDate: data.expiryDate } : {}),
      ...(data.provider !== undefined ? { provider: data.provider } : {}),
      ...(data.certificateRef !== undefined ? { certificateRef: data.certificateRef } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
      updatedById: actorId,
    },
    include: {
      staff: { select: { id: true, employeeCode: true, firstName: true, lastName: true } },
      course: { select: { id: true, code: true, title: true } },
    },
  });
}

export async function deleteTrainingCourse(id, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const existing = await prisma.trainingCourse.findUnique({
    where: { id },
    select: { id: true, _count: { select: { records: true } } },
  });
  if (!existing) {
    throw new AppError('Training course not found.', 404, 'RECORD_NOT_FOUND');
  }
  if (existing._count.records > 0) {
    throw new AppError(
      'Cannot delete a training course that has staff training records. Deactivate the course instead.',
      409,
      'COURSE_HAS_RECORDS'
    );
  }

  const files = await findAttachmentsForEntities([{ entityType: 'TRAINING_COURSE', entityId: id }], prisma);
  await prisma.$transaction([attachmentDeleteOp(files, prisma), prisma.trainingCourse.delete({ where: { id } })]);
  await destroyStoredFiles(files);
  return { deletedId: id };
}

export async function deleteTrainingRecord(id, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const existing = await prisma.trainingRecord.findUnique({
    where: { id },
    select: { id: true, status: true },
  });
  if (!existing) {
    throw new AppError('Training record not found.', 404, 'RECORD_NOT_FOUND');
  }
  if (!['SCHEDULED', 'CANCELLED'].includes(existing.status)) {
    throw new AppError(
      'Completed or expired training records are preserved for compliance history and cannot be deleted.',
      409,
      'CANNOT_DELETE_COMPLETED_TRAINING'
    );
  }

  const files = await findAttachmentsForEntities([{ entityType: 'TRAINING_RECORD', entityId: id }], prisma);
  await prisma.$transaction([attachmentDeleteOp(files, prisma), prisma.trainingRecord.delete({ where: { id } })]);
  await destroyStoredFiles(files);
  return { deletedId: id };
}

