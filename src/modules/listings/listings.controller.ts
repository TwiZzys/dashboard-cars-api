import type { Request, Response } from 'express';

import { HttpError } from '../../lib/http-error.js';
import type { CreateListingInput } from './listings.schemas.js';
import { createListing } from './listings.service.js';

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
