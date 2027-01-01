import { z } from 'zod';

import { DealerBrand } from '../../generated/prisma/client.js';
import { pageQuerySchema } from '../listings/listings.schemas.js';

export const createDealerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  settlementCode: z.string().trim().min(2).max(20),
  brands: z
    .array(z.enum(DealerBrand))
    .min(1)
    .refine((val) => new Set(val).size === val.length, {
      message: 'Brands must not repeat',
    }),
});

export type CreateDealerInput = z.infer<typeof createDealerSchema>;

export const updateDealerSchema = createDealerSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required',
    path: ['body'],
  });

export type UpdateDealerInput = z.infer<typeof updateDealerSchema>;

export const listDealersQuerySchema = pageQuerySchema.extend({
  settlementCode: z.string().trim().min(1).max(20).optional(),
  brand: z.enum(DealerBrand).optional(),
  q: z.string().trim().min(2).max(100).optional(),
  sort: z.enum(['rating', 'name', 'city']).default('rating'),
});

export type ListDealersQuery = z.infer<typeof listDealersQuerySchema>;

export const dealerParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const setDealerStatusSchema = z
  .object({
    status: z.enum(['VERIFIED', 'REJECTED']),
    reason: z.string().trim().min(1).max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.status === 'REJECTED' && !data.reason) {
      ctx.addIssue({
        code: 'custom',
        path: ['reason'],
        message: 'Rejection reason is required',
      });
    }
  });

export type SetDealerStatusInput = z.infer<typeof setDealerStatusSchema>;

export const createDealerReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  text: z
    .string()
    .trim()
    .max(1000)
    .transform((text) => (text ? text : undefined))
    .optional(),
});

export type CreateDealerReviewInput = z.infer<typeof createDealerReviewSchema>;

//  q: необов'язковий рядок, обрізаний пробіли, мінімум 2 символи, максимум 100. Порожній після обрізання або коротший за 2 символи має давати 400, як у пошуку довідника.
// sort: одне з трьох значень: rating (за замовчуванням), name, city.
//
//   Обидва поля записуй через той самий стиль, що settlementCode у тій самій схемі. Тип ListDealersQuery оновиться сам через z.infer.
