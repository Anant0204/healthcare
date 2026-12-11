import { z } from 'zod';

const PLAN_REF_REGEX = /^[A-Z0-9-]{3,32}$/;

const dateOnlySchema = (fieldLabel) =>
  z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, `${fieldLabel} must be in YYYY-MM-DD format.`)
    .refine((val) => {
      const parsed = new Date(`${val}T00:00:00.000Z`);
      return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === val;
    }, `${fieldLabel} must be a valid calendar date.`)
    .transform((val) => new Date(`${val}T00:00:00.000Z`));

export const listCarePlansQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  serviceUserId: z.string().uuid().optional(),
  status: z.enum(['DRAFT', 'ACTIVE', 'UNDER_REVIEW', 'ARCHIVED']).optional(),
  reviewDueOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  search: z.string().trim().max(100).optional().default(''),
});

export const carePlanIdParamSchema = z.object({
  id: z.string().uuid('Invalid care plan ID.'),
});

export const createCarePlanSchema = z
  .object({
    planReference: z
      .string()
      .trim()
      .toUpperCase()
      .regex(PLAN_REF_REGEX, 'Plan reference must be 3–32 characters (letters, numbers, hyphens).'),
    serviceUserId: z.string().uuid('Valid service user is required.'),
    title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(150),
    domain: z.string().trim().min(2, 'Domain is required.').max(80),
    summary: z.string().trim().min(5, 'Summary is required.').max(2000),
    goals: z.string().trim().min(5, 'Goals are required.').max(2000),
    supportNeeds: z.string().trim().min(5, 'Support needs are required.').max(2000),
    preferences: z
      .string()
      .trim()
      .max(2000)
      .optional()
      .nullable()
      .transform((v) => (v === '' || v === undefined ? null : v)),
    startDate: dateOnlySchema('Start date'),
    nextReviewDate: dateOnlySchema('Next review date'),
    leadOwnerId: z.string().uuid('Valid lead owner is required.'),
  })
  .refine((data) => data.nextReviewDate >= data.startDate, {
    message: 'Next review date must be on or after the start date.',
    path: ['nextReviewDate'],
  });

export const updateCarePlanSchema = z
  .object({
    expectedVersion: z.number().int().min(1, 'Expected version is required for concurrency safety.'),
    changeReason: z
      .string()
      .trim()
      .min(5, 'Change reason (at least 5 characters) is required.')
      .max(500),
    title: z.string().trim().min(3).max(150).optional(),
    domain: z.string().trim().min(2).max(80).optional(),
    summary: z.string().trim().min(5).max(2000).optional(),
    goals: z.string().trim().min(5).max(2000).optional(),
    supportNeeds: z.string().trim().min(5).max(2000).optional(),
    preferences: z
      .string()
      .trim()
      .max(2000)
      .optional()
      .nullable()
      .transform((v) => (v === '' ? null : v)),
    nextReviewDate: dateOnlySchema('Next review date').optional(),
    leadOwnerId: z.string().uuid('Valid lead owner is required.').optional(),
  })
  .refine(
    (data) => {
      const editableKeys = [
        'title',
        'domain',
        'summary',
        'goals',
        'supportNeeds',
        'preferences',
        'nextReviewDate',
        'leadOwnerId',
      ];
      return editableKeys.some((k) => data[k] !== undefined);
    },
    { message: 'At least one care plan field must be updated.' }
  );

export const createCarePlanReviewSchema = z.object({
  outcome: z.enum(['NO_CHANGES_REQUIRED', 'UPDATED', 'ESCALATED_FOR_CLINICAL_REVIEW']),
  notes: z.string().trim().min(3, 'Review notes are required.').max(2000),
  nextReviewDate: dateOnlySchema('Next review date').refine((val) => {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    return val >= today;
  }, 'Next review date cannot be in the past.'),
});

export const updateCarePlanStatusSchema = z.object({
  status: z.enum(['DRAFT', 'ACTIVE', 'UNDER_REVIEW', 'ARCHIVED']),
});

