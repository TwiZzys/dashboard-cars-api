import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { app } from '../../app.js';
import { hashPassword } from '../../lib/password.js';
import { prisma } from '../../lib/prisma.js';

const CODE_A = 'UA_TEST_0201';
const CODE_B = 'UA_TEST_0202';

beforeAll(async () => {
  await prisma.listingImage.deleteMany();
  await prisma.listingReport.deleteMany();
  await prisma.listing.deleteMany();
  await prisma.settlement.deleteMany({
    where: { code: { in: [CODE_A, CODE_B] } },
  });
  await prisma.settlement.createMany({
    data: [
      {
        code: CODE_A,
        name: 'Тест Один',
        type: 'CITY',
        oblast: null,
        raion: null,
        hromada: null,
      },
      {
        code: CODE_B,
        name: 'Тест Два',
        type: 'CITY',
        oblast: null,
        raion: null,
        hromada: null,
      },
    ],
  });
});

beforeEach(async () => {
  await prisma.listingImage.deleteMany();
  await prisma.listingReport.deleteMany();
  await prisma.listing.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.user.deleteMany();
});

async function createOwner() {
  const user = await prisma.user.create({
    data: {
      email: 'filter-owner@test.com',
      name: 'Test',
      passwordHash: await hashPassword('secret123'),
      role: 'USER',
    },
  });
  return { id: user.id };
}

const base = {
  title: 'Тестове оголошення',
  description: 'Опис для тесту фільтра',
  price: 20000,
  brand: 'Тест',
  model: 'Модель',
  year: 2018,
  mileage: 50000,
  fuelType: 'PETROL' as const,
  plateNumber: 'AA0000BB',
  engineVolume: 2000,
};

const carData = {
  ...base,
  category: 'CAR' as const,
  transmission: 'MANUAL' as const,
  bodyType: 'SEDAN' as const,
};
const motoData = { ...base, category: 'MOTORCYCLE' as const };

describe('фільтр за категорією', () => {
  it('category=CAR повертає тільки легкові', async () => {
    const owner = await createOwner();
    await prisma.listing.create({
      data: { ...carData, userId: owner.id, settlementCode: CODE_A },
    });
    await prisma.listing.create({
      data: { ...motoData, userId: owner.id, settlementCode: CODE_A },
    });

    const res = await request(app)
      .get('/api/v1/listings')
      .query({ category: 'CAR' });

    expect(res.status).toBe(200);
    const categories = res.body.items.map(
      (i: { category: string }) => i.category,
    );
    expect(categories.length).toBe(1);
    expect(categories.every((c: string) => c === 'CAR')).toBe(true);
  });
});

describe('фільтр за населеним пунктом', () => {
  it('settlementCode повертає тільки оголошення цього населеного пункту', async () => {
    const owner = await createOwner();
    await prisma.listing.create({
      data: { ...carData, userId: owner.id, settlementCode: CODE_A },
    });
    await prisma.listing.create({
      data: { ...carData, userId: owner.id, settlementCode: CODE_B },
    });

    const res = await request(app)
      .get('/api/v1/listings')
      .query({ settlementCode: CODE_A });

    expect(res.status).toBe(200);
    expect(res.body.items.length).toBe(1);
    expect(res.body.items[0].settlementCode).toBe(CODE_A);
  });
});

describe('публічний список показує тільки ACTIVE', () => {
  it('SOLD, ARCHIVED і HIDDEN не потрапляють у список', async () => {
    const owner = await createOwner();
    await prisma.listing.create({
      data: {
        ...carData,
        userId: owner.id,
        settlementCode: CODE_A,
        status: 'ACTIVE',
      },
    });
    await prisma.listing.create({
      data: {
        ...carData,
        userId: owner.id,
        settlementCode: CODE_A,
        status: 'SOLD',
      },
    });
    await prisma.listing.create({
      data: {
        ...carData,
        userId: owner.id,
        settlementCode: CODE_A,
        status: 'ARCHIVED',
      },
    });
    await prisma.listing.create({
      data: {
        ...carData,
        userId: owner.id,
        settlementCode: CODE_A,
        status: 'HIDDEN',
      },
    });

    const res = await request(app).get('/api/v1/listings');

    expect(res.status).toBe(200);
    expect(res.body.items.length).toBe(1);
    expect(res.body.items[0].status).toBe('ACTIVE');
  });
});

describe('валідація фільтрів', () => {
  it('minPrice більше maxPrice дає 400', async () => {
    const res = await request(app)
      .get('/api/v1/listings')
      .query({ minPrice: 100, maxPrice: 10 });

    expect(res.status).toBe(400);
  });

  it('minYear раніше 1990 дає 400', async () => {
    const res = await request(app)
      .get('/api/v1/listings')
      .query({ minYear: 1 });

    expect(res.status).toBe(400);
  });

  it('minYear більше maxYear дає 400', async () => {
    const res = await request(app)
      .get('/api/v1/listings')
      .query({ minYear: 2020, maxYear: 2010 });

    expect(res.status).toBe(400);
  });
});
