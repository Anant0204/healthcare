import { z } from 'zod';
import { dateOnlySchema, optionalNullableString } from './common.js';

export const REPORT_STATUSES = ['DRAFT', 'SUBMITTED', 'REVIEWED'];

export const keyWorkerReportIdParamSchema = z.object({
  id: z.string().uuid('Invalid key worker report ID.'),
});

export const listKeyWorkerReportsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  serviceUserId: z.string().uuid().optional(),
  status: z.enum(REPORT_STATUSES).optional(),
  periodStart: dateOnlySchema('Period start').optional(),
  periodEnd: dateOnlySchema('Period end').optional(),
});

export const createKeyWorkerReportSchema = z
  .object({
    serviceUserId: z.string().uuid('Service user is required.'),
    periodStart: dateOnlySchema('Period start'),
    periodEnd: dateOnlySchema('Period end'),
    healthAndWellbeing: z.string().trim().min(3, 'Health and wellbeing summary is required.').max(4000),
    activitiesAndInterests: optionalNullableString(3000),
    familyAndRelationships: optionalNullableString(3000),
    goalsProgress: optionalNullableString(3000),
    concerns: optionalNullableString(3000),
    nextSteps: optionalNullableString(3000),
  })
  .refine((d) => d.periodEnd >= d.periodStart, {
    message: 'Period end must be on or after period start.',
    path: ['periodEnd'],
  });

export const updateKeyWorkerReportSchema = z
  .object({
    periodStart: dateOnlySchema('Period start').optional(),
    periodEnd: dateOnlySchema('Period end').optional(),
    healthAndWellbeing: z.string().trim().min(3).max(4000).optional(),
    activitiesAndInterests: optionalNullableString(3000),
    familyAndRelationships: optionalNullableString(3000),
    goalsProgress: optionalNullableString(3000),
    concerns: optionalNullableString(3000),
    nextSteps: optionalNullableString(3000),
  })
  .refine((d) => !d.periodEnd || !d.periodStart || d.periodEnd >= d.periodStart, {
    message: 'Period end must be on or after period start.',
    path: ['periodEnd'],
  });

export const reviewKeyWorkerReportSchema = z.object({
  reviewNotes: optionalNullableString(3000),
});
