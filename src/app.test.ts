import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { app } from './app.js';

describe('базові ендпоінти', () => {
  it('GET /health повертає ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('GET /api/v1/ping повертає pong', async () => {
    const res = await request(app).get('/api/v1/ping');
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('pong');
  });
});
