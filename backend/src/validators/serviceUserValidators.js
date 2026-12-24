import { z } from 'zod';

const REFERENCE_CODE_REGEX = /^[A-Z0-9-]{3,32}$/;
const UK_POSTCODE_REGEX = /^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/i;
const PHONE_REGEX = /^[+\d\s()-]{7,20}$/;

function normalizeUkPostcode(raw) {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (cleaned.length < 5) return cleaned;
  return `${cleaned.slice(0, -3)} ${cleaned.slice(-3)}`;
}

const optionalTrimmedString = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v === '' || v === undefined ? null : v));

const dateOfBirthSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be in YYYY-MM-DD format.')
  .refine((val) => {
    const parsed = new Date(`${val}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime())) return false;
    if (parsed.toISOString().slice(0, 10) !== val) return false;
    const minDate = new Date('1900-01-01T00:00:00.000Z');
    const today = new Date();
    today.setUTCHours(23, 59, 59, 999);
    return parsed >= minDate && parsed <= today;
  }, 'Date of birth must be a valid past date (from 1900-01-01 onward).')
  .transform((val) => new Date(`${val}T00:00:00.000Z`));

const optionalEmailSchema = z
  .union([z.literal(''), z.null(), z.string().trim().email('Please enter a valid email address.').toLowerCase()])
  .optional()
  .transform((v) => (v === '' || v === undefined ? null : v));

const optionalPhoneSchema = z
  .union([
    z.literal(''),
    z.null(),
    z.string().trim().regex(PHONE_REGEX, 'Phone number must be 7–20 valid characters.'),
  ])
  .optional()
  .transform((v) => (v === '' || v === undefined ? null : v));

const nhsNumberSchema = z
  .union([
    z.literal(''),
    z.null(),
    z
      .string()
      .transform((v) => v.replace(/[\s-]/g, ''))
      .refine((v) => v === '' || /^\d{10}$/.test(v), 'NHS number must be 10 digits.'),
  ])
  .optional()
  .transform((v) => v || null);

export const listServiceUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  search: z.string().trim().max(100).optional().default(''),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']).optional(),
});

export const serviceUserIdParamSchema = z.object({
  id: z.string().uuid('Invalid service user ID.'),
});

export const createServiceUserSchema = z.object({
  referenceCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      REFERENCE_CODE_REGEX,
      'Reference code must be 3–32 characters using letters, numbers, or hyphens.'
    ),
  firstName: z.string().trim().min(1, 'First name is required.').max(80),
  lastName: z.string().trim().min(1, 'Last name is required.').max(80),
  preferredName: optionalTrimmedString(80),
  dateOfBirth: dateOfBirthSchema,
  gender: optionalTrimmedString(40),
  phone: optionalPhoneSchema,
  email: optionalEmailSchema,
  addressLine1: z.string().trim().min(1, 'Address line 1 is required.').max(150),
  addressLine2: optionalTrimmedString(150),
  city: z.string().trim().min(1, 'City/Town is required.').max(80),
  county: optionalTrimmedString(80),
  postcode: z
    .string()
    .trim()
    .regex(UK_POSTCODE_REGEX, 'Please enter a valid UK postcode (e.g. SW1A 1AA).')
    .transform(normalizeUkPostcode),
  emergencyContactName: z.string().trim().min(1, 'Emergency contact name is required.').max(120),
  emergencyContactPhone: z
    .string()
    .trim()
    .regex(PHONE_REGEX, 'Emergency contact phone must be 7–20 valid characters.'),
  emergencyContactRel: z.string().trim().min(1, 'Emergency contact relationship is required.').max(80),
  nhsNumber: nhsNumberSchema,
  doctorName: optionalTrimmedString(150),
  doctorPhone: optionalPhoneSchema,
  dentistName: optionalTrimmedString(150),
  dentistPhone: optionalPhoneSchema,
  opticianName: optionalTrimmedString(150),
  opticianPhone: optionalPhoneSchema,
  localAuthorityName: optionalTrimmedString(150),
  localAuthorityPhone: optionalPhoneSchema,
  socialWorkerName: optionalTrimmedString(150),
  socialWorkerPhone: optionalPhoneSchema,
});

export const updateServiceUserSchema = createServiceUserSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field must be provided to update.' }
);

export const updateServiceUserStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']),
});

export const diagnosisIdParamSchema = z.object({
  id: z.string().uuid('Invalid service user ID.'),
  diagnosisId: z.string().uuid('Invalid diagnosis ID.'),
});

const optionalDiagnosisDateSchema = z
  .union([
    z.literal(''),
    z.null(),
    z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Diagnosed date must be in YYYY-MM-DD format.')
      .refine((val) => {
        const parsed = new Date(`${val}T00:00:00.000Z`);
        return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === val;
      }, 'Diagnosed date must be a valid calendar date.')
      .transform((val) => new Date(`${val}T00:00:00.000Z`)),
  ])
  .optional()
  .transform((v) => (v === '' || v === undefined ? null : v));

export const createDiagnosisSchema = z.object({
  condition: z.string().trim().min(2, 'Condition is required.').max(200),
  diagnosedOn: optionalDiagnosisDateSchema,
  status: z.enum(['ACTIVE', 'RESOLVED']).default('ACTIVE'),
  notes: optionalTrimmedString(2000),
});

export const updateDiagnosisSchema = z
  .object({
    condition: z.string().trim().min(2, 'Condition must be at least 2 characters.').max(200).optional(),
    diagnosedOn: optionalDiagnosisDateSchema,
    status: z.enum(['ACTIVE', 'RESOLVED']).optional(),
    notes: optionalTrimmedString(2000),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update.',
  });

