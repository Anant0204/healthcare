import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: z.string().optional(),
  JWT_ACCESS_SECRET: z.string().min(16).optional(),
  JWT_REFRESH_SECRET: z.string().min(16).optional(),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  DEMO_LOGIN_ENABLED: z
    .enum(['true', 'false'])
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
  DEMO_READ_ONLY: z
    .enum(['true', 'false'])
    .optional()
    .default('true')
    .transform((v) => v === 'true'),
  DEMO_ADMIN_EMAIL: z.string().trim().email().toLowerCase().optional(),
  DEMO_CARE_MANAGER_EMAIL: z.string().trim().email().toLowerCase().optional(),
  DEMO_NURSE_EMAIL: z.string().trim().email().toLowerCase().optional(),
  DEMO_CARE_WORKER_EMAIL: z.string().trim().email().toLowerCase().optional(),
  CLOUDINARY_CLOUD_NAME: z.string().trim().optional(),
  CLOUDINARY_API_KEY: z.string().trim().optional(),
  CLOUDINARY_API_SECRET: z.string().trim().optional(),
  CLOUDINARY_FOLDER_ROOT: z.string().trim().default('beaumont-connect'),
  UPLOAD_MAX_FILE_MB: z.coerce.number().int().positive().default(10),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

if (parsed.data.NODE_ENV === 'production') {
  if (!parsed.data.JWT_ACCESS_SECRET || !parsed.data.JWT_REFRESH_SECRET) {
    console.error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET are required in production.');
    process.exit(1);
  }
  if (parsed.data.JWT_ACCESS_SECRET.length < 32 || parsed.data.JWT_REFRESH_SECRET.length < 32) {
    console.error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be at least 32 characters in production.');
    process.exit(1);
  }
  if (parsed.data.JWT_ACCESS_SECRET === parsed.data.JWT_REFRESH_SECRET) {
    console.error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct in production.');
    process.exit(1);
  }
}

const envData = {
  ...parsed.data,
  DEMO_READ_ONLY: parsed.data.NODE_ENV === 'test' ? true : parsed.data.DEMO_READ_ONLY,
};

export const env = envData;
