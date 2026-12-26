import { Router } from 'express';

import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import {
  create,
  getOne,
  list,
  setStatus,
  submit,
  update,
} from './dealers.controller.js';
import {
  createDealerSchema,
  setDealerStatusSchema,
  updateDealerSchema,
} from './dealers.schemas.js';

export const dealersRouter = Router();

dealersRouter.get('/', list);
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
