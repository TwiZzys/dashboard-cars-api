import { z } from 'zod';

export const searchSettlementsSchema = z.object({
  q: z.string().trim().min(2),
});

export type SearchSettlementsInput = z.infer<typeof searchSettlementsSchema>;
