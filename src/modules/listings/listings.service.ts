import type { Prisma } from '../../generated/prisma/client.js';
import { HttpError } from '../../lib/http-error.js';
import { prisma } from '../../lib/prisma.js';
import type {
  CreateListingInput,
  ListListingsQuery,
} from './listings.schemas.js';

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

const orderByMap = {
  newest: { createdAt: 'desc' },
  price_asc: { price: 'asc' },
  price_desc: { price: 'desc' },
  year_desc: { year: 'desc' },
  mileage_asc: { mileage: 'asc' },
} satisfies Record<
  ListListingsQuery['sort'],
  Prisma.ListingOrderByWithRelationInput
>;

export async function listListings(query: ListListingsQuery) {
  const where: Prisma.ListingWhereInput = {
    status: 'ACTIVE',
    brand: query.brand && { equals: query.brand, mode: 'insensitive' },
    model: query.model && { equals: query.model, mode: 'insensitive' },
    city: query.city && { equals: query.city, mode: 'insensitive' },
    price: { gte: query.minPrice, lte: query.maxPrice },
    year: { gte: query.minYear, lte: query.maxYear },
    fuelType: query.fuelType,
    transmission: query.transmission,
    bodyType: query.bodyType,
  };

  const [items, total] = await prisma.$transaction([
    prisma.listing.findMany({
      where,
      orderBy: [orderByMap[query.sort], { id: 'desc' }],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.listing.count({ where }),
  ]);

  return {
    items,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}
