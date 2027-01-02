import { randomUUID } from 'node:crypto';

import { env } from '../../config/env.js';
import type { Role } from '../../generated/prisma/client.js';
import { Prisma } from '../../generated/prisma/client.js';
import { HttpError } from '../../lib/http-error.js';
import { isAllowedImage, makeVariants } from '../../lib/image.js';
import { prisma } from '../../lib/prisma.js';
import { deleteObject, uploadObject } from '../../lib/s3.js';
import type {
  CreateListingInput,
  ListListingsQuery,
  UpdateListingInput,
} from './listings.schemas.js';

type Actor = { userId: number; role: Role };

const MAX_IMAGES_PER_LISTING = 10;

function isModerator(role: Role) {
  return role === 'MODERATOR' || role === 'ADMIN';
}

// Ключ у базі це базове ім'я без розширення: listingId/uuid
function imageSources(baseKey: string) {
  return {
    avif: `${env.S3_PUBLIC_URL}/${baseKey}.avif`,
    webp: `${env.S3_PUBLIC_URL}/${baseKey}.webp`,
    fallback: `${env.S3_PUBLIC_URL}/${baseKey}.jpg`,
  };
}

// Перетворює оголошення з масивом listingImages (максимум одне фото)
// на картку з полем cover: три адреси або null
function toListingCard<T extends { listingImages: { key: string }[] }>(
  listing: T,
) {
  const { listingImages, ...rest } = listing;
  const first = listingImages[0];

  return {
    ...rest,
    cover: first ? imageSources(first.key) : null,
  };
}

export function createListing(userId: number, input: CreateListingInput) {
  const { vin, ...listingData } = input;

  return prisma.listing.create({
    data: {
      ...listingData,
      currency: input.currency ?? 'USD',
      category: input.category ?? 'CAR',
      userId,
      ...(vin ? { vinCheck: { create: { vin } } } : {}),
    },
    include: { vinCheck: true },
  });
}

export async function getListingById(
  id: number,
  viewer?: { userId: number; role: Role },
) {
  const listing = await prisma.listing.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, phone: true } },
      settlement: true,
      listingImages: {
        orderBy: { position: 'asc' },
      },
    },
  });

  const canSeeHidden = viewer !== undefined && isModerator(viewer.role);

  if (!listing || (listing.status === 'HIDDEN' && !canSeeHidden)) {
    throw new HttpError(404, 'Listing not found', 'LISTING_NOT_FOUND');
  }

  const { listingImages, ...rest } = listing;

  return {
    ...rest,
    images: listingImages.map((img) => ({
      id: img.id,
      position: img.position,
      sources: imageSources(img.key),
    })),
  };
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
    settlementCode: query.settlementCode,
    category: query.category,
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
      include: {
        listingImages: {
          orderBy: { position: 'asc' },
          take: 1,
        },
        settlement: true,
      },
    }),
    prisma.listing.count({ where }),
  ]);

  return {
    items: items.map(toListingCard),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

export function listModerationQueue(page: number, limit: number) {
  return prisma.listing.findMany({
    where: { status: 'HIDDEN' },
    orderBy: { updatedAt: 'desc' },
    skip: (page - 1) * limit,
    take: limit,
    include: { listingReports: { select: { reason: true } } },
  });
}

export async function assertCanModify(id: number, actor: Actor) {
  const listing = await prisma.listing.findUnique({ where: { id } });

  if (!listing) {
    throw new HttpError(404, 'Listing not found', 'LISTING_NOT_FOUND');
  }

  if (listing.userId !== actor.userId && actor.role !== 'ADMIN') {
    throw new HttpError(
      403,
      'You can only modify your own listings',
      'LISTING_NOT_OWNER',
    );
  }

  return listing;
}

export async function updateListing(
  id: number,
  actor: Actor,
  input: UpdateListingInput,
) {
  const listing = await assertCanModify(id, actor);

  // прихований оголошення змінює лише модерація
  if (listing.status === 'HIDDEN' && !isModerator(actor.role)) {
    throw new HttpError(
      403,
      'Hidden listing can only be changed by moderation',
      'LISTING_HIDDEN',
    );
  }

  // автор не може ні показати, ні приховати оголошення: статус HIDDEN
  // належить модерації
  if (!isModerator(actor.role) && input.status === 'HIDDEN') {
    throw new HttpError(
      403,
      'Only moderators can hide a listing',
      'MODERATOR_ONLY',
    );
  }

  return prisma.listing.update({
    where: { id },
    data: input,
  });
}

export async function moderateListing(
  id: number,
  status: 'ACTIVE' | 'HIDDEN',
  actor: Actor,
) {
  if (!isModerator(actor.role)) {
    throw new HttpError(403, 'Moderators only', 'MODERATOR_ONLY');
  }

  const listing = await prisma.listing.findUnique({ where: { id } });
  if (!listing) {
    throw new HttpError(404, 'Listing not found', 'LISTING_NOT_FOUND');
  }

  return prisma.listing.update({
    where: { id },
    data: { status },
  });
}

export async function deleteListing(id: number, actor: Actor) {
  await assertCanModify(id, actor);

  // 1. збираємо базові ключі фото, поки рядки ще є в базі
  const images = await prisma.listingImage.findMany({
    where: { listingId: id },
    select: { key: true },
  });

  // 2. видаляємо оголошення; фото в базі підуть каскадом
  await prisma.listing.delete({ where: { id } });

  // 3. чистимо сховище; помилки не ламають відповідь,
  // бо оголошення вже видалене, залишки можна прибрати пізніше
  const s3Keys = images.flatMap((img) => [
    `${img.key}.avif`,
    `${img.key}.webp`,
    `${img.key}.jpg`,
  ]);

  const results = await Promise.allSettled(s3Keys.map((k) => deleteObject(k)));
  const failed = results.filter((r) => r.status === 'rejected').length;
  if (failed > 0) {
    console.error(`Failed to delete ${failed} of ${s3Keys.length} S3 objects`);
  }
}

export async function addListingImages(
  listingId: number,
  actor: Actor,
  files: Express.Multer.File[],
) {
  await assertCanModify(listingId, actor);

  const existing = await prisma.listingImage.count({ where: { listingId } });
  if (existing + files.length > MAX_IMAGES_PER_LISTING) {
    throw new HttpError(
      400,
      `A listing can have at most ${MAX_IMAGES_PER_LISTING} images`,
      'LISTING_LIMIT_REACHED',
    );
  }

  // 1. перевіряємо всі файли до будь-якого запису
  for (const file of files) {
    if (!(await isAllowedImage(file.buffer))) {
      throw new HttpError(
        400,
        'Only JPEG, PNG, WebP and AVIF images are allowed',
        'IMAGE_TYPE_INVALID',
      );
    }
  }

  // 2. створюємо варіанти і вантажимо в S3; 3. пишемо в базу
  const baseKeys: string[] = [];
  const uploadedKeys: string[] = [];
  try {
    for (const file of files) {
      const variants = await makeVariants(file.buffer);
      const baseKey = `${listingId}/${randomUUID()}`;

      await Promise.all([
        uploadObject(`${baseKey}.avif`, variants.avif, 'image/avif'),
        uploadObject(`${baseKey}.webp`, variants.webp, 'image/webp'),
        uploadObject(`${baseKey}.jpg`, variants.jpeg, 'image/jpeg'),
      ]);

      uploadedKeys.push(`${baseKey}.avif`, `${baseKey}.webp`, `${baseKey}.jpg`);
      baseKeys.push(baseKey);
    }

    await prisma.listingImage.createMany({
      data: baseKeys.map((baseKey, i) => ({
        key: baseKey,
        listingId,
        position: existing + i,
      })),
    });
  } catch (err) {
    // база не записалась, тож файли в S3 стали сиротами: прибираємо їх
    await Promise.allSettled(uploadedKeys.map((k) => deleteObject(k)));
    throw err;
  }

  const images = await prisma.listingImage.findMany({
    where: { listingId },
    orderBy: { position: 'asc' },
  });

  return images.map((img) => ({
    id: img.id,
    position: img.position,
    sources: imageSources(img.key),
  }));
}

export async function setCoverImage(
  listingId: number,
  imageId: number,
  actor: Actor,
) {
  await assertCanModify(listingId, actor);

  const target = await prisma.listingImage.findFirst({
    where: { id: imageId, listingId },
  });
  if (!target) {
    throw new HttpError(404, 'Image not found', 'IMAGE_NOT_FOUND');
  }

  const cover = await prisma.listingImage.findFirst({
    where: { listingId },
    orderBy: { position: 'asc' },
  });

  if (!cover || cover.id === target.id) {
    return;
  }

  // міняємо позиції місцями, обидва запити в одній транзакції
  await prisma.$transaction([
    prisma.listingImage.update({
      where: { id: target.id },
      data: { position: cover.position },
    }),
    prisma.listingImage.update({
      where: { id: cover.id },
      data: { position: target.position },
    }),
  ]);
}

export async function deleteListingImage(
  listingId: number,
  imageId: number,
  actor: Actor,
) {
  await assertCanModify(listingId, actor);

  const target = await prisma.listingImage.findFirst({
    where: { id: imageId, listingId },
  });
  if (!target) {
    throw new HttpError(404, 'Image not found', 'IMAGE_NOT_FOUND');
  }

  // 1. видаляємо рядок
  await prisma.listingImage.delete({ where: { id: target.id } });

  // 2. перенумеровуємо залишки: 0, 1, 2... без пропусків
  const rest = await prisma.listingImage.findMany({
    where: { listingId },
    orderBy: { position: 'asc' },
    select: { id: true },
  });

  await prisma.$transaction(
    rest.map((img, i) =>
      prisma.listingImage.update({
        where: { id: img.id },
        data: { position: i },
      }),
    ),
  );

  // 3. чистимо сховище; помилки логуємо, відповідь уже можна віддавати
  const s3Keys = [
    `${target.key}.avif`,
    `${target.key}.webp`,
    `${target.key}.jpg`,
  ];
  const results = await Promise.allSettled(s3Keys.map((k) => deleteObject(k)));
  const failed = results.filter((r) => r.status === 'rejected').length;
  if (failed > 0) {
    console.error(`Failed to delete ${failed} of ${s3Keys.length} S3 objects`);
  }
}

export async function registerView(listingId: number, viewerKey: string) {
  const target = await prisma.listing.findUnique({
    where: { id: listingId },
  });

  if (target?.status !== 'ACTIVE') {
    throw new HttpError(404, 'Listing not found', 'LISTING_NOT_FOUND');
  }

  // Автор не накручує власне оголошення
  if (viewerKey === `user:${target.userId}`) {
    return { viewsCount: target.viewsCount };
  }

  // Сьогоднішня дата без часу, щоб унікальний індекс за добу працював
  const today = new Date(new Date().toDateString());

  try {
    return await prisma.$transaction(async (tx) => {
      await tx.listingView.create({
        data: { listingId, viewerKey, day: today },
      });

      const updated = await tx.listing.update({
        where: { id: listingId },
        data: { viewsCount: { increment: 1 } },
      });

      return { viewsCount: updated.viewsCount };
    });
  } catch (err) {
    // Дубль за добу: перегляд уже був, лічильник не змінюємо
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      return { viewsCount: target.viewsCount };
    }
    throw err;
  }
}

export async function setVinStatus(
  listingId: number,
  status: 'VERIFIED' | 'REJECTED',
  actor: Actor,
) {
  if (actor.role !== 'ADMIN') {
    throw new HttpError(403, 'Admins only', 'ADMIN_ONLY');
  }

  const vinCheck = await prisma.vinCheck.findUnique({ where: { listingId } });
  if (!vinCheck) {
    throw new HttpError(404, 'VIN not found for this listing', 'VIN_NOT_FOUND');
  }

  return prisma.vinCheck.update({
    where: { listingId },
    data: {
      status,
      verifiedAt: status === 'VERIFIED' ? new Date() : null,
    },
  });
}
