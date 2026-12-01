import { describe, expect, it } from 'vitest';
import { hotelQuerySchema } from './hotel.validation';

describe('hotelQuerySchema', () => {
  it('accepts city only', () => {
    expect(hotelQuerySchema.parse({ city: ' Delhi ' })).toEqual({ city: 'Delhi' });
  });

  it('coerces price bounds from strings', () => {
    expect(hotelQuerySchema.parse({ city: 'delhi', minPrice: '1000', maxPrice: '2000' })).toMatchObject({
      minPrice: 1000,
      maxPrice: 2000,
    });
  });

  it('rejects missing city, bad numbers and inverted ranges', () => {
    expect(hotelQuerySchema.safeParse({}).success).toBe(false);
    expect(hotelQuerySchema.safeParse({ city: 'delhi', minPrice: 'abc' }).success).toBe(false);
    expect(hotelQuerySchema.safeParse({ city: 'delhi', minPrice: '-5' }).success).toBe(false);
    expect(hotelQuerySchema.safeParse({ city: 'delhi', minPrice: '9', maxPrice: '1' }).success).toBe(false);
  });

  it('rejects keys that could be abused in Redis key names', () => {
    expect(hotelQuerySchema.safeParse({ city: 'delhi:*' }).success).toBe(false);
  });
});
