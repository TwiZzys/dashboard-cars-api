import type { Request, Response } from 'express';

import { HttpError } from '../../lib/http-error.js';
import { getViewer } from '../../lib/viewer.js';
import { reportListing } from './listings.reports.js';
import {
  type CreateListingInput,
  listingImageParamsSchema,
  listingParamsSchema,
  listListingsQuerySchema,
  type ModerateListingInput,
  pageQuerySchema,
  type ReportListingInput,
  type UpdateListingInput,
  vinStatusSchema,
} from './listings.schemas.js';
import {
  addListingImages,
  createListing,
  deleteListing,
  deleteListingImage,
  getListingById,
  listListings,
  listModerationQueue,
  moderateListing,
  registerView,
  setCoverImage,
  setVinStatus,
  updateListing,
} from './listings.service.js';

export async function create(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
  }

  const listing = await createListing(
    req.user.userId,
    req.body as CreateListingInput,
  );
  res.status(201).json({ listing });
}

export async function getOne(req: Request, res: Response) {
  const { id } = listingParamsSchema.parse(req.params);
  const listing = await getListingById(id, req.user);
  res.json({ listing });
}

export async function list(req: Request, res: Response) {
  const query = listListingsQuerySchema.parse(req.query);
  const result = await listListings(query);
  res.json(result);
}

export async function moderationQueue(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
  }
  if (req.user.role !== 'MODERATOR' && req.user.role !== 'ADMIN') {
    throw new HttpError(403, 'Moderators only', 'MODERATOR_ONLY');
  }

  const { page, limit } = pageQuerySchema.parse(req.query);
  const items = await listModerationQueue(page, limit);
  res.json({ items });
}

export async function moderate(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
  }

  const { id } = listingParamsSchema.parse(req.params);
  const { status } = req.body as ModerateListingInput;
  const listing = await moderateListing(id, status, req.user);
  res.json({ listing });
}

export async function update(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
  }

  const { id } = listingParamsSchema.parse(req.params);
  const listing = await updateListing(
    id,
    req.user,
    req.body as UpdateListingInput,
  );
  res.json({ listing });
}

export async function remove(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
  }

  const { id } = listingParamsSchema.parse(req.params);
  await deleteListing(id, req.user);
  res.status(204).send();
}

export async function addImages(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
  }

  const { id } = listingParamsSchema.parse(req.params);

  // multer віддає масив, якщо файли прийшли через .array()
  const files = req.files;
  if (!Array.isArray(files) || files.length === 0) {
    throw new HttpError(400, 'No images provided', 'NO_IMAGES');
  }

  const images = await addListingImages(id, req.user, files);
  res.status(201).json({ images });
}

export async function setCover(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
  }

  const { id, imageId } = listingImageParamsSchema.parse(req.params);
  await setCoverImage(id, imageId, req.user);
  res.status(204).send();
}

export async function removeImage(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
  }

  const { id, imageId } = listingImageParamsSchema.parse(req.params);
  await deleteListingImage(id, imageId, req.user);
  res.status(204).send();
}

export async function report(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
  }

  const { id } = listingParamsSchema.parse(req.params);
  const result = await reportListing(
    id,
    req.user.userId,
    req.body as ReportListingInput,
  );
  res.status(201).json(result);
}

export async function view(req: Request, res: Response) {
  const { id } = listingParamsSchema.parse(req.params);
  const viewerKey = getViewer(req);

  if (!viewerKey) {
    throw new HttpError(400, 'Viewer identity required', 'VIEWER_REQUIRED');
  }

  const result = await registerView(id, viewerKey);
  res.json(result);
}

export async function setVin(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, 'Authentication required', 'AUTH_REQUIRED');
  }

  const { id } = listingParamsSchema.parse(req.params);
  const { status } = vinStatusSchema.parse(req.body);
  const vinCheck = await setVinStatus(id, status, req.user);
  res.json({ vinCheck });
}
