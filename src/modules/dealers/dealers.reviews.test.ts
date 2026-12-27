import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { app } from '../../app.js';
import type { Role } from '../../generated/prisma/client.js';
import { signToken } from '../../lib/jwt.js';
import { hashPassword } from '../../lib/password.js';
import { prisma } from '../../lib/prisma.js';

const TEST_SETTLEMENT_CODE = 'UA_TEST_0601';

async function resetAll() {
  await prisma.dealerReview.deleteMany();
  await prisma.listingReport.deleteMany();
  await prisma.listingImage.deleteMany();
  await prisma.listing.deleteMany();
  await prisma.dealer.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.user.deleteMany();
  await prisma.settlement.deleteMany({
    where: { code: TEST_SETTLEMENT_CODE },
  });
  await prisma.settlement.create({
    data: {
      code: TEST_SETTLEMENT_CODE,
      name: 'Тестове відгуки',
      type: 'CITY',
      oblast: null,
      raion: null,
      hromada: null,
    },
  });
}

async function createUser(email: string, role: Role = 'USER') {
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

async function createDealer(userId: number, status: 'PENDING' | 'VERIFIED') {
  return prisma.dealer.create({
    data: {
      name: 'Review Dealer',
      settlementCode: TEST_SETTLEMENT_CODE,
      brands: ['BMW'],
      status,
      verifiedAt: status === 'VERIFIED' ? new Date() : null,
      userId,
    },
  });
}

describe('відгуки салону', () => {
  beforeEach(resetAll);

  it('відгук від звичайного користувача створюється (201)', async () => {
    const owner = await createUser('rev-owner1@test.com');
    const author = await createUser('rev-author1@test.com');
    const dealer = await createDealer(owner.user.id, 'VERIFIED');

    const res = await request(app)
      .post(`/api/v1/dealers/${dealer.id}/reviews`)
      .set('Authorization', `Bearer ${author.token}`)
      .send({ rating: 5, text: 'Чесний салон' });

    expect(res.status).toBe(201);
    expect(res.body.review.rating).toBe(5);
    expect(res.body.review.authorId).toBe(author.user.id);
  });

  it('власник не може залишити відгук на свій салон (403)', async () => {
    const owner = await createUser('rev-owner2@test.com');
    const dealer = await createDealer(owner.user.id, 'VERIFIED');

    const res = await request(app)
      .post(`/api/v1/dealers/${dealer.id}/reviews`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ rating: 4 });

    expect(res.status).toBe(403);
  });

  it('повторний відгук того самого користувача дає 409', async () => {
    const owner = await createUser('rev-owner3@test.com');
    const author = await createUser('rev-author3@test.com');
    const dealer = await createDealer(owner.user.id, 'VERIFIED');

    await request(app)
      .post(`/api/v1/dealers/${dealer.id}/reviews`)
      .set('Authorization', `Bearer ${author.token}`)
      .send({ rating: 3 });
    const res = await request(app)
      .post(`/api/v1/dealers/${dealer.id}/reviews`)
      .set('Authorization', `Bearer ${author.token}`)
      .send({ rating: 4 });

    expect(res.status).toBe(409);
  });

  it('рейтинг 0 або 6 дає 400', async () => {
    const owner = await createUser('rev-owner4@test.com');
    const author = await createUser('rev-author4@test.com');
    const dealer = await createDealer(owner.user.id, 'VERIFIED');

    const low = await request(app)
      .post(`/api/v1/dealers/${dealer.id}/reviews`)
      .set('Authorization', `Bearer ${author.token}`)
      .send({ rating: 0 });
    const high = await request(app)
      .post(`/api/v1/dealers/${dealer.id}/reviews`)
      .set('Authorization', `Bearer ${author.token}`)
      .send({ rating: 6 });

    expect(low.status).toBe(400);
    expect(high.status).toBe(400);
  });

  it('відгук на непідтверджений салон дає 404', async () => {
    const owner = await createUser('rev-owner5@test.com');
    const author = await createUser('rev-author5@test.com');
    const dealer = await createDealer(owner.user.id, 'PENDING');

    const res = await request(app)
      .post(`/api/v1/dealers/${dealer.id}/reviews`)
      .set('Authorization', `Bearer ${author.token}`)
      .send({ rating: 5 });

    expect(res.status).toBe(404);
  });

  it('список відгуків містить avgRating і reviewsCount', async () => {
    const owner = await createUser('rev-owner6@test.com');
    const a1 = await createUser('rev-author6a@test.com');
    const a2 = await createUser('rev-author6b@test.com');
    const dealer = await createDealer(owner.user.id, 'VERIFIED');

    await request(app)
      .post(`/api/v1/dealers/${dealer.id}/reviews`)
      .set('Authorization', `Bearer ${a1.token}`)
      .send({ rating: 5 });
    await request(app)
      .post(`/api/v1/dealers/${dealer.id}/reviews`)
      .set('Authorization', `Bearer ${a2.token}`)
      .send({ rating: 3 });

    const res = await request(app).get(`/api/v1/dealers/${dealer.id}/reviews`);

    expect(res.status).toBe(200);
    expect(res.body.items.length).toBe(2);
    expect(res.body.summary.reviewsCount).toBe(2);
    expect(res.body.summary.avgRating).toBe(4);
  });

  it('салон без відгуків має avgRating null', async () => {
    const owner = await createUser('rev-owner7@test.com');
    const dealer = await createDealer(owner.user.id, 'VERIFIED');

    const res = await request(app).get(`/api/v1/dealers/${dealer.id}/reviews`);

    expect(res.body.summary.reviewsCount).toBe(0);
    expect(res.body.summary.avgRating).toBeNull();
  });
});

describe('рейтинг у картці салону', () => {
  beforeEach(resetAll);

  it('деталі салону містять avgRating і reviewsCount', async () => {
    const owner = await createUser('rev-owner8@test.com');
    const a1 = await createUser('rev-author8a@test.com');
    const a2 = await createUser('rev-author8b@test.com');
    const dealer = await createDealer(owner.user.id, 'VERIFIED');

    await request(app)
      .post(`/api/v1/dealers/${dealer.id}/reviews`)
      .set('Authorization', `Bearer ${a1.token}`)
      .send({ rating: 5 });
    await request(app)
      .post(`/api/v1/dealers/${dealer.id}/reviews`)
      .set('Authorization', `Bearer ${a2.token}`)
      .send({ rating: 3 });

    const res = await request(app).get(`/api/v1/dealers/${dealer.id}`);

    expect(res.status).toBe(200);
    expect(res.body.dealer.avgRating).toBe(4);
    expect(res.body.dealer.reviewsCount).toBe(2);
  });

  it('у списку салонів є avgRating і reviewsCount', async () => {
    const owner = await createUser('rev-owner9@test.com');
    const author = await createUser('rev-author9@test.com');
    const dealer = await createDealer(owner.user.id, 'VERIFIED');

    await request(app)
      .post(`/api/v1/dealers/${dealer.id}/reviews`)
      .set('Authorization', `Bearer ${author.token}`)
      .send({ rating: 4 });

    const res = await request(app).get('/api/v1/dealers');
    const item = res.body.items.find((d: { id: number }) => d.id === dealer.id);

    expect(res.status).toBe(200);
    expect(item.avgRating).toBe(4);
    expect(item.reviewsCount).toBe(1);
  });

  it('салон без відгуків у списку має avgRating null і reviewsCount 0', async () => {
    const owner = await createUser('rev-owner10@test.com');
    const dealer = await createDealer(owner.user.id, 'VERIFIED');

    const res = await request(app).get('/api/v1/dealers');
    const item = res.body.items.find((d: { id: number }) => d.id === dealer.id);

    expect(item.avgRating).toBeNull();
    expect(item.reviewsCount).toBe(0);
  });
});
