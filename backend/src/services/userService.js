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

export async function assertAnotherActiveAdmin(tx, message) {
  const activeAdminCount = await tx.user.count({
    where: { isActive: true, role: { name: 'ADMIN' } },
  });
  if (activeAdminCount <= 1) {
    throw new AppError(message, 400, 'LAST_ADMIN_PROTECTED');
  }
}

function revokeSessions(tx, userId) {
  return tx.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

/**
 * Deactivates the login of an employee whose staff profile is TERMINATED and ends their sessions.
 * Must run inside the transaction that saves the staff profile.
 */
export async function deactivateTerminatedLogin(tx, userId, actor) {
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { isActive: true, role: { select: { name: true } } },
  });
  if (!user?.isActive) return;

  if (userId === actor.id) {
    throw new AppError(
      'You cannot terminate your own staff profile because it would deactivate your login.',
      400,
      'SELF_DEACTIVATION_FORBIDDEN'
    );
  }
  if (user.role.name === 'ADMIN') {
    // Staff managers can edit staff profiles but must not be able to lock out administrators.
    if (!actor.permissions.includes('users:manage')) {
      throw new AppError(
        'Only an administrator can terminate an employee whose login has the ADMIN role.',
        403,
        'FORBIDDEN'
      );
    }
    await assertAnotherActiveAdmin(
      tx,
      'Cannot terminate this employee because their login is the last active ADMIN user.'
    );
  }

  await tx.user.update({ where: { id: userId }, data: { isActive: false } });
  await revokeSessions(tx, userId);
}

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
      await assertAnotherActiveAdmin(
        tx,
        'Cannot deactivate or change the role of the last active ADMIN user.'
      );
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
      await revokeSessions(tx, id);
    }

    return user;
  });

  return sanitizeUser(updated);
}

/** Sets a new password for another user and signs them out of every session. */
export async function resetUserPassword(id, password, actorId, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }
  if (id === actorId) {
    throw new AppError(
      'Use Change Password to update your own password.',
      400,
      'SELF_PASSWORD_RESET_FORBIDDEN'
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.user.updateMany({ where: { id }, data: { passwordHash } });
    if (count === 0) {
      throw new AppError('User account not found.', 404, 'RECORD_NOT_FOUND');
    }
    await revokeSessions(tx, id);
  });
}
