import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { app } from '../../app.js';
import type { Role } from '../../generated/prisma/client.js';
import { signToken } from '../../lib/jwt.js';
import { hashPassword } from '../../lib/password.js';
import { prisma } from '../../lib/prisma.js';

const TEST_SETTLEMENT_CODE = 'UA_TEST_0001';

async function resetDb() {
  await prisma.listingReport.deleteMany();
  await prisma.listingImage.deleteMany();
  await prisma.listing.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.user.deleteMany();
  await prisma.settlement.deleteMany({
    where: { code: TEST_SETTLEMENT_CODE },
  });
}

async function seedSettlement() {
  await prisma.settlement.create({
    data: {
      code: TEST_SETTLEMENT_CODE,
      name: 'Тестове',
      type: 'CITY',
      oblast: null,
      raion: null,
      hromada: null,
    },
  });
}

async function resetAll() {
  await resetDb();
  await seedSettlement();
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

const listingBody = {
  title: 'BMW X5 2018',
  description: 'Один власник, повна історія',
  price: 28500,
  currency: 'USD',
  brand: 'BMW',
  model: 'X5',
  year: 2018,
  mileage: 95000,
  fuelType: 'DIESEL',
  transmission: 'AUTOMATIC',
  bodyType: 'SUV',
  category: 'CAR',
  plateNumber: 'AA1234BB',
  isNew: false,
  isImported: false,
  isCustomsCleared: false,
  hasGasEquipment: false,
  engineVolume: 3000,
  settlementCode: TEST_SETTLEMENT_CODE,
} as const;

describe('права на оголошення', () => {
  beforeEach(resetAll);

  it('чужий користувач не може змінити оголошення (403)', async () => {
    const owner = await createUser('owner@test.com');
    const other = await createUser('other@test.com');
    const listing = await prisma.listing.create({
      data: { ...listingBody, userId: owner.user.id },
    });

    const res = await request(app)
      .patch(`/api/v1/listings/${listing.id}`)
      .set('Authorization', `Bearer ${other.token}`)
      .send({ price: 1 });

    expect(res.status).toBe(403);
  });

  it('чужий користувач не може видалити оголошення (403)', async () => {
    const owner = await createUser('owner2@test.com');
    const other = await createUser('other2@test.com');
    const listing = await prisma.listing.create({
      data: { ...listingBody, userId: owner.user.id },
    });

    const res = await request(app)
      .delete(`/api/v1/listings/${listing.id}`)
      .set('Authorization', `Bearer ${other.token}`);

    expect(res.status).toBe(403);
    expect(await prisma.listing.count()).toBe(1);
  });

  it('автор не може змінити userId через PATCH', async () => {
    const owner = await createUser('owner3@test.com');
    const other = await createUser('other3@test.com');
    const listing = await prisma.listing.create({
      data: { ...listingBody, userId: owner.user.id },
    });

    await request(app)
      .patch(`/api/v1/listings/${listing.id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ price: 26000, userId: other.user.id });

    const fresh = await prisma.listing.findUniqueOrThrow({
      where: { id: listing.id },
    });
    expect(fresh.userId).toBe(owner.user.id);
    expect(fresh.price).toBe(26000);
  });
});

describe('скарги', () => {
  beforeEach(resetAll);

  it('автор не може поскаржитися на своє оголошення (400)', async () => {
    const owner = await createUser('owner4@test.com');
    const listing = await prisma.listing.create({
      data: { ...listingBody, userId: owner.user.id },
    });

    const res = await request(app)
      .post(`/api/v1/listings/${listing.id}/reports`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ reason: 'SPAM' });

    expect(res.status).toBe(400);
  });

  it('повторна скарга від того самого користувача дає 409', async () => {
    const owner = await createUser('owner5@test.com');
    const reporter = await createUser('reporter@test.com');
    const listing = await prisma.listing.create({
      data: { ...listingBody, userId: owner.user.id },
    });

    const first = await request(app)
      .post(`/api/v1/listings/${listing.id}/reports`)
      .set('Authorization', `Bearer ${reporter.token}`)
      .send({ reason: 'SPAM' });
    const second = await request(app)
      .post(`/api/v1/listings/${listing.id}/reports`)
      .set('Authorization', `Bearer ${reporter.token}`)
      .send({ reason: 'SPAM' });

    expect(first.status).toBe(201);
    expect(second.status).toBe(409);
  });

  it('три скарги ховають оголошення від публіки, але не від модератора', async () => {
    const owner = await createUser('owner6@test.com');
    const mod = await createUser('mod@test.com', 'MODERATOR');
    const listing = await prisma.listing.create({
      data: { ...listingBody, userId: owner.user.id },
    });

    for (let i = 0; i < 3; i++) {
      const reporter = await createUser(`r${i}@test.com`);
      await request(app)
        .post(`/api/v1/listings/${listing.id}/reports`)
        .set('Authorization', `Bearer ${reporter.token}`)
        .send({ reason: 'FRAUD' });
    }

    const guest = await request(app).get(`/api/v1/listings/${listing.id}`);
    const moderator = await request(app)
      .get(`/api/v1/listings/${listing.id}`)
      .set('Authorization', `Bearer ${mod.token}`);

    expect(guest.status).toBe(404);
    expect(moderator.status).toBe(200);
    expect(moderator.body.listing.status).toBe('HIDDEN');
  });
});

describe('модерація статусу', () => {
  beforeEach(resetAll);

  it('автор не може приховати оголошення (403)', async () => {
    const owner = await createUser('owner7@test.com');
    const listing = await prisma.listing.create({
      data: { ...listingBody, userId: owner.user.id },
    });

    const res = await request(app)
      .patch(`/api/v1/listings/${listing.id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ status: 'HIDDEN' });

    expect(res.status).toBe(403);
    const fresh = await prisma.listing.findUniqueOrThrow({
      where: { id: listing.id },
    });
    expect(fresh.status).toBe('ACTIVE');
  });

  it('автор не може показати приховане оголошення (403)', async () => {
    const owner = await createUser('owner8@test.com');
    const listing = await prisma.listing.create({
      data: { ...listingBody, userId: owner.user.id, status: 'HIDDEN' },
    });

    const res = await request(app)
      .patch(`/api/v1/listings/${listing.id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ status: 'ACTIVE' });

    expect(res.status).toBe(403);
    const fresh = await prisma.listing.findUniqueOrThrow({
      where: { id: listing.id },
    });
    expect(fresh.status).toBe('HIDDEN');
  });

  it('модератор ховає і повертає оголошення (200)', async () => {
    const owner = await createUser('owner9@test.com');
    const mod = await createUser('mod2@test.com', 'MODERATOR');
    const listing = await prisma.listing.create({
      data: { ...listingBody, userId: owner.user.id },
    });

    const hide = await request(app)
      .patch(`/api/v1/listings/${listing.id}/moderation`)
      .set('Authorization', `Bearer ${mod.token}`)
      .send({ status: 'HIDDEN' });
    expect(hide.status).toBe(200);

    const restore = await request(app)
      .patch(`/api/v1/listings/${listing.id}/moderation`)
      .set('Authorization', `Bearer ${mod.token}`)
      .send({ status: 'ACTIVE' });
    expect(restore.status).toBe(200);
  });
});

describe('галерея фото в деталях оголошення', () => {
  beforeEach(resetAll);

  it('без фото images є порожнім масивом', async () => {
    const owner = await createUser('gallery1@test.com');
    const listing = await prisma.listing.create({
      data: { ...listingBody, userId: owner.user.id },
    });

    const res = await request(app).get(`/api/v1/listings/${listing.id}`);

    expect(res.status).toBe(200);
    expect(res.body.listing.images).toEqual([]);
    expect(res.body.listing.listingImages).toBeUndefined();
  });

  it('фото віддаються за position і мають sources', async () => {
    const owner = await createUser('gallery2@test.com');
    const listing = await prisma.listing.create({
      data: { ...listingBody, userId: owner.user.id },
    });
    await prisma.listingImage.create({
      data: { key: `${listing.id}/second`, position: 1, listingId: listing.id },
    });
    await prisma.listingImage.create({
      data: { key: `${listing.id}/first`, position: 0, listingId: listing.id },
    });

    const res = await request(app).get(`/api/v1/listings/${listing.id}`);

    expect(res.status).toBe(200);
    expect(res.body.listing.images).toHaveLength(2);
    expect(res.body.listing.images[0].position).toBe(0);
    expect(res.body.listing.images[1].position).toBe(1);
    expect(res.body.listing.images[0].sources.fallback).toContain(
      `${listing.id}/first.jpg`,
    );
  });
});
