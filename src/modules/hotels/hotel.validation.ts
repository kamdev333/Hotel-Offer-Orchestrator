import { z } from 'zod';

const price = z.coerce.number().finite().nonnegative();

export const hotelQuerySchema = z
  .object({
    city: z
      .string({ required_error: 'city is required' })
      .trim()
      .min(1, 'city is required')
      .max(64)
      .regex(/^[\p{L}][\p{L}\s'.-]*$/u, 'city contains invalid characters'),
    minPrice: price.optional(),
    maxPrice: price.optional(),
  })
  .refine((q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice, {
    message: 'minPrice must be less than or equal to maxPrice',
    path: ['minPrice'],
  });

export type HotelQueryInput = z.infer<typeof hotelQuerySchema>;
