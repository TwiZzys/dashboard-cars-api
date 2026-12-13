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
