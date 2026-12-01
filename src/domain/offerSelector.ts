import type { HotelOffer } from './hotel.types';
import { normalizeHotelName } from './normalize';

/**
 * A challenger replaces the incumbent when it is cheaper. On an equal price the
 * higher commission wins (better margin); otherwise the incumbent (first seen) stays,
 * which keeps the result deterministic.
 */
const isBetter = (challenger: HotelOffer, incumbent: HotelOffer): boolean => {
  if (challenger.price !== incumbent.price) return challenger.price < incumbent.price;
  return challenger.commissionPct > incumbent.commissionPct;
};

/**
 * De-duplicates offers by (normalised) hotel name, keeping the best offer per hotel.
 * Result is sorted by price ascending, then name. Pure & deterministic, so it is
 * safe to run inside a Temporal workflow.
 */
export function selectBestOffers(offers: readonly HotelOffer[]): HotelOffer[] {
  const best = new Map<string, HotelOffer>();

  for (const offer of offers) {
    const key = normalizeHotelName(offer.name);
    const current = best.get(key);
    if (!current || isBetter(offer, current)) {
      best.set(key, offer);
    }
  }

  return [...best.values()].sort((a, b) => a.price - b.price || a.name.localeCompare(b.name));
}
