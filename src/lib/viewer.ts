import type { Request } from 'express';
import { z } from 'zod';

const visitorIdSchema = z.uuid();

export const getViewer = (req: Request): string | null => {
  if (req.user) {
    return `user:${req.user.userId}`;
  }

  const xVisitorId = req.get('X-Visitor-Id');
  const parsed = visitorIdSchema.safeParse(xVisitorId);

  if (parsed.success) {
    return `guest:${parsed.data}`;
  }

  return null;
};
