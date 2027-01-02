import type { Request, Response } from 'express';

import { HttpError } from '../../lib/http-error.js';
import type { LoginInput, RegisterInput } from './auth.schemas.js';
import { getCurrentUser, loginUser, registerUser } from './auth.service.js';

export async function register(req: Request, res: Response) {
  const user = await registerUser(req.body as RegisterInput);
  res.status(201).json({ user });
}

export async function login(req: Request, res: Response) {
  const result = await loginUser(req.body as LoginInput);
  res.json(result);
}

export async function me(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
  }

  const user = await getCurrentUser(req.user.userId);
  res.json({ user });
}
