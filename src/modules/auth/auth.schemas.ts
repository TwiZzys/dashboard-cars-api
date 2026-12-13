import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(8).max(72),
  name: z.string().trim().min(2).max(50),
  phone: z.string().trim().min(5).max(20).optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
