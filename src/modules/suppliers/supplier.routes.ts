import { Router } from 'express';
import type { MockSupplierController } from './supplier.controller';

export function createSupplierRouter(controller: MockSupplierController, enableChaos: boolean): Router {
  const router = Router();

  router.get('/supplierA/hotels', controller.list('Supplier A'));
  router.get('/supplierB/hotels', controller.list('Supplier B'));

  if (enableChaos) {
    router.put('/supplierA/chaos', controller.setOutage('Supplier A'));
    router.put('/supplierB/chaos', controller.setOutage('Supplier B'));
  }

  return router;
}
