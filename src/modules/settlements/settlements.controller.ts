import type { Request, Response } from 'express';

import { searchSettlementsSchema } from './settlements.schemas.js';
import { listOblasts, searchSettlements } from './settlements.service.js';

export async function search(req: Request, res: Response) {
  const query = searchSettlementsSchema.parse(req.query);
  const items = await searchSettlements(query);
  res.json({ items });
}

export async function oblasts(_req: Request, res: Response) {
  const items = await listOblasts();
  res.json({ items });
}
