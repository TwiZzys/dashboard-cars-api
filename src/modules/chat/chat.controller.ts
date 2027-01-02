import type { Request, Response } from 'express';

import { HttpError } from '../../lib/http-error.js';
import { listingParamsSchema } from '../listings/listings.schemas.js';
import {
  chatParamsSchema,
  createMessageSchema,
  listChatQuerySchema,
  reportMessageSchema,
} from './chat.schemas.js';
import {
  countUnreadMessages,
  getOrCreateConversation,
  listConversations,
  listMessages,
  markRead,
  reportMessage,
  sendMessage,
} from './chat.service.js';

export async function createConversation(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
  }

  const { id } = listingParamsSchema.parse(req.params);
  const conversation = await getOrCreateConversation(id, req.user.userId);
  res.status(201).json({ conversation });
}

export async function getConversations(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
  }

  const query = listChatQuerySchema.parse(req.query);
  const result = await listConversations(req.user.userId, query);
  res.json(result);
}

export async function getMessages(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
  }

  const { id } = chatParamsSchema.parse(req.params);
  const query = listChatQuerySchema.parse(req.query);
  const result = await listMessages(id, req.user.userId, query);
  res.json(result);
}

export async function postMessage(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
  }

  const { id } = chatParamsSchema.parse(req.params);
  const { text } = createMessageSchema.parse(req.body);
  const message = await sendMessage(id, req.user.userId, text);
  res.status(201).json({ message });
}

export async function readMessages(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
  }

  const { id } = chatParamsSchema.parse(req.params);
  await markRead(id, req.user.userId);
  res.status(204).send();
}

export async function reportChatMessage(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
  }

  const { id } = chatParamsSchema.parse(req.params);
  const { reason } = reportMessageSchema.parse(req.body);
  const report = await reportMessage(id, req.user.userId, reason);
  res.status(201).json({ report });
}

export async function getUnreadCount(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
  }

  const count = await countUnreadMessages(req.user.userId);
  res.json({ count });
}
