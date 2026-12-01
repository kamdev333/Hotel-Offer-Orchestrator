import type { HotelOffer, HotelQuery, SupplierName } from '../../domain/hotel.types';
import type { HotelWorkflowGateway } from '../../temporal/hotelWorkflow.gateway';
import type { HotelRepository } from './hotel.repository';

export interface HotelSearchResult {
  hotels: HotelOffer[];
  /** Suppliers that failed after retries; the list is partial when non-empty. */
  failedSuppliers: SupplierName[];
}

export class HotelService {
  constructor(
    private readonly gateway: HotelWorkflowGateway,
    private readonly repository: HotelRepository,
  ) {}

  /**
   * Both endpoint variants run the Temporal workflow, which calls the suppliers in
   * parallel, de-duplicates by hotel name and saves the result in Redis.
   *
   * - GET /api/hotels?city=...                         -> workflow result is returned.
   * - GET /api/hotels?city=...&minPrice=..&maxPrice=.. -> the price range is applied
   *   inside Redis (ZRANGEBYSCORE) on the list the workflow just stored.
   */
  async getHotels(query: HotelQuery): Promise<HotelSearchResult> {
    const { city, minPrice, maxPrice } = query;
    const { hotels, failedSuppliers } = await this.gateway.run(city);

    const hasPriceFilter = minPrice !== undefined || maxPrice !== undefined;
    if (!hasPriceFilter) {
      return { hotels, failedSuppliers };
    }

    const filtered = await this.repository.findByPriceRange(city, { minPrice, maxPrice });
    return { hotels: filtered, failedSuppliers };
  }
}
