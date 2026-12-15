import { z } from 'zod';
import { passwordSchema } from './common.js';

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').toLowerCase(),
  password: z.string().min(1, 'Password is required.'),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required.'),
    newPassword: passwordSchema,
  })
  .refine((d) => d.newPassword !== d.currentPassword, {
    message: 'New password must be different from the current password.',
    path: ['newPassword'],
  });

export const demoLoginSchema = z.object({
  role: z.enum(['ADMIN', 'CARE_MANAGER', 'NURSE', 'CARE_WORKER'], {
    errorMap: () => ({ message: 'Invalid demo role requested.' }),
  }),
});

