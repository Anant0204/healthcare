import { z } from 'zod';

export const createRoleSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Role name must be at least 2 characters.')
    .max(50)
    .regex(/^[A-Z0-9_]+$/, 'Role name must use uppercase letters, numbers, or underscores.'),
  description: z.string().trim().max(255).optional(),
  permissionKeys: z.array(z.string().min(1)).default([]),
});

export const updateRolePermissionsSchema = z.object({
  description: z.string().trim().max(255).optional(),
  permissionKeys: z.array(z.string().min(1)),
});

export const roleIdParamSchema = z.object({
  id: z.string().uuid('Invalid role ID.'),
});

