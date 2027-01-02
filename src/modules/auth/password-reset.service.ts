import { env } from '../../config/env.js';
import { HttpError } from '../../lib/http-error.js';
import { sendPasswordResetEmail } from '../../lib/mailer.js';
import { hashPassword } from '../../lib/password.js';
import { prisma } from '../../lib/prisma.js';
import { generateToken, hashToken } from '../../lib/tokens.js';
import type {
  ForgotPasswordInput,
  ResetPasswordInput,
} from './auth.schemas.js';

const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

export async function requestPasswordReset(input: ForgotPasswordInput) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
  });

  // користувача немає: нічого не робимо, але відповідь та сама
  if (!user) return;

  const token = generateToken();

  // старі непрочитані токени цього користувача стають недійсними
  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({
      where: { userId: user.id, usedAt: null },
    }),
    prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
      },
    }),
  ]);

  const link = `${env.APP_URL}/reset-password?token=${token}`;

  // не чекаємо відправки: інакше час відповіді видає, що користувач існує
  sendPasswordResetEmail(user.email, link).catch((err) =>
    console.error('Failed to send password reset email:', err),
  );
}

export async function confirmPasswordReset(input: ResetPasswordInput) {
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(input.token) },
  });

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    throw new HttpError(400, 'Invalid or expired token', 'RESET_TOKEN_INVALID');
  }

  // атомарно позначаємо токен використаним; якщо його вже забрали, count = 0
  const claimed = await prisma.passwordResetToken.updateMany({
    where: { id: record.id, usedAt: null },
    data: { usedAt: new Date() },
  });

  if (claimed.count === 0) {
    throw new HttpError(400, 'Invalid or expired token', 'RESET_TOKEN_INVALID');
  }

  const passwordHash = await hashPassword(input.password);

  await prisma.user.update({
    where: { id: record.userId },
    data: { passwordHash, passwordChangedAt: new Date() },
  });
}
