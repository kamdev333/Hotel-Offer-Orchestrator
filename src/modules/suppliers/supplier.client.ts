import { z } from 'zod';
import type { SupplierHotel, SupplierName } from '../../domain/hotel.types';

const supplierHotelSchema = z.object({
  hotelId: z.string(),
  name: z.string().min(1),
  price: z.number().nonnegative(),
  city: z.string(),
  commissionPct: z.number().min(0).max(100),
});
const supplierResponseSchema = z.array(supplierHotelSchema);

export class SupplierRequestError extends Error {
  constructor(
    message: string,
    /** Whether retrying the call could succeed (network/5xx/429) or not (4xx/bad payload). */
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = 'SupplierRequestError';
  }
}

export class SupplierClient {
  constructor(
    private readonly endpoints: Record<SupplierName, string>,
    private readonly timeoutMs: number,
  ) {}

  async fetchHotels(supplier: SupplierName, city: string): Promise<SupplierHotel[]> {
    const response = await this.get(supplier, city);

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      throw new SupplierRequestError(`${supplier} returned a non-JSON body`, false);
    }

    const parsed = supplierResponseSchema.safeParse(body);
    if (!parsed.success) {
      throw new SupplierRequestError(`${supplier} returned an unexpected payload shape`, false);
    }
    return parsed.data;
  }

  /** Lightweight liveness probe used by /health. */
  async ping(supplier: SupplierName): Promise<void> {
    await this.get(supplier, '_ping');
  }

  private async get(supplier: SupplierName, city: string): Promise<Response> {
    const url = new URL(this.endpoints[supplier]);
    url.searchParams.set('city', city);

    let response: Response;
    try {
      response = await fetch(url, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (err) {
      throw new SupplierRequestError(`${supplier} unreachable: ${(err as Error).message}`, true);
    }

    if (!response.ok) {
      const retryable = response.status >= 500 || response.status === 429;
      throw new SupplierRequestError(`${supplier} responded with HTTP ${response.status}`, retryable);
    }
    return response;
  }
}
