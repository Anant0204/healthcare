import { z } from 'zod';

const messageBodySchema = z
  .string()
  .trim()
  .min(1, 'Message cannot be empty.')
  .max(2000, 'Message must be 2000 characters or fewer.');

export const listForumTopicsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const createForumTopicSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters.')
    .max(150, 'Title must be 150 characters or fewer.'),
  body: messageBodySchema,
  allowedDepartments: z
    .array(z.string().trim().min(1).max(100))
    .max(50)
    .optional()
    .default([])
    .transform((arr) => [...new Set(arr)]),
});

export const forumTopicParamSchema = z.object({
  id: z.string().uuid('Invalid topic ID.'),
});

export const listForumMessagesQuerySchema = z.object({
  before: z.string().uuid('Invalid message ID.').optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const createForumMessageSchema = z.object({
  body: messageBodySchema,
});

export const forumMessageParamSchema = z.object({
  id: z.string().uuid('Invalid message ID.'),
});
