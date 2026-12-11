import { z } from 'zod';

const REF_REGEX = /^[A-Z0-9-]{3,32}$/;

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

const optionalNullableString = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v === '' || v === undefined ? null : v));

const optionalNullableScore = z
  .union([z.null(), z.literal(''), z.coerce.number().int().min(1).max(25)])
  .optional()
  .transform((v) => (v === '' || v === undefined ? null : v));

export const listRiskAssessmentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  serviceUserId: z.string().uuid().optional(),
  carePlanId: z.string().uuid().optional(),
  status: z.enum(['DRAFT', 'ACTIVE', 'UNDER_REVIEW', 'ARCHIVED']).optional(),
  riskLevel: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  reviewDueOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  search: z.string().trim().max(100).optional().default(''),
});

export const riskAssessmentIdParamSchema = z.object({
  id: z.string().uuid('Invalid risk assessment ID.'),
});

export const riskActionParamSchema = z.object({
  id: z.string().uuid('Invalid risk assessment ID.'),
  actionId: z.string().uuid('Invalid control action ID.'),
});

export const createRiskAssessmentSchema = z
  .object({
    assessmentRef: z
      .string()
      .trim()
      .toUpperCase()
      .regex(REF_REGEX, 'Reference must be 3–32 characters (letters, numbers, hyphens).'),
    serviceUserId: z.string().uuid('Valid service user is required.'),
    carePlanId: z
      .union([z.literal(''), z.null(), z.string().uuid()])
      .optional()
      .transform((v) => (v === '' || v === undefined ? null : v)),
    templateId: z
      .union([z.literal(''), z.null(), z.string().uuid()])
      .optional()
      .transform((v) => (v === '' || v === undefined ? null : v)),
    category: z.string().trim().min(2, 'Category is required.').max(80),
    title: z.string().trim().min(3, 'Title is required.').max(150),
    hazardDescription: z.string().trim().min(5, 'Hazard description is required.').max(2000),
    likelihoodScore: optionalNullableScore,
    severityScore: optionalNullableScore,
    riskScore: optionalNullableScore,
    scoringMethodology: optionalNullableString(120),
    riskLevel: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
    existingControls: z.string().trim().min(3, 'Existing controls are required.').max(2000),
    additionalControls: optionalNullableString(2000),
    responsibleUserId: z.string().uuid('Responsible person is required.'),
    assessedDate: dateOnlySchema('Assessed date'),
    nextReviewDate: dateOnlySchema('Next review date'),
  })
  .refine((d) => d.nextReviewDate >= d.assessedDate, {
    message: 'Next review date must be on or after the assessed date.',
    path: ['nextReviewDate'],
  });

export const updateRiskAssessmentSchema = z.object({
  expectedVersion: z.number().int().min(1, 'Expected version is required.'),
  changeReason: z.string().trim().min(5, 'Change reason (5+ chars) is required.').max(500),
  carePlanId: z
    .union([z.literal(''), z.null(), z.string().uuid()])
    .optional()
    .transform((v) => (v === '' ? null : v)),
  category: z.string().trim().min(2).max(80).optional(),
  title: z.string().trim().min(3).max(150).optional(),
  hazardDescription: z.string().trim().min(5).max(2000).optional(),
  likelihoodScore: optionalNullableScore,
  severityScore: optionalNullableScore,
  riskScore: optionalNullableScore,
  scoringMethodology: optionalNullableString(120),
  riskLevel: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  existingControls: z.string().trim().min(3).max(2000).optional(),
  additionalControls: optionalNullableString(2000),
  responsibleUserId: z.string().uuid().optional(),
  nextReviewDate: dateOnlySchema('Next review date').optional(),
});

export const createRiskControlActionSchema = z.object({
  description: z.string().trim().min(3, 'Action description is required.').max(1000),
  ownerUserId: z.string().uuid('Action owner is required.'),
  dueDate: z
    .union([z.literal(''), z.null(), dateOnlySchema('Due date')])
    .optional()
    .transform((v) => (v === '' || v === undefined ? null : v)),
});

export const updateRiskControlActionSchema = z.object({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'COMPLETED']),
});

export const updateRiskAssessmentStatusSchema = z.object({
  status: z.enum(['DRAFT', 'ACTIVE', 'UNDER_REVIEW', 'ARCHIVED']),
});

