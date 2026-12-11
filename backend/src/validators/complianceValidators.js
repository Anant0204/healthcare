import { z } from 'zod';

const COMPLIANCE_REF_REGEX = /^[A-Z0-9-]{3,32}$/;

const dateOnlySchema = (label) =>
  z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, `${label} must be in YYYY-MM-DD format.`)
    .refine((val) => {
      const parsed = new Date(`${val}T00:00:00.000Z`);
      return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === val;
    }, `${label} must be a valid calendar date.`)
    .transform((val) => new Date(`${val}T00:00:00.000Z`));

const optionalNullableString = (maxLen) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .optional()
    .nullable()
    .transform((v) => (v === '' || v === undefined ? null : v));

export const complianceIdParamSchema = z.object({
  id: z.string().uuid('Invalid compliance record ID.'),
});

export const listComplianceQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  scope: z.enum(['ORGANIZATION', 'STAFF', 'SERVICE_USER']).optional(),
  status: z.enum(['COMPLIANT', 'DUE_SOON', 'OVERDUE', 'NON_COMPLIANT', 'ARCHIVED']).optional(),
  staffId: z.string().uuid().optional(),
  serviceUserId: z.string().uuid().optional(),
  search: z.string().trim().max(100).optional().default(''),
});

export const createComplianceSchema = z.object({
  complianceRef: z
    .string()
    .trim()
    .toUpperCase()
    .regex(COMPLIANCE_REF_REGEX, 'Compliance ref must be 3–32 characters (letters, numbers, hyphens).'),
  scope: z.enum(['ORGANIZATION', 'STAFF', 'SERVICE_USER']),
  category: z.string().trim().min(2, 'Category is required.').max(80),
  title: z.string().trim().min(3, 'Title is required.').max(150),
  description: optionalNullableString(2000),
  status: z.enum(['COMPLIANT', 'DUE_SOON', 'OVERDUE', 'NON_COMPLIANT', 'ARCHIVED']).default('COMPLIANT'),
  dueDate: dateOnlySchema('Due date'),
  ownerUserId: z.string().uuid('Valid owner is required.'),
  staffId: z.string().uuid().optional().nullable().transform((v) => v || null),
  serviceUserId: z.string().uuid().optional().nullable().transform((v) => v || null),
});

export const updateComplianceSchema = z.object({
  scope: z.enum(['ORGANIZATION', 'STAFF', 'SERVICE_USER']).optional(),
  category: z.string().trim().min(2).max(80).optional(),
  title: z.string().trim().min(3).max(150).optional(),
  description: optionalNullableString(2000),
  status: z.enum(['COMPLIANT', 'DUE_SOON', 'OVERDUE', 'NON_COMPLIANT', 'ARCHIVED']).optional(),
  dueDate: dateOnlySchema('Due date').optional(),
  ownerUserId: z.string().uuid().optional(),
  staffId: z.string().uuid().optional().nullable(),
  serviceUserId: z.string().uuid().optional().nullable(),
  markChecked: z.boolean().optional(),
});

