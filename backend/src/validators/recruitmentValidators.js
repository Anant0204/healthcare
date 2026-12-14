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

export const createVacancySchema = z.object({
  vacancyCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(VACANCY_CODE_REGEX, 'Vacancy code must be 3–32 characters (letters, numbers, hyphens).'),
  title: z.string().trim().min(2, 'Title is required.').max(150),
  department: optionalNullableString(100),
  description: z.string().trim().min(5, 'Description is required.').max(4000),
  status: z.enum(['DRAFT', 'OPEN', 'ON_HOLD', 'CLOSED']).default('DRAFT'),
  closingDate: optionalNullableDate('Closing date'),
  hiringManagerId: z.string().uuid('Valid hiring manager is required.'),
});

export const updateVacancySchema = z
  .object({
    title: z.string().trim().min(2).max(150).optional(),
    department: optionalNullableString(100),
    description: z.string().trim().min(5).max(4000).optional(),
    status: z.enum(['DRAFT', 'OPEN', 'ON_HOLD', 'CLOSED']).optional(),
    closingDate: optionalNullableDate('Closing date'),
    hiringManagerId: z.string().uuid('Valid hiring manager is required.').optional(),
  })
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

