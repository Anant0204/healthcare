import bcrypt from 'bcryptjs';
import { AppError } from '../utils/AppError.js';
import { rethrowIfConflict } from '../utils/staffLinking.js';
import { sanitizeUser } from './authService.js';

const USER_PUBLIC_SELECT = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  role: {
    select: {
      id: true,
      name: true,
      description: true,
    },
  },
};

export async function listUsers(prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const users = await prisma.user.findMany({
    select: USER_PUBLIC_SELECT,
    orderBy: { createdAt: 'desc' },
  });

  return users.map(sanitizeUser);
}

export async function createUser(data, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const role = await prisma.role.findUnique({
    where: { id: data.roleId },
    select: { id: true, name: true },
  });

  if (!role) {
    throw new AppError('Selected role does not exist.', 400, 'INVALID_ROLE');
  }

  const passwordHash = await bcrypt.hash(data.password, 12);

  try {
    const created = await prisma.user.create({
      data: {
        email: data.email.trim().toLowerCase(),
        passwordHash,
        firstName: data.firstName,
        lastName: data.lastName,
        roleId: data.roleId,
        isActive: data.isActive ?? true,
      },
      select: USER_PUBLIC_SELECT,
    });

    return sanitizeUser(created);
  } catch (err) {
    rethrowIfConflict(err, 'An account or staff profile with this email already exists.', 'EMAIL_IN_USE');
  }
}

export async function updateUser(id, data, actorId, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  if (id === actorId && data.isActive === false) {
    throw new AppError('You cannot deactivate your own account.', 400, 'SELF_DEACTIVATION_FORBIDDEN');
  }

  if (id === actorId && data.roleId) {
    throw new AppError('You cannot change your own role.', 400, 'SELF_ROLE_CHANGE_FORBIDDEN');
  }

  if (data.roleId) {
    const role = await prisma.role.findUnique({
      where: { id: data.roleId },
      select: { id: true },
    });
    if (!role) {
      throw new AppError('Selected role does not exist.', 400, 'INVALID_ROLE');
    }
  }

  const shouldRevokeTokens = data.isActive === false || data.roleId !== undefined;

  const updated = await prisma.$transaction(async (tx) => {
    const existingUser = await tx.user.findUnique({
      where: { id },
      select: { id: true, isActive: true, roleId: true, role: { select: { name: true } } },
    });
    if (!existingUser) {
      throw new AppError('User account not found.', 404, 'RECORD_NOT_FOUND');
    }

    const isDeactivatingAdmin =
      existingUser.role?.name === 'ADMIN' && existingUser.isActive && data.isActive === false;
    const isDemotingActiveAdmin =
      existingUser.role?.name === 'ADMIN' &&
      existingUser.isActive &&
      data.roleId !== undefined &&
      data.roleId !== existingUser.roleId;

    if (isDeactivatingAdmin || isDemotingActiveAdmin) {
      const activeAdminCount = await tx.user.count({
        where: { isActive: true, role: { name: 'ADMIN' } },
      });
      if (activeAdminCount <= 1) {
        throw new AppError(
          'Cannot deactivate or change the role of the last active ADMIN user.',
          400,
          'LAST_ADMIN_PROTECTED'
        );
      }
    }

    const user = await tx.user.update({
      where: { id },
      data: {
        ...(data.firstName !== undefined ? { firstName: data.firstName } : {}),
        ...(data.lastName !== undefined ? { lastName: data.lastName } : {}),
        ...(data.roleId !== undefined ? { roleId: data.roleId } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      },
      select: USER_PUBLIC_SELECT,
    });

    if (shouldRevokeTokens) {
      await tx.refreshToken.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    return user;
  });

  return sanitizeUser(updated);
}
