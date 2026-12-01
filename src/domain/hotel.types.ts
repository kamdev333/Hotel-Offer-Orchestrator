export const SUPPLIERS = ['Supplier A', 'Supplier B'] as const;
export type SupplierName = (typeof SUPPLIERS)[number];

/** Raw shape returned by a supplier API. */
export interface SupplierHotel {
  hotelId: string;
  name: string;
  price: number;
  city: string;
  commissionPct: number;
}

/** Normalised offer exposed by this service. */
export interface HotelOffer {
  name: string;
  price: number;
  supplier: SupplierName;
  commissionPct: number;
}

export interface PriceRange {
  minPrice?: number;
  maxPrice?: number;
}

export interface HotelQuery extends PriceRange {
  city: string;
}

export interface HotelOffersWorkflowInput {
  city: string;
}

export interface HotelOffersWorkflowResult {
  hotels: HotelOffer[];
  /** Suppliers that failed after all retries; result is partial when non-empty. */
  failedSuppliers: SupplierName[];
}

export interface CacheHotelOffersInput {
  city: string;
  hotels: HotelOffer[];
  degraded: boolean;
}
