import { z } from 'zod';

const EMPLOYEE_CODE_REGEX = /^[A-Z0-9-]{3,32}$/;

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

export const staffIdParamSchema = z.object({
  id: z.string().uuid('Invalid staff profile ID.'),
});

export const staffDocumentParamSchema = z.object({
  id: z.string().uuid('Invalid staff profile ID.'),
  docId: z.string().uuid('Invalid staff document ID.'),
});

export const listStaffQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  employmentStatus: z.enum(['ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'TERMINATED']).optional(),
  department: z.string().trim().max(100).optional(),
  search: z.string().trim().max(100).optional().default(''),
});

export const createStaffSchema = z
  .object({
    employeeCode: z
      .string()
      .trim()
      .toUpperCase()
      .regex(EMPLOYEE_CODE_REGEX, 'Employee code must be 3–32 characters (letters, numbers, hyphens).'),
    userId: z.string().uuid('Invalid user ID.').optional().nullable().transform((v) => v || null),
    firstName: z.string().trim().min(1, 'First name is required.').max(80),
    lastName: z.string().trim().min(1, 'Last name is required.').max(80),
    email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(150),
    phone: optionalNullableString(30),
    jobTitle: z.string().trim().min(2, 'Job title is required.').max(100),
    department: optionalNullableString(100),
    employmentType: optionalNullableString(60),
    employmentStatus: z.enum(['ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'TERMINATED']).default('ACTIVE'),
    startDate: dateOnlySchema('Start date'),
    endDate: optionalNullableDate('End date'),
  })
  .refine((d) => !d.endDate || d.endDate >= d.startDate, {
    message: 'End date must be on or after start date.',
    path: ['endDate'],
  });

export const updateStaffSchema = z
  .object({
    userId: z.string().uuid('Invalid user ID.').optional().nullable(),
    firstName: z.string().trim().min(1).max(80).optional(),
    lastName: z.string().trim().min(1).max(80).optional(),
    email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(150).optional(),
    phone: optionalNullableString(30),
    jobTitle: z.string().trim().min(2).max(100).optional(),
    department: optionalNullableString(100),
    employmentType: optionalNullableString(60),
    employmentStatus: z.enum(['ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'TERMINATED']).optional(),
    startDate: dateOnlySchema('Start date').optional(),
    endDate: optionalNullableDate('End date'),
  })
  .refine((d) => !d.endDate || !d.startDate || d.endDate >= d.startDate, {
    message: 'End date must be on or after start date.',
    path: ['endDate'],
  });

export const createStaffDocumentSchema = z
  .object({
    documentType: z.string().trim().min(2, 'Document type is required.').max(80),
    title: z.string().trim().min(2, 'Document title is required.').max(150),
    referenceNumber: optionalNullableString(80),
    issuedDate: optionalNullableDate('Issued date'),
    expiryDate: optionalNullableDate('Expiry date'),
    status: z.enum(['VALID', 'EXPIRING_SOON', 'EXPIRED', 'ARCHIVED']).default('VALID'),
    notes: optionalNullableString(1000),
  })
  .refine((d) => !d.expiryDate || !d.issuedDate || d.expiryDate >= d.issuedDate, {
    message: 'Expiry date must be on or after issued date.',
    path: ['expiryDate'],
  });

export const updateStaffDocumentSchema = z
  .object({
    documentType: z.string().trim().min(2).max(80).optional(),
    title: z.string().trim().min(2).max(150).optional(),
    referenceNumber: optionalNullableString(80),
    issuedDate: optionalNullableDate('Issued date'),
    expiryDate: optionalNullableDate('Expiry date'),
    status: z.enum(['VALID', 'EXPIRING_SOON', 'EXPIRED', 'ARCHIVED']).optional(),
    notes: optionalNullableString(1000),
  })
  .refine((d) => !d.expiryDate || !d.issuedDate || d.expiryDate >= d.issuedDate, {
    message: 'Expiry date must be on or after issued date.',
    path: ['expiryDate'],
  });

