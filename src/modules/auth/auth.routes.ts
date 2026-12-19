import { Router } from 'express';

import { requireAuth } from '../../middleware/auth.js';
import { loginLimiter, sensitiveLimiter } from '../../middleware/rate-limit.js';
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
authRouter.post('/login', loginLimiter, validateBody(loginSchema), login);
authRouter.get('/me', requireAuth, me);
authRouter.post(
  '/forgot-password',
  sensitiveLimiter,
  validateBody(forgotPasswordSchema),
  forgotPassword,
);
authRouter.post(
  '/reset-password',
  validateBody(resetPasswordSchema),
  resetPassword,
);
