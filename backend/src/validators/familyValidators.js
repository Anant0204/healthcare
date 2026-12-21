import { z } from 'zod';
import { optionalNullableDate, optionalNullableString } from './common.js';

export const serviceUserIdParamSchema = z.object({
  serviceUserId: z.string().uuid('Invalid service user ID.'),
});

export const linkIdParamSchema = z.object({
  linkId: z.string().uuid('Invalid family link ID.'),
});

export const itemIdParamSchema = z.object({
  id: z.string().uuid('Invalid record ID.'),
});

export const staffListFamilyLinksQuerySchema = z.object({
  serviceUserId: z.string().uuid().optional(),
  status: z.enum(['PENDING_INVITE', 'ACTIVE', 'SUSPENDED', 'REVOKED']).optional(),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const convParamsSchema = z.object({
  serviceUserId: z.string().uuid(),
  convId: z.string().uuid(),
});

const familyPasswordRule = z
  .string()
  .min(12, 'Password must be at least 12 characters.')
  .regex(/[A-Z]/, 'Password must include an uppercase letter.')
  .regex(/[a-z]/, 'Password must include a lowercase letter.')
  .regex(/[0-9]/, 'Password must include a number.');

export const familyAcceptInviteSchema = z.object({
  token: z.string().trim().min(10, 'Invitation token is required.'),
  password: familyPasswordRule,
});

export const familyResetPasswordSchema = z.object({
  token: z.string().trim().min(10, 'Reset token is required.'),
  password: familyPasswordRule,
});

export const familyLoginSchema = z.object({
  email: z.string().trim().email('Valid email is required.').toLowerCase(),
  password: z.string().min(1, 'Password is required.'),
});

export const familyProfileUpdateSchema = z
  .object({
    phone: optionalNullableString(40),
    addressLine1: optionalNullableString(150),
    city: optionalNullableString(80),
    postcode: optionalNullableString(20),
    preferredContactMethod: z.enum(['EMAIL', 'PHONE', 'PORTAL']).optional().nullable(),
  })
  .refine(
    (d) =>
      d.phone !== undefined ||
      d.addressLine1 !== undefined ||
      d.city !== undefined ||
      d.postcode !== undefined ||
      d.preferredContactMethod !== undefined,
    'At least one field must be updated.'
  );

export const createFamilyLinkSchema = z.object({
  email: z.string().trim().email('Valid email is required.').toLowerCase(),
  firstName: z.string().trim().min(2).max(80),
  lastName: z.string().trim().min(2).max(80),
  phone: optionalNullableString(40),
  relationshipType: z.enum([
    'SPOUSE_PARTNER',
    'PARENT',
    'CHILD',
    'SIBLING',
    'NEXT_OF_KIN',
    'LEGAL_GUARDIAN',
    'LPA_ATTORNEY',
    'COURT_DEPUTY',
    'OTHER_AUTHORISED',
  ]),
  isPrimaryNextOfKin: z.boolean().default(false),
  notes: optionalNullableString(1000),
});

export const updateFamilyLinkStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED', 'REVOKED']),
  revocationReason: optionalNullableString(500),
});

export const recordConsentSchema = z.object({
  consentStatus: z.enum(['PENDING', 'GRANTED', 'DECLINED', 'WITHDRAWN']),
  capacityStatus: z.enum(['HAS_CAPACITY', 'LACKS_CAPACITY_BEST_INTERESTS', 'ASSESSMENT_PENDING']),
  legalAuthorityType: z.enum([
    'NONE',
    'SERVICE_USER_CONSENT',
    'LPA_HEALTH_AND_WELFARE',
    'COURT_APPOINTED_DEPUTY',
    'BEST_INTERESTS_DECISION',
  ]),
  authorityReference: optionalNullableString(150),
  evidenceNotes: optionalNullableString(2000),
  reviewDate: optionalNullableDate('Consent review date'),
  withdrawalReason: optionalNullableString(500),
  verifyNow: z.boolean().default(true),
}).superRefine((data, ctx) => {
  if (data.consentStatus === 'GRANTED') {
    if (data.capacityStatus === 'ASSESSMENT_PENDING') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['capacityStatus'],
        message: 'Cannot grant consent while mental capacity assessment is pending.',
      });
    }
    if (data.legalAuthorityType === 'NONE') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['legalAuthorityType'],
        message: 'A valid legal authority or consent basis is required when granting consent.',
      });
    }
    if (data.capacityStatus === 'HAS_CAPACITY' && data.legalAuthorityType === 'BEST_INTERESTS_DECISION') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['legalAuthorityType'],
        message: 'Best-interests decision applies only when the service user lacks capacity.',
      });
    }
    if (data.capacityStatus === 'LACKS_CAPACITY_BEST_INTERESTS' && data.legalAuthorityType === 'SERVICE_USER_CONSENT') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['legalAuthorityType'],
        message: 'Service user consent cannot be selected when the service user lacks capacity.',
      });
    }
  }
});

export const updateFamilyPermissionsSchema = z.object({
  permissions: z
    .array(
      z.object({
        module: z.enum([
          'CARE_UPDATES',
          'APPOINTMENTS',
          'CARE_PLANS',
          'ACTIVITIES',
          'MESSAGES',
          'DOCUMENTS',
          'FEEDBACK',
          'CONCERNS',
          'NOTIFICATIONS',
        ]),
        canView: z.boolean(),
        canInteract: z.boolean().default(false),
      })
    )
    .min(1),
});

export const createCareUpdateSchema = z.object({
  title: z.string().trim().min(3).max(150),
  summaryText: z.string().trim().min(5).max(4000),
  wellbeingMood: optionalNullableString(60),
  category: optionalNullableString(80),
  publishNow: z.boolean().default(false),
});

export const createCarePlanShareSchema = z.object({
  carePlanId: z.string().uuid('Care plan ID is required.'),
  title: z.string().trim().min(3).max(150),
  approvedSummary: z.string().trim().min(10).max(5000),
  goalsSummary: optionalNullableString(3000),
  publishNow: z.boolean().default(false),
});

export const createFamilyMessageSchema = z.object({
  subject: z.string().trim().min(2).max(150).optional(),
  body: z.string().trim().min(1, 'Message cannot be empty.').max(4000),
});

export const createFamilyFeedbackSchema = z.object({
  type: z.enum(['COMPLIMENT', 'SUGGESTION', 'QUESTION', 'CONCERN']),
  subject: z.string().trim().min(3).max(150),
  description: z.string().trim().min(5).max(4000),
});

export const respondFamilyFeedbackSchema = z.object({
  status: z.enum(['OPEN', 'IN_REVIEW', 'RESPONDED', 'CLOSED']),
  staffResponse: optionalNullableString(4000),
});

export const familyDocIdParamSchema = z.object({
  serviceUserId: z.string().uuid('Valid serviceUserId is required.'),
  docId: z.string().uuid('Valid docId is required.'),
});

export const uploadFamilyDocBodySchema = z.object({
  title: z.string().trim().min(1, 'Title is required.').max(200),
  category: z.string().trim().min(1).max(80).default('GENERAL'),
  description: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .nullable()
    .transform((v) => (v === '' || v === undefined ? null : v)),
});
