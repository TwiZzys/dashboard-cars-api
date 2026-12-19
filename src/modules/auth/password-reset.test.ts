import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { app } from '../../app.js';
import { hashPassword } from '../../lib/password.js';
import { prisma } from '../../lib/prisma.js';
import { generateToken, hashToken } from '../../lib/tokens.js';

async function resetDb() {
  await prisma.listingReport.deleteMany();
  await prisma.listingImage.deleteMany();
  await prisma.listing.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.user.deleteMany();
}

async function createUser(email: string, password: string) {
  return prisma.user.create({
    data: {
      email,
      name: 'Test',
      passwordHash: await hashPassword(password),
    },
  });
}

async function createResetToken(userId: number, minutesValid = 30) {
  const token = generateToken();
  await prisma.passwordResetToken.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + minutesValid * 60_000),
    },
  });
  return token;
}

describe('скидання пароля', () => {
  beforeEach(resetDb);

  it('однаковий 202 для існуючого і неіснуючого email', async () => {
    await createUser('a@test.com', 'secret123');

    const exists = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'a@test.com' });
    const missing = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'nobody@test.com' });

    expect(exists.status).toBe(202);
    expect(missing.status).toBe(202);
    expect(exists.body).toEqual(missing.body);
  });

  it('токен одноразовий і міняє пароль', async () => {
    const user = await createUser('b@test.com', 'secret123');
    const token = await createResetToken(user.id);

    const first = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token, password: 'fourth123' });
    const second = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token, password: 'other123' });

    expect(first.status).toBe(200);
    expect(second.status).toBe(400);
  });

  it('прострочений токен не працює', async () => {
    const user = await createUser('c@test.com', 'secret123');
    const token = await createResetToken(user.id, -1);

    const res = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token, password: 'fourth123' });

    expect(res.status).toBe(400);
  });

  it('старий JWT відкликається після зміни пароля', async () => {
    const user = await createUser('d@test.com', 'secret123');

    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'd@test.com', password: 'secret123' });
    const oldToken = login.body.token as string;

    // чекаємо секунду: токен і зміна пароля мають різні секунди iat
    await new Promise((r) => setTimeout(r, 1100));

    const token = await createResetToken(user.id);
    await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token, password: 'fourth123' });

    const me = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${oldToken}`);

    expect(me.status).toBe(401);
    expect(me.body.message).toBe('Token revoked, please log in again');
  });
});
