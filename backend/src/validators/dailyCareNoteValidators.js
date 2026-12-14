import { z } from 'zod';

const dateTimeSchema = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid date/time.')
  .transform((val) => new Date(val));

export const listDailyCareNotesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  serviceUserId: z.string().uuid().optional(),
  category: z.string().trim().max(80).optional(),
  dateFrom: z
    .string()
    .trim()
    .refine((v) => v === '' || !Number.isNaN(Date.parse(v)), 'Invalid dateFrom.')
    .optional(),
  dateTo: z
    .string()
    .trim()
    .refine((v) => v === '' || !Number.isNaN(Date.parse(v)), 'Invalid dateTo.')
    .optional(),
  concernsOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  search: z.string().trim().max(100).optional().default(''),
});

export const dailyCareNoteIdParamSchema = z.object({
  id: z.string().uuid('Invalid daily care note ID.'),
});

export const createDailyCareNoteSchema = z.object({
  serviceUserId: z.string().uuid('Valid service user is required.'),
  carePlanId: z
    .union([z.literal(''), z.null(), z.string().uuid()])
    .optional()
    .transform((v) => (v === '' || v === undefined ? null : v)),
  activityAt: dateTimeSchema,
  shiftType: z
    .union([z.literal(''), z.null(), z.enum(['MORNING', 'AFTERNOON', 'EVENING', 'NIGHT'])])
    .optional()
    .transform((v) => (v === '' || v === undefined ? null : v)),
  category: z.string().trim().min(2, 'Category is required.').max(80),
  noteText: z.string().trim().min(5, 'Care note text is required.').max(4000),
  structuredDetails: z.record(z.any()).optional().nullable(),
  hasConcern: z.boolean().optional().default(false),
  escalationRequired: z.boolean().optional().default(false),
  escalationNotes: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .nullable()
    .transform((v) => (v === '' || v === undefined ? null : v)),
  handoverHighlight: z.boolean().optional().default(false),
});

export const createDailyCareNoteAmendmentSchema = z.object({
  amendmentText: z.string().trim().min(5, 'Amendment text is required.').max(4000),
  reason: z.string().trim().min(5, 'Reason for correction is required.').max(500),
});

