import { jwtVerify, SignJWT } from 'jose';

import { env } from '../config/env.js';
import type { Role } from '../generated/prisma/client.js';

const secret = new TextEncoder().encode(env.JWT_SECRET);

// Дані, які ми кладемо в токен при видачі
export type SignTokenInput = {
  userId: number;
  role: Role;
};

// Дані, які повертаємо після перевірки токена
export type TokenPayload = SignTokenInput & {
  issuedAt: number;
};

export function signToken({ userId, role }: SignTokenInput): Promise<string> {
  return new SignJWT({ role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(userId))
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(secret);
}

export async function verifyToken(token: string): Promise<TokenPayload> {
  const { payload } = await jwtVerify(token, secret, {
    algorithms: ['HS256'],
  });

  return {
    userId: Number(payload.sub),
    role: payload.role as Role,
    issuedAt: payload.iat as number,
  };
}
