import { ApplicationFailure, Context } from '@temporalio/activity';
import type { CacheHotelOffersInput, HotelOffer, SupplierName } from '../../domain/hotel.types';
import type { HotelRepository } from '../../modules/hotels/hotel.repository';
import { SupplierClient, SupplierRequestError } from '../../modules/suppliers/supplier.client';

export interface ActivityDependencies {
  supplierClient: SupplierClient;
  hotelRepository: HotelRepository;
}

/**
 * Activities hold all side effects (HTTP, Redis). Errors are classified so Temporal's
 * retry policy only retries what can actually recover.
 */
export const createHotelActivities = ({ supplierClient, hotelRepository }: ActivityDependencies) => ({
  async fetchSupplierOffers(supplier: SupplierName, city: string): Promise<HotelOffer[]> {
    const { log, info } = Context.current();
    const startedAt = Date.now();

    try {
      const hotels = await supplierClient.fetchHotels(supplier, city);
      log.info('Supplier responded', { supplier, city, count: hotels.length, durationMs: Date.now() - startedAt });

      return hotels.map((hotel) => ({
        name: hotel.name.trim(),
        price: hotel.price,
        supplier,
        commissionPct: hotel.commissionPct,
      }));
    } catch (err) {
      if (err instanceof SupplierRequestError) {
        log.warn('Supplier call failed', {
          supplier,
          city,
          attempt: info.attempt,
          retryable: err.retryable,
          reason: err.message,
        });
        throw err.retryable
          ? ApplicationFailure.retryable(err.message, 'SupplierRequestError')
          : ApplicationFailure.nonRetryable(err.message, 'SupplierRequestError');
      }
      throw err;
    }
  },

  async cacheHotelOffers({ city, hotels, degraded }: CacheHotelOffersInput): Promise<void> {
    const { log } = Context.current();
    await hotelRepository.saveOffers(city, hotels, degraded);
    log.info('Hotel offers cached in Redis', { city, count: hotels.length, degraded });
  },
});

export type HotelActivities = ReturnType<typeof createHotelActivities>;
