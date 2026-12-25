import { Router } from 'express';

import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import { sensitiveLimiter, viewLimiter } from '../../middleware/rate-limit.js';
import { uploadImages } from '../../middleware/upload.js';
import { validateBody } from '../../middleware/validate.js';
import {
  addImages,
  create,
  getOne,
  list,
  moderate,
  moderationQueue,
  remove,
  removeImage,
  report,
  setCover,
  setVin,
  update,
  view,
} from './listings.controller.js';
import {
  createListingSchema,
  moderateListingSchema,
  reportListingSchema,
  updateListingSchema,
} from './listings.schemas.js';

export const listingsRouter = Router();

listingsRouter.get('/', list);
listingsRouter.get('/moderation', requireAuth, moderationQueue);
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
listingsRouter.patch(
  '/:id/moderation',
  requireAuth,
  validateBody(moderateListingSchema),
  moderate,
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

listingsRouter.post('/:id/view', optionalAuth, viewLimiter, view);

listingsRouter.patch('/:id/vin', requireAuth, setVin);
