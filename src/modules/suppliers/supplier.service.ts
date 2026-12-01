import { ServiceUnavailableError } from '../../common/errors';
import type { SupplierHotel, SupplierName } from '../../domain/hotel.types';
import type { MockSupplierRepository } from './supplier.data';

/** Business logic of the mock suppliers, including a switch to simulate outages. */
export class MockSupplierService {
  private readonly outages = new Set<SupplierName>();

  constructor(private readonly repository: MockSupplierRepository) {}

  getHotels(supplier: SupplierName, city?: string): SupplierHotel[] {
    if (this.outages.has(supplier)) {
      throw new ServiceUnavailableError(`${supplier} is simulating an outage`);
    }
    return this.repository.findAll(supplier, city);
  }

  setOutage(supplier: SupplierName, down: boolean): void {
    if (down) this.outages.add(supplier);
    else this.outages.delete(supplier);
  }

  isDown(supplier: SupplierName): boolean {
    return this.outages.has(supplier);
  }
}
