import type { Request, Response } from 'express';
import type { HotelService } from './hotel.service';
import { hotelQuerySchema } from './hotel.validation';

export class HotelController {
  constructor(private readonly hotelService: HotelService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const query = hotelQuerySchema.parse(req.query);
    const result = await this.hotelService.getHotels(query);

    if (result.failedSuppliers.length > 0) {
      res.setHeader('X-Degraded-Suppliers', result.failedSuppliers.join(', '));
    }
    res.status(200).json(result.hotels);
  };
}
