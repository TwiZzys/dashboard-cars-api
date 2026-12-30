import { Router } from 'express';

import { requireAuth } from '../../middleware/auth.js';
import { messageLimiter } from '../../middleware/rate-limit.js';
import { validateBody } from '../../middleware/validate.js';
import {
  createConversation,
  getConversations,
  getMessages,
  getUnreadCount,
  postMessage,
  readMessages,
  reportChatMessage,
} from './chat.controller.js';
import { createMessageSchema, reportMessageSchema } from './chat.schemas.js';

export const chatRouter = Router();

chatRouter.post('/listings/:id/conversations', requireAuth, createConversation);
chatRouter.get('/conversations', requireAuth, getConversations);
chatRouter.get('/conversations/unread-count', requireAuth, getUnreadCount);
chatRouter.get('/conversations/:id/messages', requireAuth, getMessages);
chatRouter.post(
  '/conversations/:id/messages',
  requireAuth,
  messageLimiter,
  validateBody(createMessageSchema),
  postMessage,
);
chatRouter.patch('/conversations/:id/read', requireAuth, readMessages);
chatRouter.post(
  '/messages/:id/report',
  requireAuth,
  validateBody(reportMessageSchema),
  reportChatMessage,
);
