import { z } from 'zod';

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

const optionalNullableString = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v === '' || v === undefined ? null : v));

const MAR_OUTCOMES = [
  'ADMINISTERED',
  'REFUSED',
  'OMITTED',
  'SELF_ADMINISTERED',
  'UNAVAILABLE',
  'OTHER',
];

export const listMedicationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  serviceUserId: z.string().uuid().optional(),
  status: z.enum(['ACTIVE', 'ON_HOLD', 'DISCONTINUED']).optional(),
  search: z.string().trim().max(100).optional().default(''),
});

export const listAdministrationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(10),
  serviceUserId: z.string().uuid().optional(),
  medicationRecordId: z.string().uuid().optional(),
  outcome: z.enum(MAR_OUTCOMES).optional(),
  from: z
    .string()
    .trim()
    .refine((v) => v === '' || !Number.isNaN(Date.parse(v)), 'Invalid from date.')
    .optional(),
  to: z
    .string()
    .trim()
    .refine((v) => v === '' || !Number.isNaN(Date.parse(v)), 'Invalid to date.')
    .optional(),
  dateFrom: z
    .string()
    .trim()
    .refine((v) => v === '' || !Number.isNaN(Date.parse(v)), 'Invalid dateFrom.')
    .optional(),
  dateTo: z
    .string()
    .trim()
    .refine((v) => v === '' || !Number.isNaN(Date.parse(v)), 'Invalid dateTo.')
    .optional(),
});

export const medicationIdParamSchema = z.object({
  id: z.string().uuid('Invalid medication record ID.'),
});

export const administrationIdParamSchema = z.object({
  adminId: z.string().uuid('Invalid administration ID.'),
});

export const createMedicationSchema = z
  .object({
    serviceUserId: z.string().uuid('Valid service user is required.'),
    medicationName: z.string().trim().min(2, 'Medication name is required.').max(150),
    dose: z.string().trim().min(1, 'Dose is required.').max(80),
    route: z.string().trim().min(1, 'Route is required.').max(80),
    frequency: z.string().trim().min(1, 'Frequency is required.').max(100),
    instructions: optionalNullableString(1000),
    isPrn: z.boolean().optional().default(false),
    prnIndication: optionalNullableString(500),
    scheduledTimes: z.array(z.string().trim().min(1).max(20)).optional().nullable(),
    startDate: dateOnlySchema('Start date'),
    endDate: z
      .union([z.literal(''), z.null(), dateOnlySchema('End date')])
      .optional()
      .transform((v) => (v === '' || v === undefined ? null : v)),
  })
  .refine((d) => !d.endDate || d.endDate >= d.startDate, {
    message: 'End date must be on or after start date.',
    path: ['endDate'],
  })
  .refine((d) => !d.isPrn || Boolean(d.prnIndication), {
    message: 'PRN indication is required for PRN medications.',
    path: ['prnIndication'],
  });

export const updateMedicationStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'ON_HOLD', 'DISCONTINUED']),
});

export const createAdministrationSchema = z
  .object({
    scheduledFor: z
      .union([
        z.literal(''),
        z.null(),
        z
          .string()
          .trim()
          .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid scheduled date/time.'),
      ])
      .optional()
      .transform((v) => (v === '' || v === undefined || v === null ? null : new Date(v))),
    administeredAt: z
      .string()
      .trim()
      .refine((v) => !Number.isNaN(new Date(v).getTime()), 'Valid administration date/time is required.')
      .transform((v) => new Date(v)),
    outcome: z.enum(MAR_OUTCOMES),
    outcomeReason: optionalNullableString(1000),
    prnReason: optionalNullableString(1000),
    escalationRequired: z.boolean().optional().default(false),
    escalationNotes: optionalNullableString(1000),
    witnessedById: z
      .union([z.literal(''), z.null(), z.string().uuid()])
      .optional()
      .transform((v) => (v === '' || v === undefined ? null : v)),
  })
  .refine(
    (d) => {
      if (['REFUSED', 'OMITTED', 'UNAVAILABLE', 'OTHER'].includes(d.outcome)) {
        return Boolean(d.outcomeReason);
      }
      return true;
    },
    {
      message: 'A reason is required when medication is refused, omitted, unavailable, or other.',
      path: ['outcomeReason'],
    }
  );

export const createAdministrationCorrectionSchema = z
  .object({
    outcome: z.enum(MAR_OUTCOMES),
    outcomeReason: optionalNullableString(1000),
    prnReason: optionalNullableString(1000),
    escalationRequired: z.boolean().optional(),
    escalationNotes: optionalNullableString(1000),
    correctionReason: z.string().trim().min(5, 'Correction reason (5+ chars) is required.').max(1000),
  })
  .refine(
    (d) => {
      if (['REFUSED', 'OMITTED', 'UNAVAILABLE', 'OTHER'].includes(d.outcome)) {
        return Boolean(d.outcomeReason);
      }
      return true;
    },
    {
      message: 'A reason is required for refused, omitted, unavailable, or other outcome.',
      path: ['outcomeReason'],
    }
  );

export const createStockCountSchema = z
  .object({
    quantityCounted: z.coerce.number().int().min(0, 'Quantity counted must be 0 or greater.'),
    quantityExpected: z
      .union([z.literal(''), z.null(), z.coerce.number().int().min(0, 'Expected quantity must be 0 or greater.')])
      .optional()
      .transform((v) => (v === '' || v === undefined ? null : v)),
    discrepancyNote: optionalNullableString(1000),
    nextCountDue: dateOnlySchema('Next count due date'),
    countedAt: z
      .string()
      .trim()
      .refine((v) => v === '' || !Number.isNaN(new Date(v).getTime()), 'Valid counted date/time is required.')
      .optional()
      .transform((v) => (v ? new Date(v) : new Date())),
  })
  .refine(
    (d) => {
      if (d.quantityExpected !== null && d.quantityExpected !== undefined && d.quantityCounted !== d.quantityExpected) {
        return Boolean(d.discrepancyNote);
      }
      return true;
    },
    {
      message: 'Discrepancy note is required when counted quantity differs from expected quantity.',
      path: ['discrepancyNote'],
    }
  );

export const createMedicationReviewSchema = z.object({
  outcome: z.enum(['CONTINUE', 'CHANGE', 'STOP']),
  notes: z.string().trim().min(3, 'Review notes must be at least 3 characters.').max(2000),
  nextReviewDate: z
    .union([z.literal(''), z.null(), dateOnlySchema('Next review date')])
    .optional()
    .transform((v) => (v === '' || v === undefined ? null : v)),
  reviewedAt: z
    .string()
    .trim()
    .refine((v) => v === '' || !Number.isNaN(new Date(v).getTime()), 'Valid review date/time is required.')
    .optional()
    .transform((v) => (v ? new Date(v) : new Date())),
});

