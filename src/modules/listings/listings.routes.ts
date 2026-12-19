import { Router } from 'express';

import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import { sensitiveLimiter } from '../../middleware/rate-limit.js';
import { uploadImages } from '../../middleware/upload.js';
import { validateBody } from '../../middleware/validate.js';
import {
  addImages,
  create,
  getOne,
  list,
  remove,
  removeImage,
  report,
  setCover,
  update,
} from './listings.controller.js';
import {
  createListingSchema,
  reportListingSchema,
  updateListingSchema,
} from './listings.schemas.js';

export const listingsRouter = Router();

listingsRouter.get('/', list);
listingsRouter.get('/:id', optionalAuth, getOne);
listingsRouter.post(
  '/',
  requireAuth,
  validateBody(createListingSchema),
  create,
);
listingsRouter.patch(
  '/:id',
  requireAuth,
  validateBody(updateListingSchema),
  update,
);
listingsRouter.delete('/:id', requireAuth, remove);
listingsRouter.post(
  '/:id/images',
  requireAuth,
  uploadImages.array('images', 10),
  addImages,
);
listingsRouter.patch('/:id/images/:imageId', requireAuth, setCover);
listingsRouter.delete('/:id/images/:imageId', requireAuth, removeImage);
listingsRouter.post(
  '/:id/reports',
  requireAuth,
  sensitiveLimiter,
  validateBody(reportListingSchema),
  report,
);
