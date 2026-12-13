import type { Request, Response } from 'express';

import type { RegisterInput } from './auth.schemas.js';
import { registerUser } from './auth.service.js';

export async function register(req: Request, res: Response) {
  const user = await registerUser(req.body as RegisterInput);
  res.status(201).json({ user });
}
