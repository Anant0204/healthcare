import { z } from 'zod';
import { optionalNullableString } from './common.js';

export const MAINTENANCE_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
export const MAINTENANCE_STATUSES = ['OPEN', 'IN_PROGRESS', 'COMPLETED'];

export const maintenanceIdParamSchema = z.object({
  id: z.string().uuid('Invalid maintenance request ID.'),
});

export const listMaintenanceQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  status: z.enum(MAINTENANCE_STATUSES).optional(),
});

export const createMaintenanceSchema = z.object({
  title: z.string().trim().min(2, 'Title is required.').max(150),
  location: optionalNullableString(150),
  description: z.string().trim().min(3, 'Description is required.').max(3000),
  priority: z.enum(MAINTENANCE_PRIORITIES).default('MEDIUM'),
});

export const updateMaintenanceSchema = z
  .object({
    status: z.enum(MAINTENANCE_STATUSES).optional(),
    priority: z.enum(MAINTENANCE_PRIORITIES).optional(),
    completionNotes: optionalNullableString(2000),
  })
  .refine(
    (d) =>
      d.status !== 'COMPLETED' ||
      (typeof d.completionNotes === 'string' && d.completionNotes.trim().length >= 3),
    {
      message: 'Completion notes (at least 3 characters) are required when completing a request.',
      path: ['completionNotes'],
    }
  );
