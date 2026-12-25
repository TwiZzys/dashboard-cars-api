import { z } from 'zod';

import {
  BodyType,
  Currency,
  FuelType,
  ListingStatus,
  ReportReason,
  Transmission,
  VehicleCategory,
} from '../../generated/prisma/client.js';
import { isValidPlate, normalizePlate } from '../../lib/plate.js';
import { isValidVin, normalizeVin } from '../../lib/vin.js';

const currentYear = new Date().getFullYear();

// Базова форма без дефолтів: від неї можна безпечно робити partial()
const listingBase = z.object({
  title: z.string().trim().min(5).max(100),
  description: z.string().trim().min(10).max(5000),
  price: z.number().int().positive().max(100_000_000),
  currency: z.enum(Currency).optional(),
  brand: z.string().trim().min(1).max(50),
  model: z.string().trim().min(1).max(50),
  year: z
    .number()
    .int()
    .min(1950)
    .max(currentYear + 1),
  mileage: z.number().int().min(0).max(3_000_000),
  fuelType: z.enum(FuelType),
  settlementCode: z.string().trim().min(1),
  plateNumber: z
    .string()
    .trim()
    .max(20)
    .transform((value) => normalizePlate(value))
    .refine((value) => isValidPlate(value), {
      message: 'Invalid Ukrainian plate number',
    })
    .optional(),
  vin: z
    .string()
    .trim()
    .transform((value) => normalizeVin(value))
    .refine((value) => isValidVin(value), {
      message: 'Invalid VIN format',
    })
    .optional(),
  category: z.enum(VehicleCategory).optional(),
  color: z.string().trim().min(2).max(30).optional(),
  isNew: z.boolean().optional(),
  isImported: z.boolean().optional(),
  importCountry: z.string().trim().min(2).max(60).optional(),
  isCustomsCleared: z.boolean().optional(),
  hasGasEquipment: z.boolean().optional(),
  engineVolume: z.number().int().positive().max(20_000).optional(),
  batteryRange: z.number().int().positive().max(2_000).optional(),
  transmission: z.enum(Transmission).optional(),
  bodyType: z.enum(BodyType).optional(),
});

// Створення: правила залежностей від категорії і палива
export const createListingSchema = listingBase
  .extend({ plateNumber: listingBase.shape.plateNumber.unwrap() })
  .superRefine((data, ctx) => {
    const category = data.category ?? 'CAR';

    if (category === 'CAR') {
      if (!data.transmission) {
        ctx.addIssue({
          code: 'custom',
          path: ['transmission'],
          message: 'Required for cars',
        });
      }
      if (!data.bodyType) {
        ctx.addIssue({
          code: 'custom',
          path: ['bodyType'],
          message: 'Required for cars',
        });
      }
    }

    if (data.fuelType === 'ELECTRIC') {
      if (data.engineVolume !== undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['engineVolume'],
          message: 'Not applicable to electric vehicles',
        });
      }
      if (data.batteryRange === undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['batteryRange'],
          message: 'Required for electric vehicles',
        });
      }
    } else if (data.engineVolume === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['engineVolume'],
        message: 'Required for non-electric vehicles',
      });
    }

    if (data.isImported && !data.importCountry) {
      ctx.addIssue({
        code: 'custom',
        path: ['importCountry'],
        message: 'Required for imported vehicles',
      });
    }

    if (!data.isImported && (data.importCountry || data.isCustomsCleared)) {
      ctx.addIssue({
        code: 'custom',
        path: ['isImported'],
        message: 'Set isImported to use customs fields',
      });
    }
  });

export type CreateListingInput = z.infer<typeof createListingSchema>;

// Оновлення: усі поля необов'язкові, дефолтів немає, значення не скидаються
export const updateListingSchema = listingBase
  .partial()
  .extend({
    status: z.enum(ListingStatus).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required',
    path: ['body'],
  });

export type UpdateListingInput = z.infer<typeof updateListingSchema>;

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
  settlementCode: z.string().trim().min(1).optional(),
  category: z.enum(VehicleCategory).optional(),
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

export const reportListingSchema = z.object({
  reason: z.enum(ReportReason),
});

export type ReportListingInput = z.infer<typeof reportListingSchema>;

export const moderateListingSchema = z.object({
  status: z.enum(['ACTIVE', 'HIDDEN']),
});

export type ModerateListingInput = z.infer<typeof moderateListingSchema>;

export const vinStatusSchema = z.object({
  status: z.enum(['VERIFIED', 'REJECTED']),
});
