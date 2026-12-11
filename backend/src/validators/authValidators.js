import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').toLowerCase(),
  password: z.string().min(1, 'Password is required.'),
});

export const demoLoginSchema = z.object({
  role: z.enum(['ADMIN', 'CARE_MANAGER', 'NURSE', 'CARE_WORKER'], {
    errorMap: () => ({ message: 'Invalid demo role requested.' }),
  }),
});

