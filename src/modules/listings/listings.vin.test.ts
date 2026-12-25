import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { app } from '../../app.js';
import { signToken } from '../../lib/jwt.js';
import { hashPassword } from '../../lib/password.js';
import { prisma } from '../../lib/prisma.js';

const CODE = 'UA_TEST_0401';

beforeAll(async () => {
  await prisma.settlement.deleteMany({ where: { code: CODE } });
  await prisma.settlement.create({
    data: {
      code: CODE,
      name: 'Тест VIN',
      type: 'CITY',
      oblast: null,
      raion: null,
      hromada: null,
    },
  });
});

beforeEach(async () => {
  await prisma.vinCheck.deleteMany();
  await prisma.listingView.deleteMany();
  await prisma.listingImage.deleteMany();
  await prisma.listingReport.deleteMany();
  await prisma.listing.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.user.deleteMany();
});

async function createUser(
  email: string,
  role: 'USER' | 'MODERATOR' | 'ADMIN' = 'USER',
) {
  const user = await prisma.user.create({
    data: {
      email,
      name: 'Test',
      passwordHash: await hashPassword('secret123'),
      role,
    },
  });
  const token = await signToken({ userId: user.id, role: user.role });
  return { id: user.id, token };
}

const body = {
  title: 'Toyota Camry 2020',
  description: 'Один власник, без ДТП',
  price: 24000,
  brand: 'Toyota',
  model: 'Camry',
  year: 2020,
  mileage: 60000,
  fuelType: 'PETROL',
  transmission: 'AUTOMATIC',
  bodyType: 'SEDAN',
  plateNumber: 'AA1234BB',
  settlementCode: CODE,
  engineVolume: 2500,
} as const;

const VIN = 'JTDKN3DU5A0123456';

describe('VIN на оголошенні', () => {
  it('створення з VIN дає статус PENDING', async () => {
    const user = await createUser('vin1@test.com');

    const res = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ ...body, vin: VIN });

    expect(res.status).toBe(201);
    expect(res.body.listing.vinCheck.status).toBe('PENDING');
    expect(res.body.listing.vinCheck.verifiedAt).toBeNull();
  });

  it('невалідний VIN дає 400', async () => {
    const user = await createUser('vin2@test.com');

    const res = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ ...body, vin: 'WBA3A5I0X1234567' });

    expect(res.status).toBe(400);
    expect(res.body.errors.vin).toBeDefined();
  });

  it('адмін ставить VERIFIED і заповнюється verifiedAt', async () => {
    const owner = await createUser('vin3@test.com');
    const admin = await createUser('vin4@test.com', 'ADMIN');
    const created = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ ...body, vin: VIN });

    const res = await request(app)
      .patch(`/api/v1/listings/${created.body.listing.id}/vin`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ status: 'VERIFIED' });

    expect(res.status).toBe(200);
    expect(res.body.vinCheck.status).toBe('VERIFIED');
    expect(res.body.vinCheck.verifiedAt).not.toBeNull();
  });

  it('модератор не може підтвердити VIN (403)', async () => {
    const owner = await createUser('vin5@test.com');
    const mod = await createUser('vin6@test.com', 'MODERATOR');
    const created = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ ...body, vin: VIN });

    const res = await request(app)
      .patch(`/api/v1/listings/${created.body.listing.id}/vin`)
      .set('Authorization', `Bearer ${mod.token}`)
      .send({ status: 'VERIFIED' });

    expect(res.status).toBe(403);
  });
});
