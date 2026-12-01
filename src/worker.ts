import { NativeConnection, Worker } from '@temporalio/worker';
import { config } from './config';
import { logger } from './config/logger';
import { createRedisClient } from './infra/redis';
import { HotelRepository } from './modules/hotels/hotel.repository';
import { SupplierClient } from './modules/suppliers/supplier.client';
import { createHotelActivities } from './temporal/activities';

async function main(): Promise<void> {
  const redis = createRedisClient(config.REDIS_URL, logger);
  const connection = await NativeConnection.connect({ address: config.TEMPORAL_ADDRESS });

  const activities = createHotelActivities({
    supplierClient: new SupplierClient(
      { 'Supplier A': config.SUPPLIER_A_URL, 'Supplier B': config.SUPPLIER_B_URL },
      config.SUPPLIER_TIMEOUT_MS,
    ),
    hotelRepository: new HotelRepository(redis, {
      ttlSeconds: config.REDIS_CACHE_TTL_SECONDS,
      degradedTtlSeconds: config.REDIS_DEGRADED_TTL_SECONDS,
    }),
  });

  const worker = await Worker.create({
    connection,
    namespace: config.TEMPORAL_NAMESPACE,
    taskQueue: config.TEMPORAL_TASK_QUEUE,
    workflowsPath: require.resolve('./temporal/workflows'),
    activities,
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Shutting down worker');
    worker.shutdown();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  logger.info({ taskQueue: config.TEMPORAL_TASK_QUEUE }, 'Temporal worker started');
  await worker.run();

  await connection.close();
  await redis.quit();
}

main().catch((err) => {
  logger.fatal({ err }, 'Worker crashed');
  process.exit(1);
});
