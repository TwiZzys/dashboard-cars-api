import { Router } from 'express';

import { requireAuth } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { login, me, register } from './auth.controller.js';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from './auth.schemas.js';
import { forgotPassword, resetPassword } from './password-reset.controller.js';

export const authRouter = Router();

authRouter.post('/register', validateBody(registerSchema), register);
authRouter.post('/login', validateBody(loginSchema), login);
authRouter.get('/me', requireAuth, me);
authRouter.post(
  '/forgot-password',
  validateBody(forgotPasswordSchema),
  forgotPassword,
);
authRouter.post(
  '/reset-password',
  validateBody(resetPasswordSchema),
  resetPassword,
);
