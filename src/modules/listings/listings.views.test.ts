import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { app } from '../../app.js';
import { signToken } from '../../lib/jwt.js';
import { hashPassword } from '../../lib/password.js';
import { prisma } from '../../lib/prisma.js';

const CODE_A = 'UA_TEST_0301';
const CODE_B = 'UA_TEST_0302';
const GUEST_1 = '6f1c2a3e-1111-4a5b-9c8d-000000000001';
const GUEST_2 = '6f1c2a3e-2222-4a5b-9c8d-000000000002';

beforeAll(async () => {
  await prisma.listingView.deleteMany();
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
        name: 'Тест Перегляди 1',
        type: 'CITY',
        oblast: null,
        raion: null,
        hromada: null,
      },
      {
        code: CODE_B,
        name: 'Тест Перегляди 2',
        type: 'CITY',
        oblast: null,
        raion: null,
        hromada: null,
      },
    ],
  });
});

beforeEach(async () => {
  await prisma.listingView.deleteMany();
  await prisma.listingImage.deleteMany();
  await prisma.listingReport.deleteMany();
  await prisma.listing.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.user.deleteMany();
});

async function createOwner() {
  const user = await prisma.user.create({
    data: {
      email: 'views-owner@test.com',
      name: 'Test',
      passwordHash: await hashPassword('secret123'),
      role: 'USER',
    },
  });
  const token = await signToken({ userId: user.id, role: user.role });
  return { id: user.id, token };
}

async function createListing(userId: number) {
  return prisma.listing.create({
    data: {
      title: 'Тестове оголошення',
      description: 'Опис для тесту переглядів',
      price: 20000,
      brand: 'Тест',
      model: 'Модель',
      year: 2018,
      mileage: 50000,
      fuelType: 'PETROL',
      category: 'CAR',
      transmission: 'MANUAL',
      bodyType: 'SEDAN',
      plateNumber: 'AA0000BB',
      engineVolume: 2000,
      userId,
      settlementCode: CODE_A,
    },
  });
}

describe('перегляди оголошення', () => {
  it('той самий гість двічі за день дає +1, а не +2', async () => {
    const owner = await createOwner();
    const listing = await createListing(owner.id);

    await request(app)
      .post(`/api/v1/listings/${listing.id}/view`)
      .set('X-Visitor-Id', GUEST_1);
    await request(app)
      .post(`/api/v1/listings/${listing.id}/view`)
      .set('X-Visitor-Id', GUEST_1);

    const fresh = await prisma.listing.findUniqueOrThrow({
      where: { id: listing.id },
    });
    expect(fresh.viewsCount).toBe(1);
  });

  it('два різні гості дають +2', async () => {
    const owner = await createOwner();
    const listing = await createListing(owner.id);

    await request(app)
      .post(`/api/v1/listings/${listing.id}/view`)
      .set('X-Visitor-Id', GUEST_1);
    await request(app)
      .post(`/api/v1/listings/${listing.id}/view`)
      .set('X-Visitor-Id', GUEST_2);

    const fresh = await prisma.listing.findUniqueOrThrow({
      where: { id: listing.id },
    });
    expect(fresh.viewsCount).toBe(2);
  });

  it('автор свого оголошення не накручує лічильник', async () => {
    const owner = await createOwner();
    const listing = await createListing(owner.id);

    const res = await request(app)
      .post(`/api/v1/listings/${listing.id}/view`)
      .set('Authorization', `Bearer ${owner.token}`);

    expect(res.status).toBe(200);
    const fresh = await prisma.listing.findUniqueOrThrow({
      where: { id: listing.id },
    });
    expect(fresh.viewsCount).toBe(0);
  });

  it('неіснуюче оголошення дає 404', async () => {
    const res = await request(app)
      .post('/api/v1/listings/999999/view')
      .set('X-Visitor-Id', GUEST_1);

    expect(res.status).toBe(404);
  });

  it('без гостьового ідентифікатора і без токена дає 400', async () => {
    const owner = await createOwner();
    const listing = await createListing(owner.id);

    const res = await request(app).post(`/api/v1/listings/${listing.id}/view`);

    expect(res.status).toBe(400);
  });
});
