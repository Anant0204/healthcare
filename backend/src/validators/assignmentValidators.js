import { z } from 'zod';

export const listAssignmentsQuerySchema = z.object({
  serviceUserId: z.string().uuid('Invalid service user ID.').optional(),
  userId: z.string().uuid('Invalid user ID.').optional(),
  activeOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

export const createAssignmentSchema = z.object({
  serviceUserId: z.string().uuid('Valid service user ID is required.'),
  userId: z.string().uuid('Valid worker user ID is required.'),
});

export const assignmentIdParamSchema = z.object({
  id: z.string().uuid('Invalid assignment ID.'),
});

