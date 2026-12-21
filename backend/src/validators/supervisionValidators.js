import { z } from 'zod';
import { dateOnlySchema, optionalNullableDate, optionalNullableString } from './common.js';

export const SESSION_TYPES = [
  'SUPERVISION',
  'APPRAISAL',
  'PROBATION_REVIEW',
  'RETURN_TO_WORK',
  'DISCIPLINARY_MEETING',
];

export const SUPERVISION_OUTCOMES = [
  'SATISFACTORY',
  'IMPROVEMENT_NEEDED',
  'WARNING_ISSUED',
  'NO_CONCERNS',
];

export const SUPERVISION_STATUSES = ['DRAFT', 'SUBMITTED', 'ACKNOWLEDGED'];

export const supervisionIdParamSchema = z.object({
  id: z.string().uuid('Invalid supervision ID.'),
});

export const listSupervisionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  staffProfileId: z.string().uuid().optional(),
  sessionType: z.enum(SESSION_TYPES).optional(),
  status: z.enum(SUPERVISION_STATUSES).optional(),
  overdue: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

export const createSupervisionSchema = z.object({
  staffProfileId: z.string().uuid('Staff member is required.'),
  supervisorId: z.string().uuid('Supervisor is required.').optional(),
  sessionType: z.enum(SESSION_TYPES),
  sessionDate: dateOnlySchema('Session date'),
  location: optionalNullableString(150),
  wellbeing: optionalNullableString(2000),
  performance: optionalNullableString(2000),
  trainingNeeds: optionalNullableString(2000),
  discussionNotes: z.string().trim().min(3, 'Discussion notes are required.').max(5000),
  agreedActions: optionalNullableString(3000),
  outcome: z.enum(SUPERVISION_OUTCOMES).optional().nullable().transform((v) => v || null),
  nextSessionDue: optionalNullableDate('Next session due'),
});

export const updateSupervisionSchema = z.object({
  sessionType: z.enum(SESSION_TYPES).optional(),
  sessionDate: dateOnlySchema('Session date').optional(),
  location: optionalNullableString(150),
  wellbeing: optionalNullableString(2000),
  performance: optionalNullableString(2000),
  trainingNeeds: optionalNullableString(2000),
  discussionNotes: z.string().trim().min(3).max(5000).optional(),
  agreedActions: optionalNullableString(3000),
  outcome: z.enum(SUPERVISION_OUTCOMES).optional().nullable().transform((v) => (v === '' ? null : v)),
  nextSessionDue: optionalNullableDate('Next session due'),
});

export const acknowledgeSupervisionSchema = z.object({
  hasRead: z.literal(true, {
    errorMap: () => ({ message: 'You must confirm you have read this record.' }),
  }),
  staffAgrees: z.boolean(),
  staffComments: optionalNullableString(2000),
});
