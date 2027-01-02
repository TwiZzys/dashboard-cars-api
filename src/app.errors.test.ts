import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';

import { app } from './app.js';
import { prisma } from './lib/prisma.js';
import { createSettlement, createUser } from './test/helpers.js';

const CODE = 'UA_TEST_0901';
let owner: Awaited<ReturnType<typeof createUser>>;
let other: Awaited<ReturnType<typeof createUser>>;
let mod: Awaited<ReturnType<typeof createUser>>;
let listingId: number;
let dealerId: number;
let hiddenListingId: number;

beforeAll(async () => {
  await prisma.message.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.dealerReview.deleteMany();
  await prisma.dealer.deleteMany();
  await prisma.listingImage.deleteMany();
  await prisma.listing.deleteMany();
  await prisma.user.deleteMany({
    where: { email: { endsWith: '@errors.test' } },
  });
  await createSettlement(CODE, 'Тест помилки');

  owner = await createUser('owner@errors.test');
  other = await createUser('other@errors.test');
  mod = await createUser('mod@errors.test', 'MODERATOR');

  const listing = await prisma.listing.create({
    data: {
      title: 'Тест помилок',
      description: 'Опис для перевірки кодів',
      price: 1000,
      brand: 'Toyota',
      model: 'Camry',
      year: 2015,
      mileage: 1000,
      fuelType: 'PETROL',
      transmission: 'AUTOMATIC',
      bodyType: 'SEDAN',
      plateNumber: 'AA1111BB',
      engineVolume: 2000,
      settlementCode: CODE,
      userId: owner.user.id,
    },
  });
  listingId = listing.id;

  const hidden = await prisma.listing.create({
    data: {
      title: 'Приховане оголошення',
      description: 'Опис прихованого оголошення',
      price: 1000,
      brand: 'Toyota',
      model: 'Camry',
      year: 2015,
      mileage: 1000,
      fuelType: 'PETROL',
      transmission: 'AUTOMATIC',
      bodyType: 'SEDAN',
      plateNumber: 'AA2222BB',
      engineVolume: 2000,
      status: 'HIDDEN',
      settlementCode: CODE,
      userId: owner.user.id,
    },
  });
  hiddenListingId = hidden.id;

  const dealer = await prisma.dealer.create({
    data: {
      name: 'Тест салон',
      settlementCode: CODE,
      brands: ['BMW'],
      status: 'PENDING',
      userId: owner.user.id,
    },
  });
  dealerId = dealer.id;
});

describe('коди помилок у всьому API', () => {
  // 404 через відсутній запис (публічні маршрути, без токена)
  it.each([
    ['get', '/api/v1/listings/999999', 404, 'LISTING_NOT_FOUND'],
    ['get', '/api/v1/dealers/999999', 404, 'DEALER_NOT_FOUND'],
    ['get', '/api/v1/dealers/999999/reviews', 404, 'DEALER_NOT_FOUND'],
  ])('%s %s дає %i і код %s', async (method, url, status, code) => {
    const res = await request(app)[method as 'get'](url);

    expect(res.status).toBe(status);
    expect(typeof res.body.message).toBe('string');
    expect(res.body.code).toBe(code);
  });

  // 401 без токена
  it.each([
    ['get', '/api/v1/conversations', 401, 'AUTH_REQUIRED'],
    ['post', '/api/v1/listings', 401, 'AUTH_REQUIRED'],
    ['post', '/api/v1/dealers', 401, 'AUTH_REQUIRED'],
  ])('%s %s без токена дає %i і код %s', async (method, url, status, code) => {
    const res = await request(app)[method as 'get'](url).send({});

    expect(res.status).toBe(status);
    expect(res.body.code).toBe(code);
  });

  // 403 з правами
  it('чужий салон: DEALER_NOT_OWNER', async () => {
    const res = await request(app)
      .patch(`/api/v1/dealers/${dealerId}`)
      .set('Authorization', `Bearer ${other.token}`)
      .send({ name: 'Чуже' });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('DEALER_NOT_OWNER');
  });

  it('звичайний користувач не може підтвердити салон: ADMIN_ONLY', async () => {
    const res = await request(app)
      .patch(`/api/v1/dealers/${dealerId}/status`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ status: 'VERIFIED' });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ADMIN_ONLY');
  });

  it('чужий не може змінити оголошення: LISTING_NOT_OWNER', async () => {
    const res = await request(app)
      .patch(`/api/v1/listings/${listingId}`)
      .set('Authorization', `Bearer ${other.token}`)
      .send({ price: 2000 });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('LISTING_NOT_OWNER');
  });

  it('автор не бачить приховане оголошення: LISTING_NOT_FOUND', async () => {
    const res = await request(app).get(`/api/v1/listings/${hiddenListingId}`);

    expect(res.status).toBe(404);
    expect(res.body.code).toBe('LISTING_NOT_FOUND');
  });

  it('модератор не може підтвердити VIN: ADMIN_ONLY', async () => {
    const res = await request(app)
      .patch(`/api/v1/listings/${listingId}/vin`)
      .set('Authorization', `Bearer ${mod.token}`)
      .send({ status: 'VERIFIED' });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ADMIN_ONLY');
  });

  // 400 валідація
  it('неправильний параметр дає VALIDATION_FAILED', async () => {
    const res = await request(app)
      .get('/api/v1/listings')
      .query({ minYear: 1 });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
    expect(res.body.errors).toBeDefined();
  });

  it('чат з власним оголошенням: CANNOT_MESSAGE_SELF', async () => {
    const res = await request(app)
      .post(`/api/v1/listings/${listingId}/conversations`)
      .set('Authorization', `Bearer ${owner.token}`);

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('CANNOT_MESSAGE_SELF');
  });
});
