import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { app } from '../../app.js';
import type { Role } from '../../generated/prisma/client.js';
import { signToken } from '../../lib/jwt.js';
import { hashPassword } from '../../lib/password.js';
import { prisma } from '../../lib/prisma.js';

const TEST_SETTLEMENT_CODE = 'UA_TEST_0001';

async function resetAll() {
  await prisma.listingReport.deleteMany();
  await prisma.listingImage.deleteMany();
  await prisma.listing.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.user.deleteMany();
  await prisma.settlement.deleteMany({
    where: { code: TEST_SETTLEMENT_CODE },
  });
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

const carBody = {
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
  settlementCode: TEST_SETTLEMENT_CODE,
  engineVolume: 2500,
} as const;

describe('створення оголошення', () => {
  beforeEach(resetAll);

  it('легкове авто створюється з категорією CAR і USD (201)', async () => {
    const user = await createUser('create1@test.com');

    const res = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${user.token}`)
      .send(carBody);

    expect(res.status).toBe(201);
    expect(res.body.listing.category).toBe('CAR');
    expect(res.body.listing.currency).toBe('USD');
    expect(res.body.listing.isNew).toBe(false);
  });

  it('мотоцикл створюється без коробки і кузова (201)', async () => {
    const user = await createUser('create2@test.com');

    const res = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${user.token}`)
      .send({
        title: 'Honda CBR 600',
        description: 'Спортивний мотоцикл, в гарному стані',
        price: 5500,
        brand: 'Honda',
        model: 'CBR 600',
        year: 2019,
        mileage: 12000,
        fuelType: 'PETROL',
        category: 'MOTORCYCLE',
        plateNumber: 'AA2222BB',
        settlementCode: TEST_SETTLEMENT_CODE,
        engineVolume: 600,
      });

    expect(res.status).toBe(201);
    expect(res.body.listing.category).toBe('MOTORCYCLE');
    expect(res.body.listing.transmission).toBeNull();
  });

  it('електро без запасу ходу дає 400', async () => {
    const user = await createUser('create3@test.com');

    const res = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${user.token}`)
      .send({
        title: 'Tesla Model 3',
        description: 'Повний привід, автопілот',
        price: 31000,
        brand: 'Tesla',
        model: 'Model 3',
        year: 2021,
        mileage: 40000,
        fuelType: 'ELECTRIC',
        transmission: 'AUTOMATIC',
        bodyType: 'SEDAN',
        plateNumber: 'AA7777BB',
        settlementCode: TEST_SETTLEMENT_CODE,
      });

    expect(res.status).toBe(400);
    expect(res.body.errors.batteryRange).toBeDefined();
  });

  it('пригнане авто без країни пригону дає 400', async () => {
    const user = await createUser('create4@test.com');

    const res = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ ...carBody, isImported: true });

    expect(res.status).toBe(400);
    expect(res.body.errors.importCountry).toBeDefined();
  });

  it('легкове без коробки дає 400', async () => {
    const user = await createUser('create5@test.com');

    const { transmission: _omit, ...withoutTransmission } = carBody;
    const res = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${user.token}`)
      .send(withoutTransmission);

    expect(res.status).toBe(400);
    expect(res.body.errors.transmission).toBeDefined();
  });

  it('невалідний номер дає 400', async () => {
    const user = await createUser('plate1@test.com');

    const res = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ ...carBody, plateNumber: 'AA0000BB' });

    expect(res.status).toBe(400);
    expect(res.body.errors.plateNumber).toBeDefined();
  });

  it('номер у нижньому регістрі з пробілами нормалізується', async () => {
    const user = await createUser('plate2@test.com');

    const res = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ ...carBody, plateNumber: 'ka 1234 bb' });

    expect(res.status).toBe(201);
    expect(res.body.listing.plateNumber).toBe('KA1234BB');
  });

  it('settlementCode довший за 20 символів дає 400', async () => {
    const user = await createUser('code1@test.com');

    const res = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ ...carBody, settlementCode: 'X'.repeat(21) });

    expect(res.status).toBe(400);
    expect(res.body.errors.settlementCode).toBeDefined();
  });
});

describe('оновлення оголошення і номер', () => {
  beforeEach(resetAll);

  it('оновлення з невалідним номером дає 400', async () => {
    const owner = await createUser('plate3@test.com');
    const listing = await prisma.listing.create({
      data: { ...carBody, userId: owner.user.id },
    });

    const res = await request(app)
      .patch(`/api/v1/listings/${listing.id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ plateNumber: 'AA0000BB' });

    expect(res.status).toBe(400);
  });

  it('оновлення з валідним номером нормалізує його', async () => {
    const owner = await createUser('plate4@test.com');
    const listing = await prisma.listing.create({
      data: { ...carBody, userId: owner.user.id },
    });

    const res = await request(app)
      .patch(`/api/v1/listings/${listing.id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ plateNumber: 'ka 1234 bb' });

    expect(res.status).toBe(200);
    expect(res.body.listing.plateNumber).toBe('KA1234BB');
  });

  it('оновлення без номера не вимагає його', async () => {
    const owner = await createUser('plate5@test.com');
    const listing = await prisma.listing.create({
      data: { ...carBody, userId: owner.user.id },
    });

    const res = await request(app)
      .patch(`/api/v1/listings/${listing.id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ price: 26000 });

    expect(res.status).toBe(200);
    expect(res.body.listing.price).toBe(26000);
  });
});
