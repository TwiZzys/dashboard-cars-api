import type { Request, Response } from 'express';

import { HttpError } from '../../lib/http-error.js';
import {
  type CreateDealerInput,
  dealerParamsSchema,
  listDealersQuerySchema,
  setDealerStatusSchema,
  type UpdateDealerInput,
} from './dealers.schemas.js';
import {
  createDealer,
  getDealerById,
  listDealers,
  setDealerStatus,
  submitDealer,
  updateDealer,
} from './dealers.service.js';

export async function create(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required');
  }

  const dealer = await createDealer(
    req.user.userId,
    req.body as CreateDealerInput,
  );
  res.status(201).json({ dealer });
}

export async function getOne(req: Request, res: Response) {
  const { id } = dealerParamsSchema.parse(req.params);
  const dealer = await getDealerById(id, req.user);
  res.json({ dealer });
}

export async function list(req: Request, res: Response) {
  const query = listDealersQuerySchema.parse(req.query);
  const result = await listDealers(query);
  res.json(result);
}

export async function update(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required');
  }

  const { id } = dealerParamsSchema.parse(req.params);
  const dealer = await updateDealer(
    id,
    req.user,
    req.body as UpdateDealerInput,
  );
  res.json({ dealer });
}

export async function setStatus(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required');
  }

  const { id } = dealerParamsSchema.parse(req.params);
  const { status, reason } = setDealerStatusSchema.parse(req.body);
  const dealer = await setDealerStatus(id, req.user, status, reason);
  res.json({ dealer });
}

export async function submit(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required');
  }

  const { id } = dealerParamsSchema.parse(req.params);
  const dealer = await submitDealer(id, req.user);
  res.json({ dealer });
}
