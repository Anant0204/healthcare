import { z } from 'zod';
import { dateOnlySchema } from './common.js';

export const listFinanceQuerySchema = z.object({
  serviceUserId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v === '' ? undefined : v))
    .refine((v) => v === undefined || z.string().uuid().safeParse(v).success, 'Invalid service user ID.'),
});

export const createFinanceEntrySchema = z.object({
  serviceUserId: z
    .union([z.literal(''), z.null(), z.string().uuid('Invalid service user ID.')])
    .optional()
    .transform((v) => (v === '' || v === undefined ? null : v)),
  entryDate: dateOnlySchema('Entry date'),
  description: z.string().trim().min(2, 'Description is required.').max(250),
  type: z.enum(['IN', 'OUT']),
  amount: z.coerce
    .number()
    .finite('Amount must be a valid number.')
    .gt(0, 'Amount must be greater than 0.')
    .max(9999999.99, 'Amount is too large.'),
});
