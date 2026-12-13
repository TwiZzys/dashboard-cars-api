import type { Request, Response } from 'express';

import { HttpError } from '../../lib/http-error.js';
import {
  type CreateListingInput,
  listingParamsSchema,
  listListingsQuerySchema,
} from './listings.schemas.js';
import {
  createListing,
  getListingById,
  listListings,
} from './listings.service.js';

export async function create(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required');
  }

  const listing = await createListing(
    req.user.userId,
    req.body as CreateListingInput,
  );
  res.status(201).json({ listing });
}

export async function getOne(req: Request, res: Response) {
  const { id } = listingParamsSchema.parse(req.params);
  const listing = await getListingById(id);
  res.json({ listing });
}

export async function list(req: Request, res: Response) {
  const query = listListingsQuerySchema.parse(req.query);
  const result = await listListings(query);
  res.json(result);
}
