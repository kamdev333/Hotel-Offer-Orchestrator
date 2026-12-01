import type Redis from 'ioredis';
import type { HotelOffer, PriceRange } from '../../domain/hotel.types';
import { normalizeCity, normalizeHotelName } from '../../domain/normalize';

export interface HotelRepositoryOptions {
  ttlSeconds: number;
  degradedTtlSeconds: number;
}

/**
 * Redis persistence for the de-duplicated hotel list, per city:
 *
 *   hotels:{city}:by-price  ZSET  member = normalised hotel name, score = price
 *   hotels:{city}:data      HASH  field  = normalised hotel name, value = offer JSON
 *
 * The ZSET is what makes price filtering a Redis-side O(log N + M) ZRANGEBYSCORE.
 */
export class HotelRepository {
  constructor(
    private readonly redis: Redis,
    private readonly options: HotelRepositoryOptions,
  ) {}

  private keys(city: string) {
    const prefix = `hotels:${normalizeCity(city)}`;
    return { index: `${prefix}:by-price`, data: `${prefix}:data` };
  }

  /** Atomically replaces the stored list for a city (MULTI/EXEC). */
  async saveOffers(city: string, hotels: readonly HotelOffer[], degraded: boolean): Promise<void> {
    const { index, data } = this.keys(city);
    const ttl = degraded ? this.options.degradedTtlSeconds : this.options.ttlSeconds;

    const tx = this.redis.multi().del(index, data);

    if (hotels.length > 0) {
      const scoreMembers = hotels.flatMap((h) => [h.price, normalizeHotelName(h.name)]);
      tx.zadd(index, ...scoreMembers);
      tx.hset(data, Object.fromEntries(hotels.map((h) => [normalizeHotelName(h.name), JSON.stringify(h)])));
      tx.expire(index, ttl).expire(data, ttl);
    }

    const results = await tx.exec();
    if (!results) throw new Error('Redis transaction was aborted');
    const failed = results.find(([err]) => err);
    if (failed?.[0]) throw failed[0];
  }

  /** Price filtering is executed inside Redis via ZRANGEBYSCORE (inclusive bounds). */
  async findByPriceRange(city: string, { minPrice, maxPrice }: PriceRange): Promise<HotelOffer[]> {
    const { index, data } = this.keys(city);

    const members = await this.redis.zrangebyscore(index, minPrice ?? '-inf', maxPrice ?? '+inf');
    if (members.length === 0) return [];

    const raw = await this.redis.hmget(data, ...members);
    // A null means the hash expired between the two calls; skip rather than fail.
    return raw.filter((value): value is string => value !== null).map((value) => JSON.parse(value) as HotelOffer);
  }
}
