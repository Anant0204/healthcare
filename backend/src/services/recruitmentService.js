import { AppError } from '../utils/AppError.js';
import { migrateUserPolicyAcknowledgementsToStaff, rethrowIfConflict, syncLinkedUserEmail } from '../utils/staffLinking.js';

function requireDb(prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }
}

export async function listVacancies(query, prisma) {
  requireDb(prisma);
  const { page = 1, limit = 10, status, search = '' } = query;
  const where = {};

  if (status) where.status = status;
  if (search) {
    where.OR = [
      { vacancyCode: { contains: search, mode: 'insensitive' } },
      { title: { contains: search, mode: 'insensitive' } },
      { department: { contains: search, mode: 'insensitive' } },
    ];
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    prisma.recruitmentVacancy.findMany({
      where,
      include: {
        hiringManager: { select: { id: true, firstName: true, lastName: true } },
        _count: { select: { applicants: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.recruitmentVacancy.count({ where }),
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

export async function getVacancyById(id, prisma) {
  requireDb(prisma);
  const vacancy = await prisma.recruitmentVacancy.findUnique({
    where: { id },
    include: {
      hiringManager: { select: { id: true, firstName: true, lastName: true } },
      createdBy: { select: { id: true, firstName: true, lastName: true } },
      applicants: {
        include: {
          hiredStaff: { select: { id: true, employeeCode: true, firstName: true, lastName: true } },
        },
        orderBy: { appliedAt: 'desc' },
      },
    },
  });

  if (!vacancy) {
    throw new AppError('Vacancy not found.', 404, 'VACANCY_NOT_FOUND');
  }
  return vacancy;
}

export async function createVacancy(data, actorId, prisma) {
  requireDb(prisma);
  const manager = await prisma.user.findUnique({
    where: { id: data.hiringManagerId },
    select: { id: true, isActive: true },
  });
  if (!manager || !manager.isActive) {
    throw new AppError('Selected hiring manager is invalid or inactive.', 400, 'INVALID_HIRING_MANAGER');
  }

  try {
    return await prisma.recruitmentVacancy.create({
      data: {
        vacancyCode: data.vacancyCode,
        title: data.title,
        department: data.department ?? null,
        description: data.description,
        payType: data.payType ?? null,
        payMin: data.payMin ?? null,
        payMax: data.payMax ?? null,
        requirements: data.requirements ?? null,
        status: data.status ?? 'DRAFT',
        closingDate: data.closingDate ?? null,
        hiringManagerId: data.hiringManagerId,
        createdById: actorId,
      },
      include: {
        hiringManager: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  } catch (err) {
    rethrowIfConflict(err, 'A vacancy with this code already exists.', 'DUPLICATE_VACANCY_CODE');
  }
}

export async function updateVacancy(id, data, actorId, prisma) {
  requireDb(prisma);
  const existing = await prisma.recruitmentVacancy.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    throw new AppError('Vacancy not found.', 404, 'VACANCY_NOT_FOUND');
  }

  if (data.hiringManagerId) {
    const manager = await prisma.user.findUnique({
      where: { id: data.hiringManagerId },
      select: { id: true, isActive: true },
    });
    if (!manager || !manager.isActive) {
      throw new AppError('Selected hiring manager is invalid or inactive.', 400, 'INVALID_HIRING_MANAGER');
    }
  }

  return prisma.recruitmentVacancy.update({
    where: { id },
    data: {
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.department !== undefined ? { department: data.department } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.payType !== undefined ? { payType: data.payType } : {}),
      ...(data.payMin !== undefined ? { payMin: data.payMin } : {}),
      ...(data.payMax !== undefined ? { payMax: data.payMax } : {}),
      ...(data.requirements !== undefined ? { requirements: data.requirements } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.closingDate !== undefined ? { closingDate: data.closingDate } : {}),
      ...(data.hiringManagerId !== undefined ? { hiringManagerId: data.hiringManagerId } : {}),
      updatedById: actorId,
    },
    include: {
      hiringManager: { select: { id: true, firstName: true, lastName: true } },
    },
  });
}

export async function registerApplicant(vacancyId, data, actorId, prisma) {
  requireDb(prisma);
  const vacancy = await prisma.recruitmentVacancy.findUnique({
    where: { id: vacancyId },
    select: { id: true, status: true },
  });
  if (!vacancy) {
    throw new AppError('Vacancy not found.', 404, 'VACANCY_NOT_FOUND');
  }
  if (vacancy.status === 'CLOSED') {
    throw new AppError('Cannot add applicants to a closed vacancy.', 400, 'VACANCY_CLOSED');
  }

  try {
    return await prisma.recruitmentApplicant.create({
      data: {
        vacancyId,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email.trim().toLowerCase(),
        phone: data.phone ?? null,
        stage: 'APPLIED',
        notes: data.notes ?? null,
        createdById: actorId,
      },
    });
  } catch (err) {
    rethrowIfConflict(err, 'An applicant with this email has already applied to this vacancy.', 'DUPLICATE_APPLICANT');
  }
}

export async function updateApplicantStage(applicantId, data, actorId, prisma) {
  requireDb(prisma);
  const applicant = await prisma.recruitmentApplicant.findUnique({
    where: { id: applicantId },
    select: { id: true, stage: true },
  });
  if (!applicant) {
    throw new AppError('Applicant not found.', 404, 'APPLICANT_NOT_FOUND');
  }
  if (applicant.stage === 'HIRED') {
    throw new AppError('Hired applicants cannot be moved out of the HIRED stage.', 409, 'APPLICANT_ALREADY_HIRED');
  }

  return prisma.recruitmentApplicant.update({
    where: { id: applicantId },
    data: {
      stage: data.stage,
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
      updatedById: actorId,
    },
  });
}

export async function hireApplicant(applicantId, data, actorId, prisma) {
  requireDb(prisma);

  try {
    return await prisma.$transaction(async (tx) => {
      const applicant = await tx.recruitmentApplicant.findUnique({
        where: { id: applicantId },
        include: { vacancy: { select: { id: true, title: true, department: true } } },
      });
      if (!applicant) {
        throw new AppError('Applicant not found.', 404, 'APPLICANT_NOT_FOUND');
      }
      if (applicant.stage === 'HIRED' || applicant.hiredStaffId) {
        throw new AppError('This applicant has already been hired.', 409, 'APPLICANT_ALREADY_HIRED');
      }
      if (applicant.stage === 'REJECTED' || applicant.stage === 'WITHDRAWN') {
        throw new AppError('Rejected or withdrawn applicants cannot be hired.', 400, 'APPLICANT_NOT_ELIGIBLE');
      }

      const staffEmail = (data.email ?? applicant.email).trim().toLowerCase();

      if (data.userId) {
        const user = await tx.user.findUnique({
          where: { id: data.userId },
          select: { id: true, email: true, staffProfile: { select: { id: true } } },
        });
        if (!user) {
          throw new AppError('Linked user account not found.', 400, 'USER_NOT_FOUND');
        }
        if (user.staffProfile) {
          throw new AppError('This user account is already linked to another staff profile.', 409, 'USER_ALREADY_LINKED');
        }
        await syncLinkedUserEmail(tx, user, staffEmail, data.confirmUserEmailSync);
      }

      const staff = await tx.staffProfile.create({
        data: {
          employeeCode: data.employeeCode,
          userId: data.userId ?? null,
          firstName: applicant.firstName,
          lastName: applicant.lastName,
          email: staffEmail,
          phone: applicant.phone ?? null,
          jobTitle: data.jobTitle ?? applicant.vacancy.title,
          department: data.department ?? applicant.vacancy.department ?? null,
          employmentType: data.employmentType ?? null,
          employmentStatus: 'ACTIVE',
          startDate: data.startDate,
          createdById: actorId,
        },
      });

      const updatedApplicant = await tx.recruitmentApplicant.update({
        where: { id: applicantId },
        data: {
          stage: 'HIRED',
          hiredStaffId: staff.id,
          ...(data.notes !== undefined ? { notes: data.notes } : {}),
          updatedById: actorId,
        },
        include: {
          hiredStaff: { select: { id: true, employeeCode: true, email: true } },
        },
      });

      if (data.userId) {
        await migrateUserPolicyAcknowledgementsToStaff(tx, data.userId, staff.id);
      }

      return { applicant: updatedApplicant, staff };
    });
  } catch (err) {
    rethrowIfConflict(err, 'Employee code or email conflicts with an existing record.', 'HIRE_CONFLICT');
  }
}

export async function deleteVacancy(id, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const existing = await prisma.recruitmentVacancy.findUnique({
    where: { id },
    select: { id: true, _count: { select: { applicants: true } } },
  });
  if (!existing) {
    throw new AppError('Vacancy not found.', 404, 'RECORD_NOT_FOUND');
  }
  if (existing._count.applicants > 0) {
    throw new AppError(
      'Cannot delete a vacancy that has applicants. Remove applicants first or close the vacancy instead.',
      409,
      'VACANCY_HAS_APPLICANTS'
    );
  }

  await prisma.recruitmentVacancy.delete({ where: { id } });
  return { deletedId: id };
}

export async function deleteApplicant(applicantId, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const existing = await prisma.recruitmentApplicant.findUnique({
    where: { id: applicantId },
    select: { id: true, stage: true },
  });
  if (!existing) {
    throw new AppError('Applicant not found.', 404, 'RECORD_NOT_FOUND');
  }
  if (existing.stage === 'HIRED') {
    throw new AppError(
      'Hired applicants are linked to a staff profile and cannot be deleted.',
      409,
      'CANNOT_DELETE_HIRED_APPLICANT'
    );
  }

  await prisma.recruitmentApplicant.delete({ where: { id: applicantId } });
  return { deletedId: applicantId };
}

