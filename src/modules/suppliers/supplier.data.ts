import type { SupplierHotel, SupplierName } from '../../domain/hotel.types';
import { normalizeCity } from '../../domain/normalize';

const catalog: Record<SupplierName, SupplierHotel[]> = {
  'Supplier A': [
    { hotelId: 'a1', name: 'Holtin', price: 6000, city: 'delhi', commissionPct: 10 },
    { hotelId: 'a2', name: 'Radison', price: 5900, city: 'delhi', commissionPct: 13 },
    { hotelId: 'a3', name: 'Taj Palace', price: 12500, city: 'delhi', commissionPct: 8 },
    { hotelId: 'a4', name: 'Ibis', price: 3200, city: 'delhi', commissionPct: 12 },
    { hotelId: 'a5', name: 'Lemon Tree', price: 4500, city: 'delhi', commissionPct: 12 },
    { hotelId: 'a6', name: 'Trident', price: 11000, city: 'mumbai', commissionPct: 9 },
    { hotelId: 'a7', name: 'Holtin', price: 6400, city: 'mumbai', commissionPct: 10 },
  ],
  'Supplier B': [
    { hotelId: 'b1', name: 'Holtin', price: 5340, city: 'delhi', commissionPct: 20 },
    { hotelId: 'b2', name: 'Radison', price: 6200, city: 'delhi', commissionPct: 11 },
    { hotelId: 'b3', name: 'Leela Residency', price: 9800, city: 'delhi', commissionPct: 15 },
    { hotelId: 'b4', name: 'Ibis', price: 3100, city: 'delhi', commissionPct: 14 },
    { hotelId: 'b5', name: 'lemon tree', price: 4500, city: 'delhi', commissionPct: 15 },
    { hotelId: 'b6', name: 'Trident', price: 10500, city: 'mumbai', commissionPct: 12 },
    { hotelId: 'b7', name: 'Sea Breeze', price: 7200, city: 'mumbai', commissionPct: 14 },
  ],
};

/** Data-access layer for the mock suppliers (static in-memory catalog). */
export class MockSupplierRepository {
  findAll(supplier: SupplierName, city?: string): SupplierHotel[] {
    const hotels = catalog[supplier];
    if (!city) return hotels;
    const wanted = normalizeCity(city);
    return hotels.filter((hotel) => hotel.city === wanted);
  }
}
