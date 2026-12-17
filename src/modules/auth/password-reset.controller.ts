import type { Request, Response } from 'express';

import type {
  ForgotPasswordInput,
  ResetPasswordInput,
} from './auth.schemas.js';
import {
  confirmPasswordReset,
  requestPasswordReset,
} from './password-reset.service.js';

export async function forgotPassword(req: Request, res: Response) {
  await requestPasswordReset(req.body as ForgotPasswordInput);
  // 202: запит прийнято, лист можливо відправлено
  res.status(202).json({
    message: 'If this email is registered, a reset link has been sent',
  });
}

export async function resetPassword(req: Request, res: Response) {
  await confirmPasswordReset(req.body as ResetPasswordInput);
  res.json({ message: 'Password has been reset' });
}
