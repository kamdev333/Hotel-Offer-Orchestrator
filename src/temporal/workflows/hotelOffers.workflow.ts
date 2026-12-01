import { ApplicationFailure, log, proxyActivities } from '@temporalio/workflow';
import type {
  HotelOffer,
  HotelOffersWorkflowInput,
  HotelOffersWorkflowResult,
  SupplierName,
} from '../../domain/hotel.types';
import { selectBestOffers } from '../../domain/offerSelector';
import type { HotelActivities } from '../activities';
import { ALL_SUPPLIERS_UNAVAILABLE } from '../constants';

const { fetchSupplierOffers, cacheHotelOffers } = proxyActivities<HotelActivities>({
  startToCloseTimeout: '10 seconds',
  retry: {
    maximumAttempts: 3,
    initialInterval: '500 milliseconds',
    backoffCoefficient: 2,
    maximumInterval: '5 seconds',
  },
});

// Declared locally: workflow code is bundled separately and must stay deterministic.
const SUPPLIER_NAMES: SupplierName[] = ['Supplier A', 'Supplier B'];

/**
 * 1. Call both suppliers in parallel (each with its own retry policy).
 * 2. Tolerate a single supplier failing -> partial, flagged result; fail only if both fail.
 * 3. De-duplicate by hotel name keeping the cheapest offer.
 * 4. Persist the result in Redis for price-range queries.
 */
export async function hotelOffersWorkflow({ city }: HotelOffersWorkflowInput): Promise<HotelOffersWorkflowResult> {
  log.info('Starting hotel offers orchestration', { city });

  const settled = await Promise.allSettled(SUPPLIER_NAMES.map((supplier) => fetchSupplierOffers(supplier, city)));

  const offers: HotelOffer[] = [];
  const failedSuppliers: SupplierName[] = [];

  settled.forEach((outcome, i) => {
    if (outcome.status === 'fulfilled') {
      offers.push(...outcome.value);
    } else {
      failedSuppliers.push(SUPPLIER_NAMES[i]);
      log.error('Supplier failed after retries', { supplier: SUPPLIER_NAMES[i], city, reason: String(outcome.reason) });
    }
  });

  if (failedSuppliers.length === SUPPLIER_NAMES.length) {
    throw ApplicationFailure.nonRetryable('All suppliers are unavailable', ALL_SUPPLIERS_UNAVAILABLE);
  }

  const hotels = selectBestOffers(offers);
  await cacheHotelOffers({ city, hotels, degraded: failedSuppliers.length > 0 });

  log.info('Hotel offers orchestration completed', { city, hotels: hotels.length, failedSuppliers });
  return { hotels, failedSuppliers };
}
