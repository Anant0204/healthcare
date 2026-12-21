import { z } from 'zod';
import {
  dateOnlySchema,
  optionalNullableDate,
  optionalNullableString,
  hasAnyMutableField,
} from './common.js';

const VACANCY_CODE_REGEX = /^[A-Z0-9-]{3,32}$/;
const EMPLOYEE_CODE_REGEX = /^[A-Z0-9-]{3,32}$/;

export const vacancyIdParamSchema = z.object({
  id: z.string().uuid('Invalid vacancy ID.'),
});

export const applicantIdParamSchema = z.object({
  applicantId: z.string().uuid('Invalid applicant ID.'),
});

export const listVacanciesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z.enum(['DRAFT', 'OPEN', 'ON_HOLD', 'CLOSED']).optional(),
  search: z.string().trim().max(100).optional().default(''),
});

const optionalPayAmount = z.preprocess(
  (v) => (v === '' || v === undefined || v === null ? null : v),
  z.coerce.number().min(0, 'Pay amount must be 0 or greater.').max(9999999.99).nullable().optional()
);

function validatePayFields(d, ctx) {
  const hasMin = d.payMin !== undefined && d.payMin !== null;
  const hasMax = d.payMax !== undefined && d.payMax !== null;
  if ((hasMin || hasMax) && !d.payType) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['payType'],
      message: 'Pay type (Salary or Hourly) is required when a pay amount is provided.',
    });
  }
  if (hasMin && hasMax && d.payMax < d.payMin) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['payMax'],
      message: 'Maximum pay must be greater than or equal to minimum pay.',
    });
  }
}

export const createVacancySchema = z
  .object({
    vacancyCode: z
      .string()
      .trim()
      .toUpperCase()
      .regex(VACANCY_CODE_REGEX, 'Vacancy code must be 3–32 characters (letters, numbers, hyphens).'),
    title: z.string().trim().min(2, 'Title is required.').max(150),
    department: optionalNullableString(100),
    description: z.string().trim().min(5, 'Description is required.').max(4000),
    payType: z.enum(['SALARY', 'HOURLY']).optional().nullable().transform((v) => v || null),
    payMin: optionalPayAmount,
    payMax: optionalPayAmount,
    requirements: optionalNullableString(4000),
    status: z.enum(['DRAFT', 'OPEN', 'ON_HOLD', 'CLOSED']).default('DRAFT'),
    closingDate: optionalNullableDate('Closing date'),
    hiringManagerId: z.string().uuid('Valid hiring manager is required.'),
  })
  .superRefine(validatePayFields);

export const updateVacancySchema = z
  .object({
    title: z.string().trim().min(2).max(150).optional(),
    department: optionalNullableString(100),
    description: z.string().trim().min(5).max(4000).optional(),
    payType: z.enum(['SALARY', 'HOURLY']).optional().nullable().transform((v) => (v === '' ? null : v)),
    payMin: optionalPayAmount,
    payMax: optionalPayAmount,
    requirements: optionalNullableString(4000),
    status: z.enum(['DRAFT', 'OPEN', 'ON_HOLD', 'CLOSED']).optional(),
    closingDate: optionalNullableDate('Closing date'),
    hiringManagerId: z.string().uuid('Valid hiring manager is required.').optional(),
  })
  .superRefine(validatePayFields)
  .refine((d) => hasAnyMutableField(d), {
    message: 'At least one field must be provided for update.',
  });

export const createApplicantSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required.').max(80),
  lastName: z.string().trim().min(1, 'Last name is required.').max(80),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(150),
  phone: optionalNullableString(30),
  notes: optionalNullableString(2000),
});

export const updateApplicantStageSchema = z.object({
  stage: z.enum(['APPLIED', 'SCREENING', 'INTERVIEW', 'OFFER', 'REJECTED', 'WITHDRAWN']),
  notes: optionalNullableString(2000),
});

export const hireApplicantSchema = z.object({
  employeeCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(EMPLOYEE_CODE_REGEX, 'Employee code must be 3–32 characters (letters, numbers, hyphens).'),
  jobTitle: z.string().trim().min(2).max(100).optional(),
  department: optionalNullableString(100),
  employmentType: optionalNullableString(60),
  startDate: dateOnlySchema('Start date'),
  userId: z.string().uuid('Invalid user ID.').optional().nullable().transform((v) => v || null),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(150).optional(),
  confirmUserEmailSync: z.boolean().optional().default(false),
  notes: optionalNullableString(2000),
});

