import { z } from 'zod';

const ACTION_REF_REGEX = /^[A-Z0-9-]{3,32}$/;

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

export const actionPlanIdParamSchema = z.object({
  id: z.string().uuid('Invalid action plan ID.'),
});

export const listActionPlansQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  sourceModule: z.enum(['AUDIT', 'COMPLIANCE', 'RISK', 'GENERAL']).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
  status: z.enum(['OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).optional(),
  ownerId: z.string().uuid().optional(),
  serviceUserId: z.string().uuid().optional(),
  search: z.string().trim().max(100).optional().default(''),
});

export const createActionPlanSchema = z.object({
  actionRef: z
    .string()
    .trim()
    .toUpperCase()
    .regex(ACTION_REF_REGEX, 'Action ref must be 3–32 characters (letters, numbers, hyphens).'),
  title: z.string().trim().min(3, 'Title is required.').max(150),
  description: z.string().trim().min(5, 'Description is required.').max(2000),
  sourceModule: z.enum(['AUDIT', 'COMPLIANCE', 'RISK', 'GENERAL']).default('GENERAL'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).default('MEDIUM'),
  status: z.enum(['OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).default('OPEN'),
  dueDate: dateOnlySchema('Due date'),
  ownerId: z.string().uuid('Valid action owner is required.'),
  auditFindingId: z.string().uuid().optional().nullable().transform((v) => v || null),
  complianceRecordId: z.string().uuid().optional().nullable().transform((v) => v || null),
  riskControlActionId: z.string().uuid().optional().nullable().transform((v) => v || null),
  serviceUserId: z.string().uuid().optional().nullable().transform((v) => v || null),
});

export const updateActionPlanSchema = z.object({
  title: z.string().trim().min(3).max(150).optional(),
  description: z.string().trim().min(5).max(2000).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
  status: z.enum(['OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).optional(),
  dueDate: dateOnlySchema('Due date').optional(),
  ownerId: z.string().uuid().optional(),
});

