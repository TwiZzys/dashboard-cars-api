import { prisma } from './src/lib/prisma.js';

export default async function setup() {
  const [row] = await prisma.$queryRaw<
    { db: string }[]
  >`select current_database() as db`;
  await prisma.$disconnect();

  if (row?.db !== 'cars_test') {
    throw new Error(
      `Тести зупинено: клієнт підключений до "${row?.db}", а потрібна "cars_test"`,
    );
  }
}
