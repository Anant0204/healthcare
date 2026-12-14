import { AppError } from '../utils/AppError.js';

export async function listRoles(prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const roles = await prisma.role.findMany({
    include: {
      permissions: {
        include: {
          permission: {
            select: { id: true, key: true, module: true, description: true },
          },
        },
      },
      _count: {
        select: { users: true },
      },
    },
    orderBy: { name: 'asc' },
  });

  return roles.map((role) => ({
    id: role.id,
    name: role.name,
    description: role.description,
    isSystem: role.isSystem,
    userCount: role._count.users,
    permissions: role.permissions.map((rp) => rp.permission),
  }));
}

export async function listPermissions(prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  return prisma.permission.findMany({
    orderBy: [{ module: 'asc' }, { key: 'asc' }],
  });
}

export async function createRole(data, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const uniqueKeys = [...new Set(data.permissionKeys)];
  const permissions = uniqueKeys.length
    ? await prisma.permission.findMany({
        where: { key: { in: uniqueKeys } },
        select: { id: true, key: true },
      })
    : [];

  if (permissions.length !== uniqueKeys.length) {
    throw new AppError('One or more permission keys are invalid.', 400, 'INVALID_PERMISSION');
  }

  const created = await prisma.role.create({
    data: {
      name: data.name,
      description: data.description,
      isSystem: false,
      permissions: {
        create: permissions.map((p) => ({ permissionId: p.id })),
      },
    },
    include: {
      permissions: {
        include: {
          permission: {
            select: { id: true, key: true, module: true, description: true },
          },
        },
      },
      _count: { select: { users: true } },
    },
  });

  return {
    id: created.id,
    name: created.name,
    description: created.description,
    isSystem: created.isSystem,
    userCount: created._count.users,
    permissions: created.permissions.map((rp) => rp.permission),
  };
}

export async function updateRolePermissions(roleId, data, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const existingRole = await prisma.role.findUnique({
    where: { id: roleId },
    select: { id: true, name: true, isSystem: true },
  });

  if (!existingRole) {
    throw new AppError('Role not found.', 404, 'RECORD_NOT_FOUND');
  }

  const uniqueKeys = [...new Set(data.permissionKeys)];
  if (existingRole.isSystem) {
    const missingCritical = ['roles:manage', 'users:manage'].filter((k) => !uniqueKeys.includes(k));
    if (missingCritical.length > 0) {
      throw new AppError(
        `System role ${existingRole.name} must retain critical permissions: ${missingCritical.join(', ')}.`,
        400,
        'SYSTEM_ROLE_PERMISSION_LOCKED'
      );
    }
  }
  const permissions = uniqueKeys.length
    ? await prisma.permission.findMany({
        where: { key: { in: uniqueKeys } },
        select: { id: true, key: true },
      })
    : [];

  if (permissions.length !== uniqueKeys.length) {
    throw new AppError('One or more permission keys are invalid.', 400, 'INVALID_PERMISSION');
  }

  await prisma.$transaction([
    ...(data.description !== undefined
      ? [
          prisma.role.update({
            where: { id: roleId },
            data: { description: data.description },
          }),
        ]
      : []),
    prisma.rolePermission.deleteMany({ where: { roleId } }),
    ...(permissions.length
      ? [
          prisma.rolePermission.createMany({
            data: permissions.map((p) => ({ roleId, permissionId: p.id })),
          }),
        ]
      : []),
  ]);

  const updated = await prisma.role.findUnique({
    where: { id: roleId },
    include: {
      permissions: {
        include: {
          permission: {
            select: { id: true, key: true, module: true, description: true },
          },
        },
      },
      _count: { select: { users: true } },
    },
  });

  return {
    id: updated.id,
    name: updated.name,
    description: updated.description,
    isSystem: updated.isSystem,
    userCount: updated._count.users,
    permissions: updated.permissions.map((rp) => rp.permission),
  };
}

