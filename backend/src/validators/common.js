import { z } from 'zod';

export const passwordSchema = z
  .string()
  .regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{12,}$/,
    'Password must be at least 12 characters and include uppercase, lowercase, and a number.'
  );

export const dateOnlySchema = (label) =>
  z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, `${label} must be in YYYY-MM-DD format.`)
    .refine((val) => {
      const parsed = new Date(`${val}T00:00:00.000Z`);
      return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === val;
    }, `${label} must be a valid calendar date.`)
    .transform((val) => new Date(`${val}T00:00:00.000Z`));

export const optionalNullableDate = (label) =>
  z
    .union([dateOnlySchema(label), z.literal(''), z.null()])
    .optional()
    .transform((v) => {
      if (v === undefined) return undefined;
      if (v === '' || v === null) return null;
      return v;
    });

export const optionalNullableString = (maxLen) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .optional()
    .nullable()
    .transform((v) => {
      if (v === undefined) return undefined;
      if (v === '' || v === null) return null;
      return v;
    });

export const optionalExpectedUpdatedAt = z
  .union([z.string().datetime(), z.date()])
  .optional()
  .transform((v) => (v === undefined ? undefined : v instanceof Date ? v : new Date(v)));

export function hasAnyMutableField(data, excludeKeys = []) {
  return Object.entries(data).some(
    ([key, value]) => !excludeKeys.includes(key) && value !== undefined
  );
}
