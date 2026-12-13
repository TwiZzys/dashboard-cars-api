import type { Request, Response } from 'express';

import type { LoginInput, RegisterInput } from './auth.schemas.js';
import { loginUser, registerUser } from './auth.service.js';

export async function register(req: Request, res: Response) {
  const user = await registerUser(req.body as RegisterInput);
  res.status(201).json({ user });
}

export async function login(req: Request, res: Response) {
  const result = await loginUser(req.body as LoginInput);
  res.json(result);
}
