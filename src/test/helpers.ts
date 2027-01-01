import type { Role } from '../generated/prisma/client.js';
import { signToken } from '../lib/jwt.js';
import { hashPassword } from '../lib/password.js';
import { prisma } from '../lib/prisma.js';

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
