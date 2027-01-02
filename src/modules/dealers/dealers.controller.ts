import type { Request, Response } from 'express';

import { HttpError } from '../../lib/http-error.js';
import { pageQuerySchema } from '../listings/listings.schemas.js';
import {
  type CreateDealerInput,
  createDealerReviewSchema,
  dealerParamsSchema,
  listDealersQuerySchema,
  setDealerStatusSchema,
  type UpdateDealerInput,
} from './dealers.schemas.js';
import {
  createDealer,
  createDealerReview,
  getDealerById,
  getMyDealer,
  listDealerReviews,
  listDealers,
  setDealerStatus,
  submitDealer,
  updateDealer,
} from './dealers.service.js';

export async function create(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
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
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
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
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
  }

  const { id } = dealerParamsSchema.parse(req.params);
  const { status, reason } = setDealerStatusSchema.parse(req.body);
  const dealer = await setDealerStatus(id, req.user, status, reason);
  res.json({ dealer });
}

export async function submit(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
  }

  const { id } = dealerParamsSchema.parse(req.params);
  const dealer = await submitDealer(id, req.user);
  res.json({ dealer });
}

export async function createReview(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
  }

  const { id } = dealerParamsSchema.parse(req.params);
  const input = createDealerReviewSchema.parse(req.body);
  const review = await createDealerReview(id, req.user.userId, input);
  res.status(201).json({ review });
}
export async function listReviews(req: Request, res: Response) {
  const { id } = dealerParamsSchema.parse(req.params);
  const { page, limit } = pageQuerySchema.parse(req.query);
  const result = await listDealerReviews(id, { page, limit });
  res.json(result);
}

export async function getMine(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
  }

  const dealer = await getMyDealer(req.user.userId);
  res.json({ dealer });
}
