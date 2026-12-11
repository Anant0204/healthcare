import { z } from 'zod';

const COURSE_CODE_REGEX = /^[A-Z0-9-]{3,32}$/;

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

export const courseIdParamSchema = z.object({
  id: z.string().uuid('Invalid training course ID.'),
});

export const trainingRecordIdParamSchema = z.object({
  id: z.string().uuid('Invalid training record ID.'),
});

export const listCoursesQuerySchema = z.object({
  isActive: z.enum(['true', 'false']).optional(),
  isMandatory: z.enum(['true', 'false']).optional(),
  search: z.string().trim().max(100).optional().default(''),
});

export const createCourseSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(COURSE_CODE_REGEX, 'Course code must be 3–32 characters (letters, numbers, hyphens).'),
  title: z.string().trim().min(2, 'Course title is required.').max(150),
  category: optionalNullableString(80),
  isMandatory: z.boolean().default(false),
  validityMonths: z.coerce.number().int().min(1).max(120).optional().nullable(),
  isActive: z.boolean().default(true),
});

export const updateCourseSchema = z.object({
  title: z.string().trim().min(2).max(150).optional(),
  category: optionalNullableString(80),
  isMandatory: z.boolean().optional(),
  validityMonths: z.coerce.number().int().min(1).max(120).optional().nullable(),
  isActive: z.boolean().optional(),
});

export const listTrainingRecordsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  staffId: z.string().uuid().optional(),
  courseId: z.string().uuid().optional(),
  status: z.enum(['SCHEDULED', 'COMPLETED', 'EXPIRED', 'CANCELLED']).optional(),
  expiringWithinDays: z.coerce.number().int().min(1).max(365).optional(),
});

export const createTrainingRecordSchema = z.object({
  staffId: z.string().uuid('Valid staff profile is required.'),
  courseId: z.string().uuid('Valid training course is required.'),
  status: z.enum(['SCHEDULED', 'COMPLETED', 'EXPIRED', 'CANCELLED']).default('SCHEDULED'),
  scheduledDate: optionalNullableDate('Scheduled date'),
  completedDate: optionalNullableDate('Completed date'),
  expiryDate: optionalNullableDate('Expiry date'),
  provider: optionalNullableString(120),
  certificateRef: optionalNullableString(80),
  notes: optionalNullableString(2000),
});

export const updateTrainingRecordSchema = z.object({
  status: z.enum(['SCHEDULED', 'COMPLETED', 'EXPIRED', 'CANCELLED']).optional(),
  scheduledDate: optionalNullableDate('Scheduled date'),
  completedDate: optionalNullableDate('Completed date'),
  expiryDate: optionalNullableDate('Expiry date'),
  provider: optionalNullableString(120),
  certificateRef: optionalNullableString(80),
  notes: optionalNullableString(2000),
});

