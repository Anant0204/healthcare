import { z } from 'zod';

const optionalDateString = (label) =>
  z
    .string()
    .trim()
    .optional()
    .transform((v) => (v === '' ? undefined : v))
    .refine((v) => {
      if (v === undefined) return true;
      return !Number.isNaN(Date.parse(v));
    }, `${label} must be a valid date.`);

export const reportKeyParamSchema = z.object({
  reportKey: z
    .string()
    .trim()
    .min(2, 'Report key is required.')
    .max(64),
});

export const reportQuerySchema = z
  .object({
    reportKey: z.string().trim().min(2).max(64).optional(),
    page: z.coerce.number().int().min(1).max(1000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z
      .string()
      .trim()
      .max(120)
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    dateFrom: optionalDateString('Date from'),
    dateTo: optionalDateString('Date to'),
    status: z
      .string()
      .trim()
      .max(50)
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    category: z
      .string()
      .trim()
      .max(100)
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    staffId: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v === '' ? undefined : v))
      .refine((v) => v === undefined || z.string().uuid().safeParse(v).success, 'Invalid staff ID.'),
    serviceUserId: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v === '' ? undefined : v))
      .refine(
        (v) => v === undefined || z.string().uuid().safeParse(v).success,
        'Invalid service user ID.'
      ),
    isPrn: z
      .enum(['true', 'false', ''])
      .optional()
      .transform((v) => (v === '' || v === undefined ? undefined : v === 'true')),
  })
  .refine(
    (data) => {
      if (!data.dateFrom || !data.dateTo) return true;
      return new Date(data.dateFrom) <= new Date(data.dateTo);
    },
    { message: 'Date from must be on or before Date to.', path: ['dateTo'] }
  );

const isoDaySchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format.')
  .refine((v) => {
    const [y, m, d] = v.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }, 'Invalid calendar date.');

export const fluidIntakeQuerySchema = z.object({
  serviceUserId: z.string().trim().uuid('Valid service user ID is required.'),
  from: isoDaySchema.optional(),
  to: isoDaySchema.optional(),
});

