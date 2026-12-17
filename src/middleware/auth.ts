import type { NextFunction, Request, Response } from 'express';

import { HttpError } from '../lib/http-error.js';
import { verifyToken } from '../lib/jwt.js';

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  const header = req.headers.authorization;

  if (!header?.startsWith('Bearer ')) {
    throw new HttpError(401, 'Authentication required');
  }

  try {
    req.user = await verifyToken(header.slice('Bearer '.length));
  } catch {
    throw new HttpError(401, 'Invalid or expired token');
  }

  next();
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  const header = req.headers.authorization;

  if (header?.startsWith('Bearer ')) {
    try {
      req.user = await verifyToken(header.slice('Bearer '.length));
    } catch {
      // поганий або прострочений токен для публічного роуту ігноруємо:
      // відвідувач просто буде вважатись гостем
    }
  }

  next();
}
