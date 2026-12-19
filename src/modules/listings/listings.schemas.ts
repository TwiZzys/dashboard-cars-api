import { z } from 'zod';

import {
  BodyType,
  Currency,
  FuelType,
  ListingStatus,
  ReportReason,
  Transmission,
} from '../../generated/prisma/client.js';

const currentYear = new Date().getFullYear();

export const createListingSchema = z.object({
  title: z.string().trim().min(5).max(100),
  description: z.string().trim().min(10).max(5000),
  price: z.number().int().positive().max(100_000_000),
  currency: z.enum(Currency).default('USD'),
  brand: z.string().trim().min(1).max(50),
  model: z.string().trim().min(1).max(50),
  year: z
    .number()
    .int()
    .min(1950)
    .max(currentYear + 1),
  mileage: z.number().int().min(0).max(3_000_000),
  fuelType: z.enum(FuelType),
  transmission: z.enum(Transmission),
  bodyType: z.enum(BodyType),
  city: z.string().trim().min(2).max(100),
});

export type CreateListingInput = z.infer<typeof createListingSchema>;

export const listingParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const listingImageParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
  imageId: z.coerce.number().int().positive(),
});

export const listListingsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  brand: z.string().trim().min(1).optional(),
  model: z.string().trim().min(1).optional(),
  city: z.string().trim().min(1).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  minYear: z.coerce.number().int().optional(),
  maxYear: z.coerce.number().int().optional(),
  fuelType: z.enum(FuelType).optional(),
  transmission: z.enum(Transmission).optional(),
  bodyType: z.enum(BodyType).optional(),
  sort: z
    .enum(['newest', 'price_asc', 'price_desc', 'year_desc', 'mileage_asc'])
    .default('newest'),
});

export type ListListingsQuery = z.infer<typeof listListingsQuerySchema>;

export const updateListingSchema = createListingSchema
  .omit({ currency: true })
  .partial()
  .extend({
    currency: z.enum(Currency).optional(),
    status: z.enum(ListingStatus).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required',
    path: ['body'],
  });

export type UpdateListingInput = z.infer<typeof updateListingSchema>;

export const reportListingSchema = z.object({
  reason: z.enum(ReportReason),
});

export type ReportListingInput = z.infer<typeof reportListingSchema>;

export const moderateListingSchema = z.object({
  status: z.enum(['ACTIVE', 'HIDDEN']),
});

export type ModerateListingInput = z.infer<typeof moderateListingSchema>;
