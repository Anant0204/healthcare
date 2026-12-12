import { z } from 'zod';

const POLICY_CODE_REGEX = /^[A-Z0-9-]{3,32}$/;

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

const optionalNullableDate = (label) =>
  z
    .union([dateOnlySchema(label), z.literal(''), z.null()])
    .optional()
    .transform((v) => (v === '' || v === undefined ? undefined : v));

const optionalNullableString = (maxLen) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .optional()
    .nullable()
    .transform((v) => (v === '' || v === undefined ? null : v));

const optionalHttpUrlSchema = (maxLen) =>
  optionalNullableString(maxLen).refine(
    (val) => {
      if (val === null) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    'External document URL must be a valid http:// or https:// URL.'
  );

export const policyIdParamSchema = z.object({
  id: z.string().uuid('Invalid policy ID.'),
});

export const listPoliciesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z.enum(['DRAFT', 'ACTIVE', 'UNDER_REVIEW', 'ARCHIVED']).optional(),
  category: z.string().trim().max(80).optional(),
  search: z.string().trim().max(100).optional().default(''),
});

export const createPolicySchema = z.object({
  policyCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(POLICY_CODE_REGEX, 'Policy code must be 3–32 characters (letters, numbers, hyphens).'),
  title: z.string().trim().min(3, 'Title is required.').max(150),
  category: z.string().trim().min(2, 'Category is required.').max(80),
  status: z.enum(['DRAFT', 'ACTIVE', 'UNDER_REVIEW']).default('DRAFT'),
  effectiveDate: optionalNullableDate('Effective date'),
  reviewDate: dateOnlySchema('Review date'),
  ownerId: z.string().uuid('Valid policy owner is required.'),
  contentText: z.string().trim().min(10, 'Policy content is required.').max(100000),
  externalDocumentUrl: optionalHttpUrlSchema(500),
  changeReason: z.string().trim().min(3).max(500).default('Initial policy creation'),
});

export const updatePolicySchema = z.object({
  expectedVersion: z.number().int().min(1, 'Expected version is required for concurrency safety.'),
  changeReason: z.string().trim().min(5, 'Change reason (at least 5 characters) is required.').max(500),
  title: z.string().trim().min(3).max(150).optional(),
  category: z.string().trim().min(2).max(80).optional(),
  effectiveDate: optionalNullableDate('Effective date'),
  reviewDate: dateOnlySchema('Review date').optional(),
  ownerId: z.string().uuid().optional(),
  contentText: z.string().trim().min(10).max(100000).optional(),
  externalDocumentUrl: optionalHttpUrlSchema(500),
});

export const updatePolicyStatusSchema = z.object({
  status: z.enum(['DRAFT', 'ACTIVE', 'UNDER_REVIEW', 'ARCHIVED']),
});

export const acknowledgePolicySchema = z.object({
  policyVersionId: z.string().uuid('Invalid policy version ID.').optional(),
  acknowledgementMethod: z.enum(['SELF_SERVICE', 'ADMIN_RECORDED']).default('SELF_SERVICE'),
  staffId: z.string().uuid().optional().nullable(),
  userId: z.string().uuid().optional().nullable(),
});

