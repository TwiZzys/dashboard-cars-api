import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { app } from '../../app.js';
import { DealerBrand } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { createUser } from '../../test/helpers.js';

const TEST_SETTLEMENT_CODE = 'UA_TEST_0501';

async function resetAll() {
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
      name: 'Тестове салони',
      type: 'CITY',
      oblast: null,
      raion: null,
      hromada: null,
    },
  });
}

const dealerBody = {
  name: 'Auto Park',
  settlementCode: TEST_SETTLEMENT_CODE,
  brands: [DealerBrand.BMW, DealerBrand.MAZDA],
};

async function createVerifiedDealer(
  userId: number,
  brands: DealerBrand[] = [DealerBrand.BMW],
) {
  return prisma.dealer.create({
    data: {
      name: 'Verified Dealer',
      settlementCode: TEST_SETTLEMENT_CODE,
      brands,
      status: 'VERIFIED',
      verifiedAt: new Date(),
      userId,
    },
  });
}

describe('створення салону', () => {
  beforeEach(resetAll);

  it('створює профіль зі статусом PENDING (201)', async () => {
    const owner = await createUser('dealer1@test.com');

    const res = await request(app)
      .post('/api/v1/dealers')
      .set('Authorization', `Bearer ${owner.token}`)
      .send(dealerBody);

    expect(res.status).toBe(201);
    expect(res.body.dealer.status).toBe('PENDING');
    expect(res.body.dealer.verifiedAt).toBeNull();
  });

  it('другий профіль того самого користувача дає 409', async () => {
    const owner = await createUser('dealer2@test.com');

    await request(app)
      .post('/api/v1/dealers')
      .set('Authorization', `Bearer ${owner.token}`)
      .send(dealerBody);
    const res = await request(app)
      .post('/api/v1/dealers')
      .set('Authorization', `Bearer ${owner.token}`)
      .send(dealerBody);

    expect(res.status).toBe(409);
  });

  it('повтор марок дає 400', async () => {
    const owner = await createUser('dealer3@test.com');

    const res = await request(app)
      .post('/api/v1/dealers')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ ...dealerBody, brands: [DealerBrand.BMW, DealerBrand.BMW] });

    expect(res.status).toBe(400);
    expect(res.body.errors.brands).toBeDefined();
  });

  it('без токена дає 401', async () => {
    const res = await request(app).post('/api/v1/dealers').send(dealerBody);

    expect(res.status).toBe(401);
  });
});

describe('права і статуси', () => {
  beforeEach(resetAll);

  it('чужий користувач не може змінити салон (403)', async () => {
    const owner = await createUser('dealer4@test.com');
    const other = await createUser('dealer5@test.com');
    const dealer = await prisma.dealer.create({
      data: { ...dealerBody, userId: owner.user.id },
    });

    const res = await request(app)
      .patch(`/api/v1/dealers/${dealer.id}`)
      .set('Authorization', `Bearer ${other.token}`)
      .send({ name: 'Hacked' });

    expect(res.status).toBe(403);
  });

  it('адмін підтверджує: статус VERIFIED і заповнений verifiedAt', async () => {
    const owner = await createUser('dealer6@test.com');
    const admin = await createUser('admin1@test.com', 'ADMIN');
    const dealer = await prisma.dealer.create({
      data: { ...dealerBody, userId: owner.user.id },
    });

    const res = await request(app)
      .patch(`/api/v1/dealers/${dealer.id}/status`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ status: 'VERIFIED' });

    expect(res.status).toBe(200);
    expect(res.body.dealer.status).toBe('VERIFIED');
    expect(res.body.dealer.verifiedAt).not.toBeNull();
  });

  it('модератор не може змінити статус (403)', async () => {
    const owner = await createUser('dealer7@test.com');
    const mod = await createUser('mod3@test.com', 'MODERATOR');
    const dealer = await prisma.dealer.create({
      data: { ...dealerBody, userId: owner.user.id },
    });

    const res = await request(app)
      .patch(`/api/v1/dealers/${dealer.id}/status`)
      .set('Authorization', `Bearer ${mod.token}`)
      .send({ status: 'VERIFIED' });

    expect(res.status).toBe(403);
  });

  it('REJECTED без причини дає 400', async () => {
    const owner = await createUser('dealer8@test.com');
    const admin = await createUser('admin2@test.com', 'ADMIN');
    const dealer = await prisma.dealer.create({
      data: { ...dealerBody, userId: owner.user.id },
    });

    const res = await request(app)
      .patch(`/api/v1/dealers/${dealer.id}/status`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ status: 'REJECTED' });

    expect(res.status).toBe(400);
    expect(res.body.errors.reason).toBeDefined();
  });

  it('відхилений салон подається знову і стає PENDING з очищеною причиною', async () => {
    const owner = await createUser('dealer9@test.com');
    const admin = await createUser('admin3@test.com', 'ADMIN');
    const dealer = await prisma.dealer.create({
      data: { ...dealerBody, userId: owner.user.id },
    });

    await request(app)
      .patch(`/api/v1/dealers/${dealer.id}/status`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ status: 'REJECTED', reason: 'Немає адреси' });

    const res = await request(app)
      .post(`/api/v1/dealers/${dealer.id}/submit`)
      .set('Authorization', `Bearer ${owner.token}`);

    expect(res.status).toBe(200);
    expect(res.body.dealer.status).toBe('PENDING');
    expect(res.body.dealer.rejectionReason).toBeNull();
  });

  it('вже підтверджений салон не можна подати знову (409)', async () => {
    const owner = await createUser('dealer10@test.com');
    const dealer = await createVerifiedDealer(owner.user.id);

    const res = await request(app)
      .post(`/api/v1/dealers/${dealer.id}/submit`)
      .set('Authorization', `Bearer ${owner.token}`);

    expect(res.status).toBe(409);
  });

  it('зміна даних підтвердженого салону повертає його в PENDING', async () => {
    const owner = await createUser('dealer11@test.com');
    const dealer = await createVerifiedDealer(owner.user.id);

    const res = await request(app)
      .patch(`/api/v1/dealers/${dealer.id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Нова назва' });

    expect(res.status).toBe(200);
    expect(res.body.dealer.status).toBe('PENDING');
    expect(res.body.dealer.verifiedAt).toBeNull();
  });
});

describe('видимість і фільтри', () => {
  beforeEach(resetAll);

  it('непідтверджений салон для гостя дає 404', async () => {
    const owner = await createUser('dealer12@test.com');
    const dealer = await prisma.dealer.create({
      data: { ...dealerBody, userId: owner.user.id },
    });

    const res = await request(app).get(`/api/v1/dealers/${dealer.id}`);

    expect(res.status).toBe(404);
  });

  it('власник бачить свій непідтверджений салон', async () => {
    const owner = await createUser('dealer13@test.com');
    const dealer = await prisma.dealer.create({
      data: { ...dealerBody, userId: owner.user.id },
    });

    const res = await request(app)
      .get(`/api/v1/dealers/${dealer.id}`)
      .set('Authorization', `Bearer ${owner.token}`);

    expect(res.status).toBe(200);
  });

  it('публічний список показує лише підтверджені салони', async () => {
    const owner = await createUser('dealer14@test.com');
    await prisma.dealer.create({
      data: { ...dealerBody, userId: owner.user.id },
    });

    const res = await request(app).get('/api/v1/dealers');

    expect(res.status).toBe(200);
    expect(res.body.items.length).toBe(0);
  });

  it('фільтр за містом і маркою знаходить підтверджений салон', async () => {
    const owner = await createUser('dealer15@test.com');
    await createVerifiedDealer(owner.user.id, [DealerBrand.BMW]);

    const byBrand = await request(app)
      .get('/api/v1/dealers')
      .query({ brand: 'BMW', settlementCode: TEST_SETTLEMENT_CODE });
    const otherBrand = await request(app)
      .get('/api/v1/dealers')
      .query({ brand: 'TOYOTA' });

    expect(byBrand.body.items.length).toBe(1);
    expect(byBrand.body.items[0].status).toBe('VERIFIED');
    expect(otherBrand.body.items.length).toBe(0);
  });
});

describe('профіль поточного салону (/me)', () => {
  beforeEach(resetAll);

  it('з токеном повертає салон користувача (200)', async () => {
    const owner = await createUser('me-owner1@test.com');
    const dealer = await prisma.dealer.create({
      data: { ...dealerBody, userId: owner.user.id },
    });

    const res = await request(app)
      .get('/api/v1/dealers/me')
      .set('Authorization', `Bearer ${owner.token}`);

    expect(res.status).toBe(200);
    expect(res.body.dealer.id).toBe(dealer.id);
    expect(res.body.dealer.settlement.code).toBe(TEST_SETTLEMENT_CODE);
  });

  it('користувач без салону дає 404 DEALER_NOT_FOUND', async () => {
    const user = await createUser('me-owner2@test.com');

    const res = await request(app)
      .get('/api/v1/dealers/me')
      .set('Authorization', `Bearer ${user.token}`);

    expect(res.status).toBe(404);
    expect(res.body.code).toBe('DEALER_NOT_FOUND');
  });

  it('без токена дає 401 AUTH_REQUIRED', async () => {
    const res = await request(app).get('/api/v1/dealers/me');

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('AUTH_REQUIRED');
  });

  it('непідтверджений салон теж віддається власнику', async () => {
    const owner = await createUser('me-owner3@test.com');
    await prisma.dealer.create({
      data: { ...dealerBody, userId: owner.user.id, status: 'PENDING' },
    });

    const res = await request(app)
      .get('/api/v1/dealers/me')
      .set('Authorization', `Bearer ${owner.token}`);

    expect(res.status).toBe(200);
    expect(res.body.dealer.status).toBe('PENDING');
  });
});
