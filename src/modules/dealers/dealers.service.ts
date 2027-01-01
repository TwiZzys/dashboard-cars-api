import { Prisma, type Role } from '../../generated/prisma/client.js';
import { HttpError } from '../../lib/http-error.js';
import { prisma } from '../../lib/prisma.js';
import type {
  CreateDealerInput,
  CreateDealerReviewInput,
  ListDealersQuery,
  UpdateDealerInput,
} from './dealers.schemas.js';

export async function getDealerForReview(id: number) {
  const dealer = await prisma.dealer.findUnique({ where: { id } });

  if (dealer?.status !== 'VERIFIED') {
    throw new HttpError(404, 'Dealer not found');
  }

  return dealer;
}

export async function getRatingSummary(dealerId: number) {
  const result = await prisma.dealerReview.aggregate({
    where: { dealerId },
    _avg: { rating: true },
    _count: { _all: true },
  });

  return {
    avgRating: result._avg.rating,
    reviewsCount: result._count._all,
  };
}

export async function createDealer(userId: number, input: CreateDealerInput) {
  const existing = await prisma.dealer.findUnique({
    where: { userId },
  });

  if (existing) {
    throw new HttpError(409, 'Dealer already exists');
  }

  return prisma.dealer.create({
    data: { ...input, userId },
  });
}

export async function updateDealer(
  id: number,
  actor: { userId: number; role: Role },
  input: UpdateDealerInput,
) {
  const dealer = await prisma.dealer.findUnique({ where: { id } });

  if (!dealer) {
    throw new HttpError(404, 'Dealer not found');
  }

  if (dealer.userId !== actor.userId && actor.role !== 'ADMIN') {
    throw new HttpError(403, 'You can only modify your own dealer');
  }

  const isVerified = dealer.status === 'VERIFIED';

  return prisma.dealer.update({
    where: { id },
    data: {
      ...input,
      ...(isVerified && { status: 'PENDING', verifiedAt: null }),
    },
  });
}

export async function submitDealer(
  id: number,
  actor: { userId: number; role: Role },
) {
  const dealer = await prisma.dealer.findUnique({ where: { id } });

  if (!dealer) {
    throw new HttpError(404, 'Dealer not found');
  }

  if (dealer.userId !== actor.userId && actor.role !== 'ADMIN') {
    throw new HttpError(403, 'You can only modify your own dealer');
  }

  if (dealer.status === 'VERIFIED') {
    throw new HttpError(409, 'Verified dealer cannot be submitted again');
  }

  if (dealer.status === 'REJECTED') {
    return prisma.dealer.update({
      where: { id },
      data: { status: 'PENDING', rejectionReason: null },
    });
  }

  return dealer;
}

export async function setDealerStatus(
  id: number,
  actor: { userId: number; role: Role },
  status: 'VERIFIED' | 'REJECTED',
  reason: string | undefined,
) {
  if (actor.role !== 'ADMIN') {
    throw new HttpError(403, 'Admins only');
  }

  const dealer = await prisma.dealer.findUnique({ where: { id } });

  if (!dealer) {
    throw new HttpError(404, 'Dealer not found');
  }

  if (status === 'VERIFIED') {
    return prisma.dealer.update({
      where: { id },
      data: {
        status: 'VERIFIED',
        verifiedAt: new Date(),
        rejectionReason: null,
      },
    });
  }

  return prisma.dealer.update({
    where: { id },
    data: { status: 'REJECTED', verifiedAt: null, rejectionReason: reason },
  });
}

function getDealerOrderBy(
  sort: ListDealersQuery['sort'],
): Prisma.DealerOrderByWithRelationInput[] {
  switch (sort) {
    case 'name':
      return [{ name: 'asc' }, { id: 'desc' }];
    case 'city':
      return [{ settlement: { name: 'asc' } }, { name: 'asc' }, { id: 'desc' }];
    default:
      return [
        { reviewsCount: 'desc' },
        { avgRating: { sort: 'desc', nulls: 'last' } },
        { name: 'asc' },
        { id: 'desc' },
      ];
  }
}

export async function listDealers(query: ListDealersQuery) {
  const where: Prisma.DealerWhereInput = {
    status: 'VERIFIED',
    settlementCode: query.settlementCode,
    brands: query.brand ? { has: query.brand } : undefined,
    ...(query.q && {
      OR: [
        { name: { contains: query.q, mode: 'insensitive' } },
        { settlement: { name: { contains: query.q, mode: 'insensitive' } } },
      ],
    }),
  };

  const [items, total] = await prisma.$transaction([
    prisma.dealer.findMany({
      where,
      orderBy: getDealerOrderBy(query.sort),
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      include: { settlement: true },
    }),
    prisma.dealer.count({ where }),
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

export async function getDealerById(
  id: number,
  viewer?: { userId: number; role: Role },
) {
  const dealer = await prisma.dealer.findUnique({
    where: { id },
    include: { settlement: true },
  });

  const isOwnerOrAdmin =
    viewer !== undefined &&
    (dealer?.userId === viewer.userId || viewer.role === 'ADMIN');

  if (!dealer || (dealer.status !== 'VERIFIED' && !isOwnerOrAdmin)) {
    throw new HttpError(404, 'Dealer not found');
  }

  const summary = await getRatingSummary(dealer.id);

  return { ...dealer, ...summary };
}

export async function createDealerReview(
  dealerId: number,
  authorId: number,
  input: CreateDealerReviewInput,
) {
  const dealer = await getDealerForReview(dealerId);

  if (dealer.userId === authorId) {
    throw new HttpError(403, 'You cannot review your own dealer');
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const review = await tx.dealerReview.create({
        data: { ...input, dealerId, authorId },
      });

      const stats = await tx.dealerReview.aggregate({
        where: { dealerId },
        _avg: { rating: true },
        _count: { _all: true },
      });

      await tx.dealer.update({
        where: { id: dealerId },
        data: {
          avgRating: stats._avg.rating,
          reviewsCount: stats._count._all,
        },
      });

      return review;
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      throw new HttpError(409, 'You have already reviewed this dealer');
    }
    throw err;
  }
}

export async function listDealerReviews(
  dealerId: number,
  query: { page: number; limit: number },
) {
  await getDealerForReview(dealerId);

  const where = { dealerId };

  const [items, total, summary] = await prisma.$transaction([
    prisma.dealerReview.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.dealerReview.count({ where }),
    prisma.dealerReview.aggregate({
      where,
      _avg: { rating: true },
      _count: { _all: true },
    }),
  ]);

  return {
    items,
    summary: {
      avgRating: summary._avg.rating,
      reviewsCount: summary._count._all,
    },
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}
