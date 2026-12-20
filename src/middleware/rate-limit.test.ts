import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { prisma } from '../lib/prisma.js';

describe('ліміт логіну', () => {
  beforeEach(async () => {
    process.env.RATE_LIMIT_TEST = 'on';
    // лічильник живе в пам'яті лімітера, тому модулі перезавантажуємо
    vi.resetModules();
    await prisma.user.deleteMany({ where: { email: 'ratelimit@test.com' } });
  });

  afterEach(() => {
    delete process.env.RATE_LIMIT_TEST;
  });

  it('11-та спроба логіну дає 429', async () => {
    const { app } = await import('../app.js');

    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'ratelimit@test.com', password: 'wrong12345' });
      statuses.push(res.status);
    }

    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});
