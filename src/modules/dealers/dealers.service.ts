import { Prisma, type Role } from '../../generated/prisma/client.js';
import { HttpError } from '../../lib/http-error.js';
import { prisma } from '../../lib/prisma.js';
import type {
  CreateDealerInput,
  CreateDealerReviewInput,
  ListDealersQuery,
  UpdateDealerInput,
} from './dealers.schemas.js';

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

export async function listDealers(query: ListDealersQuery) {
  const where: Prisma.DealerWhereInput = {
    status: 'VERIFIED',
    settlementCode: query.settlementCode,
    brands: query.brand ? { has: query.brand } : undefined,
  };

  const [items, total] = await prisma.$transaction([
    prisma.dealer.findMany({
      where,
      orderBy: [{ name: 'asc' }, { id: 'desc' }],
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

  return dealer;
}

export const getDealerForReview = async (id: number) => {
  const dealer = await prisma.dealer.findUnique({
    where: { id },
  });

  if (dealer?.status !== 'VERIFIED') {
    throw new HttpError(404, 'Dealer not found');
  }

  return dealer;
};

export const createDealerReview = async (
  dealerId: number,
  authorId: number,
  input: CreateDealerReviewInput,
) => {
  const dealer = await getDealerForReview(dealerId);

  if (dealer.userId === authorId) {
    throw new HttpError(403, 'You cannot review your own dealer');
  }

  try {
    return await prisma.dealerReview.create({
      data: { ...input, dealerId, authorId },
    });
  } catch (err) {
    // Дубль: користувач уже залишив відгук цьому салону
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      throw new HttpError(409, 'You have already reviewed this dealer');
    }
    throw err;
  }
};

// listReviews(dealerId, query): перевіряє салон через ту саму функцію, потім повертає відгуки з пагінацією (сортування від нових до старих), з items і meta як в інших списках.
// getRatingSummary(dealerId): рахує avgRating і reviewsCount через агрегацію по dealerReview (середнє по полю rating і кількість). Якщо відгуків немає, avgRating має бути null, а не 0.
// Додавання рейтингу до салону: або окремо в getDealerById і в списку салонів, або як окремий ендпоінт. Для першої версії краще додати в getDealerById і в listDealers, щоб фронт одразу бачив рейтинг у картці.
//
//   Після кожної функції перевіряй yarn tsc --noEmit. Почни з кроку 1 і скинь, якщо щось незрозуміло.
