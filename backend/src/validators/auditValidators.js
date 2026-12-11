import { z } from 'zod';

const AUDIT_REF_REGEX = /^[A-Z0-9-]{3,32}$/;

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

export const auditIdParamSchema = z.object({
  id: z.string().uuid('Invalid audit record ID.'),
});

export const auditFindingParamSchema = z.object({
  id: z.string().uuid('Invalid audit record ID.'),
  findingId: z.string().uuid('Invalid audit finding ID.'),
});

export const listAuditsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z.enum(['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'ARCHIVED']).optional(),
  auditorId: z.string().uuid().optional(),
  serviceUserId: z.string().uuid().optional(),
  search: z.string().trim().max(100).optional().default(''),
});

export const createAuditSchema = z.object({
  auditRef: z
    .string()
    .trim()
    .toUpperCase()
    .regex(AUDIT_REF_REGEX, 'Audit ref must be 3–32 characters (letters, numbers, hyphens).'),
  title: z.string().trim().min(3, 'Title is required.').max(150),
  auditType: z.string().trim().min(2, 'Audit type is required.').max(80),
  scopeSummary: optionalNullableString(2000),
  auditDate: dateOnlySchema('Audit date'),
  status: z.enum(['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'ARCHIVED']).default('PLANNED'),
  auditorId: z.string().uuid('Valid auditor is required.'),
  serviceUserId: z.string().uuid().optional().nullable().transform((v) => v || null),
});

export const updateAuditSchema = z.object({
  title: z.string().trim().min(3).max(150).optional(),
  auditType: z.string().trim().min(2).max(80).optional(),
  scopeSummary: optionalNullableString(2000),
  auditDate: dateOnlySchema('Audit date').optional(),
  status: z.enum(['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'ARCHIVED']).optional(),
  auditorId: z.string().uuid().optional(),
  serviceUserId: z.string().uuid().optional().nullable(),
});

export const createAuditFindingSchema = z.object({
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
  description: z.string().trim().min(5, 'Finding description is required.').max(2000),
  recommendation: optionalNullableString(2000),
});

export const updateAuditFindingSchema = z.object({
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  description: z.string().trim().min(5).max(2000).optional(),
  recommendation: optionalNullableString(2000),
  status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED']).optional(),
});

