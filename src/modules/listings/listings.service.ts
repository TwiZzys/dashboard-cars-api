import { HttpError } from '../../lib/http-error.js';
import { prisma } from '../../lib/prisma.js';
import type { CreateListingInput } from './listings.schemas.js';

export function createListing(userId: number, input: CreateListingInput) {
  return prisma.listing.create({
    data: {
      ...input,
      userId,
    },
  });
}

export async function getListingById(id: number) {
  const listing = await prisma.listing.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, phone: true } },
    },
  });

  if (!listing) {
    throw new HttpError(404, 'Listing not found');
  }

  return listing;
}
