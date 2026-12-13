import type { Request, Response } from 'express';

import { HttpError } from '../../lib/http-error.js';
import {
  type CreateListingInput,
  listingParamsSchema,
} from './listings.schemas.js';
import { createListing, getListingById } from './listings.service.js';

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
