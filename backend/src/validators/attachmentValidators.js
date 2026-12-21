import { z } from 'zod';

export const ENTITY_TYPES = [
  'STAFF_PROFILE',
  'STAFF_DOCUMENT',
  'TRAINING_COURSE',
  'TRAINING_RECORD',
  'POLICY',
  'SERVICE_USER',
  'CARE_PLAN',
  'RISK_ASSESSMENT',
  'DAILY_CARE_NOTE',
];

export const ATTACHMENT_CATEGORIES = [
  'PROFILE_PHOTO',
  'PHOTO',
  'CERTIFICATE',
  'EVIDENCE',
  'POLICY_DOCUMENT',
  'GENERAL',
];

export const entityTypeSchema = z.enum(ENTITY_TYPES);
export const categorySchema = z.enum(ATTACHMENT_CATEGORIES);

export const uploadAttachmentBodySchema = z.object({
  entityType: entityTypeSchema,
  entityId: z.string().uuid('Valid entityId is required.'),
  category: categorySchema.default('GENERAL'),
  title: z.string().trim().min(1, 'Title is required.').max(200),
  description: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .nullable()
    .transform((v) => (v === '' || v === undefined ? null : v)),
});

export const listAttachmentsQuerySchema = z.object({
  entityType: entityTypeSchema,
  entityId: z.string().uuid('Valid entityId is required.'),
});

export const attachmentIdParamSchema = z.object({
  id: z.string().uuid('Invalid attachment ID.'),
});
