import { z } from 'zod';
import { hasAnyMutableField, passwordSchema } from './common.js';

export const createUserSchema = z.object({
  email: z.string().trim().email('Valid email address is required.').toLowerCase(),
  password: passwordSchema,
  firstName: z.string().trim().min(1, 'First name is required.').max(80),
  lastName: z.string().trim().min(1, 'Last name is required.').max(80),
  roleId: z.string().uuid('Valid role ID is required.'),
  isActive: z.boolean().optional().default(true),
});

export const updateUserSchema = z
  .object({
    firstName: z.string().trim().min(1).max(80).optional(),
    lastName: z.string().trim().min(1).max(80).optional(),
    roleId: z.string().uuid('Valid role ID is required.').optional(),
    isActive: z.boolean().optional(),
  })
  .refine((d) => hasAnyMutableField(d), {
    message: 'At least one field must be provided for update.',
  });

export const resetPasswordSchema = z.object({
  password: passwordSchema,
});

export const userIdParamSchema = z.object({
  id: z.string().uuid('Invalid user ID.'),
});

