import type { Request, Response } from 'express';

import { HttpError } from '../../lib/http-error.js';
import {
  type CreateListingInput,
  listingIdSchema,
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
  const id = listingIdSchema.parse(req.params.id);
  const listing = await getListingById(id);
  res.json({ listing });
}
