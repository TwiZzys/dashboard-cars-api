import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';

import { app } from './app.js';
import { signToken } from './lib/jwt.js';
import { prisma } from './lib/prisma.js';
import { createSettlement, createUser } from './test/helpers.js';

const CODE = 'UA_TEST_0902';
const DOMAIN = '@codes.test';

type TestUser = Awaited<ReturnType<typeof createUser>>;

let owner: TestUser;
let buyer: TestUser;
let admin: TestUser;
let mod: TestUser;
let listingId: number;
let hiddenListingId: number;
let dealerId: number;

function makeListing(userId: number, status: 'ACTIVE' | 'HIDDEN' = 'ACTIVE') {
  return prisma.listing.create({
    data: {
      title: 'Код помилки',
      description: 'Опис для перевірки кодів помилок',
      price: 1000,
      brand: 'Toyota',
      model: 'Camry',
      year: 2015,
      mileage: 1000,
      fuelType: 'PETROL',
      transmission: 'AUTOMATIC',
      bodyType: 'SEDAN',
      plateNumber: 'AA1234BB',
      engineVolume: 2000,
      status,
      settlementCode: CODE,
      userId,
    },
  });
}

beforeAll(async () => {
  // видалення користувачів каскадом прибирає їхні оголошення, діалоги, повідомлення, скарги
  await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
  await createSettlement(CODE, 'Тест коди помилок');

  owner = await createUser(`owner${DOMAIN}`);
  buyer = await createUser(`buyer${DOMAIN}`);
  admin = await createUser(`admin${DOMAIN}`, 'ADMIN');
  mod = await createUser(`mod${DOMAIN}`, 'MODERATOR');

  listingId = (await makeListing(owner.user.id)).id;
  hiddenListingId = (await makeListing(owner.user.id, 'HIDDEN')).id;

  const dealer = await prisma.dealer.create({
    data: {
      name: 'Салон коди',
      settlementCode: CODE,
      brands: ['BMW'],
      status: 'VERIFIED',
      verifiedAt: new Date(),
      userId: owner.user.id,
    },
  });
  dealerId = dealer.id;
});

describe('авторизація і акаунт', () => {
  it('зіпсований токен дає TOKEN_INVALID', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer not-a-real-token');

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('TOKEN_INVALID');
  });

  it('токен неіснуючого користувача дає USER_NOT_FOUND', async () => {
    const token = await signToken({ userId: 999999999, role: 'USER' });
    const res = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${token}`)
      .send({});

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('USER_NOT_FOUND');
  });

  it('токен до зміни пароля дає TOKEN_REVOKED', async () => {
    const user = await createUser(`revoked${DOMAIN}`);
    await prisma.user.update({
      where: { id: user.user.id },
      data: { passwordChangedAt: new Date(Date.now() + 60_000) },
    });

    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${user.token}`);

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('TOKEN_REVOKED');
  });

  it('реєстрація з зайнятим email дає EMAIL_TAKEN', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: buyer.user.email, password: 'secret123', name: 'Dup' });

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('EMAIL_TAKEN');
  });

  it('неправильний пароль дає INVALID_CREDENTIALS', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: owner.user.email, password: 'wrong-password' });

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('невалідний токен скидання дає RESET_TOKEN_INVALID', async () => {
    const res = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: 'bad-token', password: 'newpassword123' });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('RESET_TOKEN_INVALID');
  });
});

describe('оголошення', () => {
  it('звичайний користувач не бачить чергу модерації: MODERATOR_ONLY', async () => {
    const res = await request(app)
      .get('/api/v1/listings/moderation')
      .set('Authorization', `Bearer ${buyer.token}`);

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('MODERATOR_ONLY');
  });

  it('модератор не може підтвердити VIN: ADMIN_ONLY', async () => {
    const res = await request(app)
      .patch(`/api/v1/listings/${listingId}/vin`)
      .set('Authorization', `Bearer ${mod.token}`)
      .send({ status: 'VERIFIED' });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ADMIN_ONLY');
  });

  it('автор не змінює прихований оголошення: LISTING_HIDDEN', async () => {
    const res = await request(app)
      .patch(`/api/v1/listings/${hiddenListingId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ price: 5 });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('LISTING_HIDDEN');
  });

  it('скарга на власне оголошення дає CANNOT_REPORT_OWN_LISTING', async () => {
    const res = await request(app)
      .post(`/api/v1/listings/${listingId}/reports`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ reason: 'SPAM' });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('CANNOT_REPORT_OWN_LISTING');
  });

  it('повторна скарга на оголошення дає LISTING_ALREADY_REPORTED', async () => {
    const send = () =>
      request(app)
        .post(`/api/v1/listings/${listingId}/reports`)
        .set('Authorization', `Bearer ${buyer.token}`)
        .send({ reason: 'SPAM' });

    await send();
    const res = await send();

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('LISTING_ALREADY_REPORTED');
  });

  it('перегляд без ідентифікатора дає VIEWER_REQUIRED', async () => {
    const res = await request(app).post(`/api/v1/listings/${listingId}/view`);

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VIEWER_REQUIRED');
  });

  it('завантаження без файлів дає NO_IMAGES', async () => {
    const res = await request(app)
      .post(`/api/v1/listings/${listingId}/images`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('NO_IMAGES');
  });

  it('неіснуюче фото дає IMAGE_NOT_FOUND', async () => {
    const res = await request(app)
      .patch(`/api/v1/listings/${listingId}/images/999999`)
      .set('Authorization', `Bearer ${owner.token}`);

    expect(res.status).toBe(404);
    expect(res.body.code).toBe('IMAGE_NOT_FOUND');
  });

  it('VIN для оголошення без VIN дає VIN_NOT_FOUND', async () => {
    const res = await request(app)
      .patch(`/api/v1/listings/${listingId}/vin`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ status: 'VERIFIED' });

    expect(res.status).toBe(404);
    expect(res.body.code).toBe('VIN_NOT_FOUND');
  });
});

describe('салони', () => {
  it('подача вже підтвердженого салону дає DEALER_ALREADY_VERIFIED', async () => {
    const res = await request(app)
      .post(`/api/v1/dealers/${dealerId}/submit`)
      .set('Authorization', `Bearer ${owner.token}`);

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('DEALER_ALREADY_VERIFIED');
  });

  it('повторний відгук дає ALREADY_REVIEWED', async () => {
    const send = () =>
      request(app)
        .post(`/api/v1/dealers/${dealerId}/reviews`)
        .set('Authorization', `Bearer ${buyer.token}`)
        .send({ rating: 4 });

    await send();
    const res = await send();

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('ALREADY_REVIEWED');
  });
});

describe('чат', () => {
  it('неіснуюча розмова дає CONVERSATION_NOT_FOUND', async () => {
    const res = await request(app)
      .get('/api/v1/conversations/999999/messages')
      .set('Authorization', `Bearer ${buyer.token}`);

    expect(res.status).toBe(404);
    expect(res.body.code).toBe('CONVERSATION_NOT_FOUND');
  });

  it('неіснуюче повідомлення дає MESSAGE_NOT_FOUND', async () => {
    const res = await request(app)
      .post('/api/v1/messages/999999/report')
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({ reason: 'SPAM' });

    expect(res.status).toBe(404);
    expect(res.body.code).toBe('MESSAGE_NOT_FOUND');
  });

  describe('скарги на повідомлення', () => {
    let ownMessageId: number;
    let sellerMessageId: number;

    beforeAll(async () => {
      const conversation = await prisma.conversation.create({
        data: { listingId, buyerId: buyer.user.id },
      });

      ownMessageId = (
        await prisma.message.create({
          data: {
            conversationId: conversation.id,
            senderId: buyer.user.id,
            text: 'Привіт',
          },
        })
      ).id;
      sellerMessageId = (
        await prisma.message.create({
          data: {
            conversationId: conversation.id,
            senderId: owner.user.id,
            text: 'Так',
          },
        })
      ).id;
    });

    it('скарга на власне повідомлення дає CANNOT_REPORT_OWN_MESSAGE', async () => {
      const res = await request(app)
        .post(`/api/v1/messages/${ownMessageId}/report`)
        .set('Authorization', `Bearer ${buyer.token}`)
        .send({ reason: 'SPAM' });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('CANNOT_REPORT_OWN_MESSAGE');
    });

    it('повторна скарга на повідомлення дає MESSAGE_ALREADY_REPORTED', async () => {
      const send = () =>
        request(app)
          .post(`/api/v1/messages/${sellerMessageId}/report`)
          .set('Authorization', `Bearer ${buyer.token}`)
          .send({ reason: 'SPAM' });

      await send();
      const res = await send();

      expect(res.status).toBe(409);
      expect(res.body.code).toBe('MESSAGE_ALREADY_REPORTED');
    });
  });
});
