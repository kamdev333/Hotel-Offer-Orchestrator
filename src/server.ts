import { config } from './config';
import { logger } from './config/logger';
import { createApp } from './app';
import { createRedisClient } from './infra/redis';
import { HealthController } from './modules/health/health.controller';
import { HealthService } from './modules/health/health.service';
import { HotelController } from './modules/hotels/hotel.controller';
import { HotelRepository } from './modules/hotels/hotel.repository';
import { HotelService } from './modules/hotels/hotel.service';
import { MockSupplierRepository } from './modules/suppliers/supplier.data';
import { MockSupplierController } from './modules/suppliers/supplier.controller';
import { MockSupplierService } from './modules/suppliers/supplier.service';
import { SupplierClient } from './modules/suppliers/supplier.client';
import { createTemporalClient } from './temporal/client';
import { HotelWorkflowGateway } from './temporal/hotelWorkflow.gateway';

async function main(): Promise<void> {
  const redis = createRedisClient(config.REDIS_URL, logger);
  const { client, connection } = await createTemporalClient(config.TEMPORAL_ADDRESS, config.TEMPORAL_NAMESPACE);

  // Composition root: wire repository -> service -> controller.
  const hotelRepository = new HotelRepository(redis, {
    ttlSeconds: config.REDIS_CACHE_TTL_SECONDS,
    degradedTtlSeconds: config.REDIS_DEGRADED_TTL_SECONDS,
  });
  const workflowGateway = new HotelWorkflowGateway(
    client,
    { taskQueue: config.TEMPORAL_TASK_QUEUE, executionTimeoutMs: config.WORKFLOW_TIMEOUT_SECONDS * 1000 },
    logger,
  );
  const hotelService = new HotelService(workflowGateway, hotelRepository);

  const supplierClient = new SupplierClient(
    { 'Supplier A': config.SUPPLIER_A_URL, 'Supplier B': config.SUPPLIER_B_URL },
    config.SUPPLIER_TIMEOUT_MS,
  );

  const app = createApp({
    logger,
    enableSupplierChaos: config.ENABLE_SUPPLIER_CHAOS,
    hotelController: new HotelController(hotelService),
    healthController: new HealthController(new HealthService(supplierClient, redis, connection)),
    supplierController: new MockSupplierController(new MockSupplierService(new MockSupplierRepository())),
  });

  const server = app.listen(config.PORT, () => logger.info({ port: config.PORT }, 'API listening'));

  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Shutting down');
    const forceExit = setTimeout(() => process.exit(1), 10_000);
    forceExit.unref();
    server.close(async () => {
      await connection.close().catch((err) => logger.error({ err }, 'Temporal close failed'));
      await redis.quit().catch((err) => logger.error({ err }, 'Redis quit failed'));
      process.exit(0);
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  logger.fatal({ err }, 'Failed to start API');
  process.exit(1);
});
