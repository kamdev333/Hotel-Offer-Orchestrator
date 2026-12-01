import { describe, expect, it } from 'vitest';
import type { HotelOffer } from './hotel.types';
import { selectBestOffers } from './offerSelector';

const offer = (name: string, price: number, supplier: HotelOffer['supplier'], commissionPct = 10): HotelOffer => ({
  name,
  price,
  supplier,
  commissionPct,
});

describe('selectBestOffers', () => {
  it('picks the cheaper offer when a hotel appears in both suppliers', () => {
    const result = selectBestOffers([offer('Holtin', 6000, 'Supplier A'), offer('Holtin', 5340, 'Supplier B', 20)]);
    expect(result).toEqual([offer('Holtin', 5340, 'Supplier B', 20)]);
  });

  it('keeps hotels that only one supplier returns', () => {
    const result = selectBestOffers([offer('Taj', 12000, 'Supplier A'), offer('Leela', 9800, 'Supplier B')]);
    expect(result.map((h) => h.name)).toEqual(['Leela', 'Taj']);
  });

  it('de-duplicates case- and whitespace-insensitively', () => {
    const result = selectBestOffers([offer('Lemon  Tree', 4600, 'Supplier A'), offer(' lemon tree ', 4500, 'Supplier B')]);
    expect(result).toHaveLength(1);
    expect(result[0].supplier).toBe('Supplier B');
  });

  it('breaks price ties by higher commission, then first seen', () => {
    const byCommission = selectBestOffers([offer('X', 100, 'Supplier A', 10), offer('X', 100, 'Supplier B', 15)]);
    expect(byCommission[0].supplier).toBe('Supplier B');

    const firstSeen = selectBestOffers([offer('Y', 100, 'Supplier A', 10), offer('Y', 100, 'Supplier B', 10)]);
    expect(firstSeen[0].supplier).toBe('Supplier A');
  });

  it('returns an empty list for no offers and sorts by price', () => {
    expect(selectBestOffers([])).toEqual([]);
    const sorted = selectBestOffers([offer('B', 300, 'Supplier A'), offer('A', 100, 'Supplier B')]);
    expect(sorted.map((h) => h.price)).toEqual([100, 300]);
  });
});
