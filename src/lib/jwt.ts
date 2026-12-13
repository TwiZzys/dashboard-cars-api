import { jwtVerify, SignJWT } from 'jose';

import { env } from '../config/env.js';
import type { Role } from '../generated/prisma/client.js';

const secret = new TextEncoder().encode(env.JWT_SECRET);

export type TokenPayload = {
  userId: number;
  role: Role;
};

export function signToken({ userId, role }: TokenPayload): Promise<string> {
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
  };
}
