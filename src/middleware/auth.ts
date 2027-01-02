import type { NextFunction, Request, Response } from 'express';

import { HttpError } from '../lib/http-error.js';
import { verifyToken } from '../lib/jwt.js';
import { prisma } from '../lib/prisma.js';

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  const header = req.headers.authorization;

  if (!header?.startsWith('Bearer ')) {
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
  }

  const payload = await verifyToken(header.slice('Bearer '.length)).catch(
    () => null,
  );

  if (!payload) {
    throw new HttpError(401, 'Invalid or expired token', 'TOKEN_INVALID');
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { passwordChangedAt: true, role: true },
  });

  if (!user) {
    throw new HttpError(401, 'User no longer exists', 'USER_NOT_FOUND');
  }

  // токен, виданий до зміни пароля (або в ту ж секунду), відхиляємо
  if (
    user.passwordChangedAt &&
    payload.issuedAt <= Math.floor(user.passwordChangedAt.getTime() / 1000)
  ) {
    throw new HttpError(
      401,
      'Token revoked, please log in again',
      'TOKEN_REVOKED',
    );
  }

  // роль беремо з бази, а не з токена: зміна ролі діє одразу
  req.user = { ...payload, role: user.role };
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
