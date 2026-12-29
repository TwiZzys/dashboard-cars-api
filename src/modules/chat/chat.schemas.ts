import { z } from 'zod';

import { ReportReason } from '../../generated/prisma/client.js';
import { pageQuerySchema } from '../listings/listings.schemas.js';

export const createMessageSchema = z.object({
  text: z.string().trim().min(1).max(2000),
});

export type CreateMessageInput = z.infer<typeof createMessageSchema>;

export const chatParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const listChatQuerySchema = pageQuerySchema;

export type ListChatQuery = z.infer<typeof listChatQuerySchema>;

export const reportMessageSchema = z.object({
  reason: z.enum(ReportReason),
});

export type ReportMessageInput = z.infer<typeof reportMessageSchema>;
