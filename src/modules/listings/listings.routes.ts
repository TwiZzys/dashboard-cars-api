import { Router } from 'express';

import { requireAuth } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { create, getOne, list } from './listings.controller.js';
import { createListingSchema } from './listings.schemas.js';

export const listingsRouter = Router();

listingsRouter.post(
  '/',
  requireAuth,
  validateBody(createListingSchema),
  create,
);

listingsRouter.get('/:id', getOne);
listingsRouter.get('/', list);
