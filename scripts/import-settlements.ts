import fs from 'node:fs';
import { resolve } from 'node:path';

import type { SettlementType } from '../src/generated/prisma/client.js';
import { prisma } from '../src/lib/prisma.js';

const TYPE_MAP: Record<string, SettlementType> = {
  місто: 'CITY',
  селище: 'SETTLEMENT',
  'селище міського типу': 'URBAN_SETTLEMENT',
  село: 'VILLAGE',
};

export function readSettlementLines(): string[] {
  const filePath = resolve(process.cwd(), 'data', 'settlements.csv');
  const content = fs.readFileSync(filePath, 'utf-8');
  return content.split(/\r?\n/).filter((line) => line.trim() !== '');
}

export function parseLine(line: string) {
  const [id, koatuu, name, type, oblast, raion, hromada] = line.split(';');
  return { id, koatuu, name, type, oblast, raion, hromada };
}

export function mapType(type: string): SettlementType {
  const mapped = TYPE_MAP[type.trim()];
  if (!mapped) {
    throw new Error(`Невідомий тип населеного пункту: "${type}"`);
  }
  return mapped;
}

export function toSettlementRow(parsed: ReturnType<typeof parseLine>) {
  return {
    code: parsed.id,
    name: parsed.name,
    type: mapType(parsed.type),
    oblast: parsed.oblast.trim() || null,
    raion: parsed.raion.trim() || null,
    hromada: parsed.hromada.trim() || null,
  };
}

export function splitIntoChunks<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export async function importSettlements(limit?: number) {
  const lines = readSettlementLines().slice(1, limit);
  const rows = lines.map((line) => toSettlementRow(parseLine(line)));

  let written = 0;
  for (const chunk of splitIntoChunks(rows, 1000)) {
    const result = await prisma.settlement.createMany({
      data: chunk,
      skipDuplicates: true,
    });
    written += result.count;
  }

  console.log('записано:', written);
}

await importSettlements();
await prisma.$disconnect();
