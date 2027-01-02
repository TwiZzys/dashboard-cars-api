import { Router } from 'express';

import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import {
  create,
  createReview,
  getMine,
  getOne,
  list,
  listReviews,
  setStatus,
  submit,
  update,
} from './dealers.controller.js';
import {
  createDealerReviewSchema,
  createDealerSchema,
  setDealerStatusSchema,
  updateDealerSchema,
} from './dealers.schemas.js';

export const dealersRouter = Router();

dealersRouter.get('/', list);
dealersRouter.get('/me', requireAuth, getMine);
dealersRouter.get('/:id', optionalAuth, getOne);
dealersRouter.post('/', requireAuth, validateBody(createDealerSchema), create);
dealersRouter.patch(
  '/:id',
  requireAuth,
  validateBody(updateDealerSchema),
  update,
);
dealersRouter.post('/:id/submit', requireAuth, submit);
dealersRouter.patch(
  '/:id/status',
  requireAuth,
  validateBody(setDealerStatusSchema),
  setStatus,
);

dealersRouter.post(
  '/:id/reviews',
  requireAuth,
  validateBody(createDealerReviewSchema),
  createReview,
);
dealersRouter.get('/:id/reviews', listReviews);
