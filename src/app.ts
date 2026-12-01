import { randomUUID } from 'node:crypto';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import type { Logger } from './config/logger';
import { errorHandler, notFoundHandler } from './common/middleware/errorHandler';
import type { HealthController } from './modules/health/health.controller';
import { createHealthRouter } from './modules/health/health.routes';
import type { HotelController } from './modules/hotels/hotel.controller';
import { createHotelRouter } from './modules/hotels/hotel.routes';
import type { MockSupplierController } from './modules/suppliers/supplier.controller';
import { createSupplierRouter } from './modules/suppliers/supplier.routes';

export interface AppDependencies {
  logger: Logger;
  hotelController: HotelController;
  healthController: HealthController;
  supplierController: MockSupplierController;
  enableSupplierChaos: boolean;
}

export function createApp(deps: AppDependencies): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '10kb' }));
  app.use(
    pinoHttp({
      logger: deps.logger,
      genReqId: (req) => {
        const incoming = req.headers['x-request-id'];
        return typeof incoming === 'string' ? incoming : randomUUID();
      },
      autoLogging: { ignore: (req) => req.url === '/health' },
    }),
  );

  app.use('/health', createHealthRouter(deps.healthController));
  app.use('/api/hotels', createHotelRouter(deps.hotelController));
  app.use(createSupplierRouter(deps.supplierController, deps.enableSupplierChaos));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
