import { z } from 'zod';
import {
  dateOnlySchema,
  optionalNullableString,
  optionalExpectedUpdatedAt,
  hasAnyMutableField,
} from './common.js';

const AUDIT_REF_REGEX = /^[A-Z0-9-]{3,32}$/;

export const auditIdParamSchema = z.object({
  id: z.string().uuid('Invalid audit record ID.'),
});

export const auditFindingParamSchema = z.object({
  id: z.string().uuid('Invalid audit record ID.'),
  findingId: z.string().uuid('Invalid audit finding ID.'),
});

export const templateIdParamSchema = z.object({
  templateId: z.string().uuid('Invalid audit template ID.'),
});

export const answerIdParamSchema = z.object({
  id: z.string().uuid('Invalid audit record ID.'),
  answerId: z.string().uuid('Invalid audit answer ID.'),
});

export const AUDIT_FREQUENCIES = ['WEEKLY', 'MONTHLY', 'QUARTERLY', 'SIX_MONTHLY', 'YEARLY'];
export const AUDIT_ANSWER_RESULTS = ['COMPLIANT', 'NON_COMPLIANT', 'NOT_APPLICABLE'];

const templateQuestionInputSchema = z.object({
  text: z.string().trim().min(3, 'Question text must be at least 3 characters.').max(500),
  guidance: optionalNullableString(1000),
  sortOrder: z.coerce.number().int().min(0).optional(),
});

const templateSectionInputSchema = z.object({
  title: z.string().trim().min(2, 'Section title must be at least 2 characters.').max(150),
  sortOrder: z.coerce.number().int().min(0).optional(),
  questions: z.array(templateQuestionInputSchema).min(1, 'Each section must have at least one question.'),
});

export const createAuditTemplateSchema = z.object({
  title: z.string().trim().min(3, 'Template title is required.').max(150),
  description: optionalNullableString(1000),
  auditType: z.string().trim().min(2, 'Audit type is required.').max(80),
  frequency: z.enum(AUDIT_FREQUENCIES).default('MONTHLY'),
  isActive: z.boolean().optional().default(true),
  sections: z.array(templateSectionInputSchema).min(1, 'At least one section is required.'),
});

export const updateAuditTemplateSchema = z
  .object({
    title: z.string().trim().min(3).max(150).optional(),
    description: optionalNullableString(1000),
    auditType: z.string().trim().min(2).max(80).optional(),
    frequency: z.enum(AUDIT_FREQUENCIES).optional(),
    isActive: z.boolean().optional(),
    sections: z.array(templateSectionInputSchema).min(1).optional(),
  })
  .refine((d) => hasAnyMutableField(d), {
    message: 'At least one field must be provided for update.',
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
  templateId: z.string().uuid().optional().nullable().transform((v) => v || null),
  frequency: z.enum(AUDIT_FREQUENCIES).optional().nullable().transform((v) => v || null),
  customSections: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(150),
        questions: z.array(z.object({ text: z.string().trim().min(3).max(500) })).min(1),
      })
    )
    .optional(),
});

export const updateAuditSchema = z
  .object({
    expectedUpdatedAt: optionalExpectedUpdatedAt,
    title: z.string().trim().min(3).max(150).optional(),
    auditType: z.string().trim().min(2).max(80).optional(),
    scopeSummary: optionalNullableString(2000),
    auditDate: dateOnlySchema('Audit date').optional(),
    status: z.enum(['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'ARCHIVED']).optional(),
    auditorId: z.string().uuid().optional(),
    serviceUserId: z.string().uuid().optional().nullable(),
  })
  .refine((d) => hasAnyMutableField(d, ['expectedUpdatedAt']), {
    message: 'At least one field must be provided for update.',
  });

export const createAuditFindingSchema = z.object({
  answerId: z.string().uuid().optional().nullable().transform((v) => v || null),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
  description: z.string().trim().min(5, 'Finding description is required.').max(2000),
  recommendation: optionalNullableString(2000),
});

export const answerAuditQuestionSchema = z
  .object({
    result: z.enum(AUDIT_ANSWER_RESULTS),
    evidence: optionalNullableString(4000),
  })
  .refine(
    (d) => {
      if (d.result === 'NON_COMPLIANT') {
        return Boolean(d.evidence && d.evidence.trim().length > 0);
      }
      return true;
    },
    {
      message: 'Evidence is required for non-compliant answers.',
      path: ['evidence'],
    }
  );

export const addCustomQuestionSchema = z.object({
  sectionTitle: z.string().trim().min(2, 'Section title is required.').max(150),
  questionText: z.string().trim().min(3, 'Question text is required.').max(500),
});

export const signOffAuditSchema = z.object({
  managerReviewNotes: z
    .string()
    .trim()
    .min(5, 'Manager review notes must be at least 5 characters.')
    .max(4000),
});

export const updateAuditFindingSchema = z
  .object({
    severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
    description: z.string().trim().min(5).max(2000).optional(),
    recommendation: optionalNullableString(2000),
    status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED']).optional(),
  })
  .refine((d) => hasAnyMutableField(d), {
    message: 'At least one field must be provided for update.',
  });

