import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { app } from '../../app.js';
import type { Role } from '../../generated/prisma/client.js';
import { signToken } from '../../lib/jwt.js';
import { hashPassword } from '../../lib/password.js';
import { prisma } from '../../lib/prisma.js';

const TEST_SETTLEMENT_CODE = 'UA_TEST_0701';

async function resetAll() {
  await prisma.messageReport.deleteMany();
  await prisma.message.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.dealerReview.deleteMany();
  await prisma.dealer.deleteMany();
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
      name: 'Тестове чат',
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

const listingBody = {
  title: 'Toyota Camry 2018',
  description: 'Оголошення для тесту чату',
  price: 15000,
  brand: 'Toyota',
  model: 'Camry',
  year: 2018,
  mileage: 80000,
  fuelType: 'PETROL',
  transmission: 'AUTOMATIC',
  bodyType: 'SEDAN',
  category: 'CAR',
  plateNumber: 'AA1234BB',
  engineVolume: 2500,
  settlementCode: TEST_SETTLEMENT_CODE,
} as const;

async function createListing(
  userId: number,
  status: 'ACTIVE' | 'HIDDEN' = 'ACTIVE',
) {
  return prisma.listing.create({
    data: { ...listingBody, userId, status },
  });
}

describe('діалог з продавцем', () => {
  beforeEach(resetAll);

  it('покупець створює діалог (201)', async () => {
    const seller = await createUser('chat-seller1@test.com');
    const buyer = await createUser('chat-buyer1@test.com');
    const listing = await createListing(seller.user.id);

    const res = await request(app)
      .post(`/api/v1/listings/${listing.id}/conversations`)
      .set('Authorization', `Bearer ${buyer.token}`);

    expect(res.status).toBe(201);
    expect(res.body.conversation.buyerId).toBe(buyer.user.id);
    expect(res.body.conversation.listingId).toBe(listing.id);
  });

  it('повторний запит повертає той самий діалог', async () => {
    const seller = await createUser('chat-seller2@test.com');
    const buyer = await createUser('chat-buyer2@test.com');
    const listing = await createListing(seller.user.id);

    const first = await request(app)
      .post(`/api/v1/listings/${listing.id}/conversations`)
      .set('Authorization', `Bearer ${buyer.token}`);
    const second = await request(app)
      .post(`/api/v1/listings/${listing.id}/conversations`)
      .set('Authorization', `Bearer ${buyer.token}`);

    expect(second.body.conversation.id).toBe(first.body.conversation.id);
    expect(await prisma.conversation.count()).toBe(1);
  });

  it('продавець не може написати сам собі (400)', async () => {
    const seller = await createUser('chat-seller3@test.com');
    const listing = await createListing(seller.user.id);

    const res = await request(app)
      .post(`/api/v1/listings/${listing.id}/conversations`)
      .set('Authorization', `Bearer ${seller.token}`);

    expect(res.status).toBe(400);
  });

  it('діалог на HIDDEN оголошення не відкривається (404)', async () => {
    const seller = await createUser('chat-seller4@test.com');
    const buyer = await createUser('chat-buyer4@test.com');
    const listing = await createListing(seller.user.id, 'HIDDEN');

    const res = await request(app)
      .post(`/api/v1/listings/${listing.id}/conversations`)
      .set('Authorization', `Bearer ${buyer.token}`);

    expect(res.status).toBe(404);
  });

  it('без токена діалог не створюється (401)', async () => {
    const seller = await createUser('chat-seller5@test.com');
    const listing = await createListing(seller.user.id);

    const res = await request(app).post(
      `/api/v1/listings/${listing.id}/conversations`,
    );

    expect(res.status).toBe(401);
  });
});

describe('доступ до діалогу і повідомлень', () => {
  beforeEach(resetAll);

  it('чужий користувач не бачить історію (404)', async () => {
    const seller = await createUser('chat-seller6@test.com');
    const buyer = await createUser('chat-buyer6@test.com');
    const stranger = await createUser('chat-stranger6@test.com');
    const listing = await createListing(seller.user.id);
    const conversation = await prisma.conversation.create({
      data: { listingId: listing.id, buyerId: buyer.user.id },
    });

    const res = await request(app)
      .get(`/api/v1/conversations/${conversation.id}/messages`)
      .set('Authorization', `Bearer ${stranger.token}`);

    expect(res.status).toBe(404);
  });

  it('учасник отримує історію з пагінацією', async () => {
    const seller = await createUser('chat-seller7@test.com');
    const buyer = await createUser('chat-buyer7@test.com');
    const listing = await createListing(seller.user.id);
    const conversation = await prisma.conversation.create({
      data: { listingId: listing.id, buyerId: buyer.user.id },
    });

    await request(app)
      .post(`/api/v1/conversations/${conversation.id}/messages`)
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({ text: 'Перше' });

    const res = await request(app)
      .get(`/api/v1/conversations/${conversation.id}/messages`)
      .set('Authorization', `Bearer ${seller.token}`);

    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.meta.total).toBe(1);
  });

  it('порожній текст повідомлення дає 400', async () => {
    const seller = await createUser('chat-seller8@test.com');
    const buyer = await createUser('chat-buyer8@test.com');
    const listing = await createListing(seller.user.id);
    const conversation = await prisma.conversation.create({
      data: { listingId: listing.id, buyerId: buyer.user.id },
    });

    const res = await request(app)
      .post(`/api/v1/conversations/${conversation.id}/messages`)
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({ text: '   ' });

    expect(res.status).toBe(400);
    expect(res.body.errors.text).toBeDefined();
  });

  it('список діалогів містить діалоги покупця і продавця', async () => {
    const seller = await createUser('chat-seller9@test.com');
    const buyer = await createUser('chat-buyer9@test.com');
    const listing = await createListing(seller.user.id);
    await prisma.conversation.create({
      data: { listingId: listing.id, buyerId: buyer.user.id },
    });

    const asBuyer = await request(app)
      .get('/api/v1/conversations')
      .set('Authorization', `Bearer ${buyer.token}`);
    const asSeller = await request(app)
      .get('/api/v1/conversations')
      .set('Authorization', `Bearer ${seller.token}`);

    expect(asBuyer.body.meta.total).toBe(1);
    expect(asSeller.body.meta.total).toBe(1);
  });
});

describe('позначення прочитаними', () => {
  beforeEach(resetAll);

  it('учасник позначає повідомлення іншого прочитаними (204)', async () => {
    const seller = await createUser('chat-seller10@test.com');
    const buyer = await createUser('chat-buyer10@test.com');
    const listing = await createListing(seller.user.id);
    const conversation = await prisma.conversation.create({
      data: { listingId: listing.id, buyerId: buyer.user.id },
    });
    const message = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        senderId: buyer.user.id,
        text: 'Є в наявності?',
      },
    });

    const res = await request(app)
      .patch(`/api/v1/conversations/${conversation.id}/read`)
      .set('Authorization', `Bearer ${seller.token}`);

    const fresh = await prisma.message.findUniqueOrThrow({
      where: { id: message.id },
    });
    expect(res.status).toBe(204);
    expect(fresh.readAt).not.toBeNull();
  });
});

describe('скарги на повідомлення', () => {
  beforeEach(resetAll);

  it('скарга на власне повідомлення дає 400', async () => {
    const seller = await createUser('chat-seller11@test.com');
    const buyer = await createUser('chat-buyer11@test.com');
    const listing = await createListing(seller.user.id);
    const conversation = await prisma.conversation.create({
      data: { listingId: listing.id, buyerId: buyer.user.id },
    });
    const message = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        senderId: buyer.user.id,
        text: 'Привіт',
      },
    });

    const res = await request(app)
      .post(`/api/v1/messages/${message.id}/report`)
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({ reason: 'SPAM' });

    expect(res.status).toBe(400);
  });

  it('повторна скарга від того самого користувача дає 409', async () => {
    const seller = await createUser('chat-seller12@test.com');
    const buyer = await createUser('chat-buyer12@test.com');
    const listing = await createListing(seller.user.id);
    const conversation = await prisma.conversation.create({
      data: { listingId: listing.id, buyerId: buyer.user.id },
    });
    const message = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        senderId: seller.user.id,
        text: 'Так, є',
      },
    });

    const first = await request(app)
      .post(`/api/v1/messages/${message.id}/report`)
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({ reason: 'SPAM' });
    const second = await request(app)
      .post(`/api/v1/messages/${message.id}/report`)
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({ reason: 'SPAM' });

    expect(first.status).toBe(201);
    expect(second.status).toBe(409);
  });

  it('чужий користувач не може поскаржитися на повідомлення (404)', async () => {
    const seller = await createUser('chat-seller13@test.com');
    const buyer = await createUser('chat-buyer13@test.com');
    const stranger = await createUser('chat-stranger13@test.com');
    const listing = await createListing(seller.user.id);
    const conversation = await prisma.conversation.create({
      data: { listingId: listing.id, buyerId: buyer.user.id },
    });
    const message = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        senderId: seller.user.id,
        text: 'Так, є',
      },
    });

    const res = await request(app)
      .post(`/api/v1/messages/${message.id}/report`)
      .set('Authorization', `Bearer ${stranger.token}`)
      .send({ reason: 'SPAM' });

    expect(res.status).toBe(404);
  });
});

describe('лічильник непрочитаних', () => {
  beforeEach(resetAll);

  it('покупець бачить непрочитане повідомлення від продавця', async () => {
    const seller = await createUser('chat-seller14@test.com');
    const buyer = await createUser('chat-buyer14@test.com');
    const listing = await createListing(seller.user.id);
    const conversation = await prisma.conversation.create({
      data: { listingId: listing.id, buyerId: buyer.user.id },
    });
    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        senderId: seller.user.id,
        text: 'Так, є в наявності',
      },
    });

    const res = await request(app)
      .get('/api/v1/conversations/unread-count')
      .set('Authorization', `Bearer ${buyer.token}`);

    expect(res.status).toBe(200);
    expect(res.body.count).toBe(1);
  });

  it('після прочитання лічильник стає 0', async () => {
    const seller = await createUser('chat-seller15@test.com');
    const buyer = await createUser('chat-buyer15@test.com');
    const listing = await createListing(seller.user.id);
    const conversation = await prisma.conversation.create({
      data: { listingId: listing.id, buyerId: buyer.user.id },
    });
    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        senderId: seller.user.id,
        text: 'Є питання',
      },
    });

    await request(app)
      .patch(`/api/v1/conversations/${conversation.id}/read`)
      .set('Authorization', `Bearer ${buyer.token}`);

    const res = await request(app)
      .get('/api/v1/conversations/unread-count')
      .set('Authorization', `Bearer ${buyer.token}`);

    expect(res.body.count).toBe(0);
  });

  it('власні повідомлення не потрапляють у лічильник', async () => {
    const seller = await createUser('chat-seller16@test.com');
    const buyer = await createUser('chat-buyer16@test.com');
    const listing = await createListing(seller.user.id);
    const conversation = await prisma.conversation.create({
      data: { listingId: listing.id, buyerId: buyer.user.id },
    });
    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        senderId: buyer.user.id,
        text: 'Привіт',
      },
    });

    const res = await request(app)
      .get('/api/v1/conversations/unread-count')
      .set('Authorization', `Bearer ${buyer.token}`);

    expect(res.body.count).toBe(0);
  });

  it('без токена лічильник дає 401', async () => {
    const res = await request(app).get('/api/v1/conversations/unread-count');

    expect(res.status).toBe(401);
  });
});
