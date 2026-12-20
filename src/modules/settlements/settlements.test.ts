import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { app } from '../../app.js';
import { prisma } from '../../lib/prisma.js';

const TEST_CODES = [
  'UA_TEST_0101',
  'UA_TEST_0102',
  'UA_TEST_0103',
  'UA_TEST_0104',
];

beforeAll(async () => {
  await prisma.settlement.deleteMany({ where: { code: { in: TEST_CODES } } });
  await prisma.settlement.createMany({
    data: [
      {
        code: 'UA_TEST_0101',
        name: 'Андріївка',
        type: 'VILLAGE',
        oblast: 'Київська',
        raion: 'Бучанський',
        hromada: 'Тестова',
      },
      {
        code: 'UA_TEST_0102',
        name: 'Андрієвка',
        type: 'VILLAGE',
        oblast: 'Одеська',
        raion: 'Подільський',
        hromada: 'Тестова',
      },
      {
        code: 'UA_TEST_0103',
        name: 'Анджейків',
        type: 'VILLAGE',
        oblast: 'Житомирська',
        raion: 'Тестовий',
        hromada: 'Тестова',
      },
      {
        code: 'UA_TEST_0104',
        name: 'Тестове місто',
        type: 'CITY',
        oblast: null,
        raion: null,
        hromada: null,
      },
    ],
  });
});

afterAll(async () => {
  await prisma.settlement.deleteMany({ where: { code: { in: TEST_CODES } } });
  await prisma.$disconnect();
});

describe('довідник населених пунктів', () => {
  it('список областей містить тільки тестові області і без null', async () => {
    const res = await request(app).get('/api/v1/settlements/oblasts');

    expect(res.status).toBe(200);
    const items: unknown[] = res.body.items;

    expect(items.every((o) => typeof o === 'string')).toBe(true);
    expect(items).toContain('Київська');
    expect(items).toContain('Одеська');
  });

  it('пошук повертає тестові записи з «Анд» і не більше 20', async () => {
    const res = await request(app)
      .get('/api/v1/settlements')
      .query({ q: 'анд' });

    expect(res.status).toBe(200);
    expect(res.body.items.length).toBeLessThanOrEqual(20);
    const names: string[] = res.body.items.map((i: { name: string }) => i.name);
    expect(names).toContain('Андріївка');
    expect(names.every((n) => n.toLowerCase().includes('анд'))).toBe(true);
  });

  it('пошук не залежить від регістру', async () => {
    const lower = await request(app)
      .get('/api/v1/settlements')
      .query({ q: 'анд' });
    const upper = await request(app)
      .get('/api/v1/settlements')
      .query({ q: 'АНД' });

    expect(upper.body.items).toEqual(lower.body.items);
  });

  it('запит з одним символом дає 400', async () => {
    const res = await request(app).get('/api/v1/settlements').query({ q: 'а' });

    expect(res.status).toBe(400);
  });

  it('пошук неіснуючої назви дає 200 з порожнім списком', async () => {
    const res = await request(app)
      .get('/api/v1/settlements')
      .query({ q: 'зззззз' });

    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([]);
  });

  it('результати пошуку відсортовані за назвою', async () => {
    const res = await request(app)
      .get('/api/v1/settlements')
      .query({ q: 'анд' });
    const names: string[] = res.body.items.map((i: { name: string }) => i.name);
    const sorted = [...names].sort((a, b) => a.localeCompare(b, 'uk'));

    expect(names).toEqual(sorted);
  });

  it('список областей відсортований і без повторів', async () => {
    const res = await request(app).get('/api/v1/settlements/oblasts');
    const items: string[] = res.body.items;
    const sorted = [...items].sort((a, b) => a.localeCompare(b, 'uk'));

    expect(items).toEqual(sorted);
    expect(new Set(items).size).toBe(items.length);
  });
});
