import { Prisma } from '../../generated/prisma/client.js';
import { HttpError } from '../../lib/http-error.js';
import { prisma } from '../../lib/prisma.js';
import type { ReportListingInput } from './listings.schemas.js';

export const REPORTS_TO_HIDE = 3;

export async function reportListing(
  listingId: number,
  userId: number,
  input: ReportListingInput,
) {
  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    select: { id: true, userId: true, status: true },
  });

  if (listing?.status !== 'ACTIVE') {
    throw new HttpError(404, 'Listing not found', 'LISTING_NOT_FOUND');
  }

  if (listing.userId === userId) {
    throw new HttpError(
      400,
      'You cannot report your own listing',
      'CANNOT_REPORT_OWN_LISTING',
    );
  }

  try {
    await prisma.listingReport.create({
      data: { listingId, userId, reason: input.reason },
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      throw new HttpError(
        409,
        'You have already reported this listing',
        'LISTING_ALREADY_REPORTED',
      );
    }
    throw err;
  }

  const count = await prisma.listingReport.count({ where: { listingId } });

  if (count >= REPORTS_TO_HIDE) {
    // оновлюємо лише активні, щоб не перезаписати SOLD або ARCHIVED
    await prisma.listing.updateMany({
      where: { id: listingId, status: 'ACTIVE' },
      data: { status: 'HIDDEN' },
    });
  }

  return { reports: count, hidden: count >= REPORTS_TO_HIDE };
}
