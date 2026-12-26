import { prisma } from '../src/lib/prisma.js';

const BASE_URL = process.env.SEED_BASE_URL ?? 'http://localhost:3000/api/v1';
const EMAIL = 'seed-admin@test.com';
const PASSWORD = 'secret123';

const CITY_NAMES = ['Київ', 'Львів', 'Одеса', 'Харків', 'Дніпро'];

const CAR_MODELS = [
  { brand: 'Toyota', model: 'Camry', bodyType: 'SEDAN' },
  { brand: 'Volkswagen', model: 'Golf', bodyType: 'HATCHBACK' },
  { brand: 'Skoda', model: 'Octavia', bodyType: 'WAGON' },
  { brand: 'Toyota', model: 'RAV4', bodyType: 'SUV' },
  { brand: 'BMW', model: '320i', bodyType: 'COUPE' },
  { brand: 'Mazda', model: 'MX-5', bodyType: 'CONVERTIBLE' },
  { brand: 'Renault', model: 'Trafic', bodyType: 'MINIVAN' },
  { brand: 'Ford', model: 'Ranger', bodyType: 'PICKUP' },
] as const;

const FUELS = ['PETROL', 'DIESEL', 'GAS', 'HYBRID'] as const;
const LETTERS = 'ABCEHIKMOPTX';

function pick<T>(items: readonly T[], index: number): T {
  return items[index % items.length];
}

function randomPlate(seed: number): string {
  const l = (n: number) => LETTERS[n % LETTERS.length];
  const digits = String(1000 + ((seed * 37) % 8999)).padStart(4, '0');
  return `AA${digits}${l(seed)}${l(seed + 3)}`;
}

async function login(): Promise<string> {
  await fetch(`${BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD, name: 'Seed' }),
  });
  await prisma.user.update({
    where: { email: EMAIL },
    data: { role: 'ADMIN' },
  });

  const res = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  const data = (await res.json()) as { token: string };
  return data.token;
}

async function post(path: string, token: string, body: unknown) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  return { status: res.status, json: (await res.json()) as any };
}

async function patch(path: string, token: string, body: unknown) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  return { status: res.status, json: (await res.json()) as any };
}

async function main() {
  const token = await login();

  const settlements = await prisma.settlement.findMany({
    where: { name: { in: CITY_NAMES }, type: 'CITY' },
    select: { code: true, name: true, oblast: true },
    take: 50,
  });
  if (settlements.length === 0) {
    throw new Error(
      'Немає населених пунктів у довіднику (спершу import:settlements)',
    );
  }

  const stats = { created: 0, failed: 0 };
  const errors: unknown[] = [];

  // 40 легкових
  for (let i = 0; i < 40; i++) {
    const car = pick(CAR_MODELS, i);
    const electric = i % 8 === 7;
    const settlement = pick(settlements, i);
    const body: Record<string, unknown> = {
      title: `Seed ${car.brand} ${car.model} ${2015 + (i % 10)}`,
      description: `Тестове оголошення для фронтенду, номер ${i + 1}`,
      price: 8000 + i * 750,
      brand: car.brand,
      model: car.model,
      year: 2015 + (i % 10),
      mileage: 20000 + i * 4300,
      fuelType: electric ? 'ELECTRIC' : pick(FUELS, i),
      transmission: i % 3 === 0 ? 'MANUAL' : 'AUTOMATIC',
      bodyType: car.bodyType,
      plateNumber: randomPlate(i),
      settlementCode: settlement.code,
    };
    if (electric) {
      body.batteryRange = 250 + i * 5;
    } else {
      body.engineVolume = 1400 + (i % 6) * 300;
    }
    if (i % 3 === 0)
      body.vin = `JTDKN3DU5A0${String(100000 + i).padStart(6, '0')}`;

    const res = await post('/listings', token, body);
    if (res.status === 201) {
      stats.created++;
      const id = res.json.listing.id as number;
      if (i % 3 === 0) {
        const status = i % 6 === 0 ? 'VERIFIED' : 'REJECTED';
        await patch(`/listings/${id}/vin`, token, { status });
      }
    } else {
      stats.failed++;
      errors.push({ index: i, errors: res.json.errors ?? res.json.message });
    }
  }

  // 10 мотоциклів
  for (let i = 0; i < 10; i++) {
    const settlement = pick(settlements, i);
    const res = await post('/listings', token, {
      title: `Seed Honda CBR ${i + 1}`,
      description: `Мотоцикл для тесту фронтенду, номер ${i + 1}`,
      price: 3000 + i * 500,
      brand: 'Honda',
      model: `CBR ${300 + i * 50}`,
      year: 2010 + i,
      mileage: 5000 + i * 2000,
      fuelType: 'PETROL',
      category: 'MOTORCYCLE',
      plateNumber: randomPlate(100 + i),
      settlementCode: settlement.code,
      engineVolume: 300 + i * 50,
    });
    if (res.status === 201) stats.created++;
    else {
      stats.failed++;
      errors.push({ moto: i, errors: res.json.errors ?? res.json.message });
    }
  }

  console.log('створено:', stats.created, 'з помилками:', stats.failed);
  if (errors.length) console.log(JSON.stringify(errors, null, 2));
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
