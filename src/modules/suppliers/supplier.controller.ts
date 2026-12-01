import type { Request, RequestHandler, Response } from 'express';
import { z } from 'zod';
import type { SupplierName } from '../../domain/hotel.types';
import type { MockSupplierService } from './supplier.service';

const listQuerySchema = z.object({ city: z.string().trim().max(64).optional() });
const chaosBodySchema = z.object({ down: z.boolean() });

export class MockSupplierController {
  constructor(private readonly service: MockSupplierService) {}

  list(supplier: SupplierName): RequestHandler {
    return (req: Request, res: Response) => {
      const { city } = listQuerySchema.parse(req.query);
      res.json(this.service.getHotels(supplier, city));
    };
  }

  setOutage(supplier: SupplierName): RequestHandler {
    return (req: Request, res: Response) => {
      const { down } = chaosBodySchema.parse(req.body);
      this.service.setOutage(supplier, down);
      res.json({ supplier, down: this.service.isDown(supplier) });
    };
  }
}
