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

async function createDealer(
  userId: number,
  status: 'PENDING' | 'VERIFIED',
  name = 'Review Dealer',
) {
  return prisma.dealer.create({
    data: {
      name,
      settlementCode: TEST_SETTLEMENT_CODE,
      brands: ['BMW'],
      status,
      verifiedAt: status === 'VERIFIED' ? new Date() : null,
      userId,
    },
  });
}

async function leaveReview(dealerId: number, token: string, rating: number) {
  return request(app)
    .post(`/api/v1/dealers/${dealerId}/reviews`)
    .set('Authorization', `Bearer ${token}`)
    .send({ rating });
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

    const res = await leaveReview(dealer.id, owner.token, 4);

    expect(res.status).toBe(403);
  });

  it('повторний відгук того самого користувача дає 409', async () => {
    const owner = await createUser('rev-owner3@test.com');
    const author = await createUser('rev-author3@test.com');
    const dealer = await createDealer(owner.user.id, 'VERIFIED');

    await leaveReview(dealer.id, author.token, 3);
    const res = await leaveReview(dealer.id, author.token, 4);

    expect(res.status).toBe(409);
  });

  it('рейтинг 0 або 6 дає 400', async () => {
    const owner = await createUser('rev-owner4@test.com');
    const author = await createUser('rev-author4@test.com');
    const dealer = await createDealer(owner.user.id, 'VERIFIED');

    const low = await leaveReview(dealer.id, author.token, 0);
    const high = await leaveReview(dealer.id, author.token, 6);

    expect(low.status).toBe(400);
    expect(high.status).toBe(400);
  });

  it('відгук на непідтверджений салон дає 404', async () => {
    const owner = await createUser('rev-owner5@test.com');
    const author = await createUser('rev-author5@test.com');
    const dealer = await createDealer(owner.user.id, 'PENDING');

    const res = await leaveReview(dealer.id, author.token, 5);

    expect(res.status).toBe(404);
  });

  it('список відгуків містить avgRating і reviewsCount', async () => {
    const owner = await createUser('rev-owner6@test.com');
    const a1 = await createUser('rev-author6a@test.com');
    const a2 = await createUser('rev-author6b@test.com');
    const dealer = await createDealer(owner.user.id, 'VERIFIED');

    await leaveReview(dealer.id, a1.token, 5);
    await leaveReview(dealer.id, a2.token, 3);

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

    await leaveReview(dealer.id, a1.token, 5);
    await leaveReview(dealer.id, a2.token, 3);

    const res = await request(app).get(`/api/v1/dealers/${dealer.id}`);

    expect(res.status).toBe(200);
    expect(res.body.dealer.avgRating).toBe(4);
    expect(res.body.dealer.reviewsCount).toBe(2);
  });

  it('у списку салонів є avgRating і reviewsCount', async () => {
    const owner = await createUser('rev-owner9@test.com');
    const author = await createUser('rev-author9@test.com');
    const dealer = await createDealer(owner.user.id, 'VERIFIED');

    await leaveReview(dealer.id, author.token, 4);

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

  it('після відгуків поля рейтингу в салоні оновлюються в базі', async () => {
    const owner = await createUser('rev-owner11@test.com');
    const a1 = await createUser('rev-author11a@test.com');
    const a2 = await createUser('rev-author11b@test.com');
    const dealer = await createDealer(owner.user.id, 'VERIFIED');

    await leaveReview(dealer.id, a1.token, 5);
    await leaveReview(dealer.id, a2.token, 3);

    const fresh = await prisma.dealer.findUniqueOrThrow({
      where: { id: dealer.id },
    });

    expect(fresh.avgRating).toBe(4);
    expect(fresh.reviewsCount).toBe(2);
  });
});

describe('сортування списку салонів за рейтингом', () => {
  beforeEach(resetAll);

  it('салон з більшою кількістю відгуків вищий, а салон без відгуків в кінці', async () => {
    const owner1 = await createUser('sort-owner1@test.com');
    const owner2 = await createUser('sort-owner2@test.com');
    const owner3 = await createUser('sort-owner3@test.com');
    const a1 = await createUser('sort-a1@test.com');
    const a2 = await createUser('sort-a2@test.com');
    const a3 = await createUser('sort-a3@test.com');

    // "Я" за назвою останній, але має найбільше відгуків
    const big = await createDealer(owner1.user.id, 'VERIFIED', 'Я Auto');
    // один відгук на 5: за рейтингом вищий, але відгуків менше
    const single = await createDealer(owner2.user.id, 'VERIFIED', 'Alpha Auto');
    // без відгуків
    const none = await createDealer(owner3.user.id, 'VERIFIED', 'Beta Auto');

    await leaveReview(big.id, a1.token, 5);
    await leaveReview(big.id, a2.token, 4);
    await leaveReview(big.id, a3.token, 5);
    await leaveReview(single.id, a1.token, 5);

    const res = await request(app).get('/api/v1/dealers').query({ limit: 3 });
    const ids = res.body.items.map((d: { id: number }) => d.id);

    expect(res.status).toBe(200);
    expect(ids).toEqual([big.id, single.id, none.id]);
  });

  it('друга сторінка не дублює першу', async () => {
    const owner1 = await createUser('page-owner1@test.com');
    const owner2 = await createUser('page-owner2@test.com');
    const owner3 = await createUser('page-owner3@test.com');
    const a1 = await createUser('page-a1@test.com');

    const d1 = await createDealer(owner1.user.id, 'VERIFIED', 'Dealer A');
    const d2 = await createDealer(owner2.user.id, 'VERIFIED', 'Dealer B');
    const d3 = await createDealer(owner3.user.id, 'VERIFIED', 'Dealer C');

    await leaveReview(d1.id, a1.token, 5);
    await leaveReview(d2.id, a1.token, 3);

    const page1 = await request(app)
      .get('/api/v1/dealers')
      .query({ limit: 1, page: 1 });
    const page2 = await request(app)
      .get('/api/v1/dealers')
      .query({ limit: 1, page: 2 });
    const page3 = await request(app)
      .get('/api/v1/dealers')
      .query({ limit: 1, page: 3 });

    const ids = [
      page1.body.items[0].id,
      page2.body.items[0].id,
      page3.body.items[0].id,
    ];

    expect(new Set(ids).size).toBe(3);
    expect(ids).toContain(d1.id);
    expect(ids).toContain(d2.id);
    expect(ids).toContain(d3.id);
    expect(page1.body.items[0].id).toBe(d1.id);
  });
});
