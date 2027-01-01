import request from 'supertest';

import { app } from '../app.js';
import type { Role } from '../generated/prisma/client.js';
import { signToken } from '../lib/jwt.js';
import { hashPassword } from '../lib/password.js';
import { prisma } from '../lib/prisma.js';

export const DEALER_TEST_SETTLEMENT_CODE = 'UA_TEST_0601';

export async function createUser(email: string, role: Role = 'USER') {
  const user = await prisma.user.create({
    data: {
      email,
      name: 'Test',
      passwordHash: await hashPassword('secret123'),
      role,
    },
  });
  const token = await signToken({ userId: user.id, role: user.role });
  return { user, token };
}

export async function createSettlement(code: string, name: string) {
  return prisma.settlement.upsert({
    where: { code },
    update: {},
    create: {
      code,
      name,
      type: 'CITY',
      oblast: null,
      raion: null,
      hromada: null,
    },
  });
}

export async function createDealer(
  userId: number,
  status: 'PENDING' | 'VERIFIED',
  name = 'Review Dealer',
) {
  return prisma.dealer.create({
    data: {
      name,
      settlementCode: DEALER_TEST_SETTLEMENT_CODE,
      brands: ['BMW'],
      status,
      verifiedAt: status === 'VERIFIED' ? new Date() : null,
      userId,
    },
  });
}

export async function leaveReview(
  dealerId: number,
  token: string,
  rating: number,
) {
  return request(app)
    .post(`/api/v1/dealers/${dealerId}/reviews`)
    .set('Authorization', `Bearer ${token}`)
    .send({ rating });
}
