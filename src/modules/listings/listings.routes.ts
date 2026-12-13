import { Router } from 'express';

import { requireAuth } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { create, getOne, list, remove, update } from './listings.controller.js';
import {
  createListingSchema,
  updateListingSchema,
} from './listings.schemas.js';

export const listingsRouter = Router();

listingsRouter.post(
  '/',
  requireAuth,
  validateBody(createListingSchema),
  create,
);

listingsRouter.get('/:id', getOne);
listingsRouter.get('/', list);

listingsRouter.patch(
  '/:id',
  requireAuth,
  validateBody(updateListingSchema),
  update,
);
listingsRouter.delete('/:id', requireAuth, remove);
