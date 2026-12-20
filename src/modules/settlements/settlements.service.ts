import { prisma } from '../../lib/prisma.js';
import type { SearchSettlementsInput } from './settlements.schemas.js';

export function searchSettlements(query: SearchSettlementsInput) {
  return prisma.settlement.findMany({
    where: {
      name: {
        contains: query.q,
        mode: 'insensitive',
      },
    },
    orderBy: { name: 'asc' },
    take: 20,
  });
}

export async function listOblasts() {
  const rows = await prisma.settlement.findMany({
    distinct: ['oblast'],
    where: { oblast: { not: null } },
    select: { oblast: true },
    orderBy: { oblast: 'asc' },
  });

  return rows.map((row) => row.oblast);
}
