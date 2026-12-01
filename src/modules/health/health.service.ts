import type { Connection } from '@temporalio/client';
import type Redis from 'ioredis';
import { SUPPLIERS, type SupplierName } from '../../domain/hotel.types';
import type { SupplierClient } from '../suppliers/supplier.client';

export interface ComponentHealth {
  status: 'up' | 'down';
  latencyMs: number;
  error?: string;
}

export interface HealthReport {
  status: 'ok' | 'degraded' | 'down';
  timestamp: string;
  suppliers: Record<'supplierA' | 'supplierB', ComponentHealth>;
  dependencies: Record<'redis' | 'temporal', ComponentHealth>;
}

const probe = async (fn: () => Promise<unknown>): Promise<ComponentHealth> => {
  const startedAt = Date.now();
  try {
    await fn();
    return { status: 'up', latencyMs: Date.now() - startedAt };
  } catch (err) {
    return { status: 'down', latencyMs: Date.now() - startedAt, error: (err as Error).message };
  }
};

export class HealthService {
  constructor(
    private readonly supplierClient: SupplierClient,
    private readonly redis: Redis,
    private readonly temporalConnection: Connection,
  ) {}

  async check(): Promise<HealthReport> {
    const supplierProbe = (name: SupplierName) => probe(() => this.supplierClient.ping(name));

    const [supplierA, supplierB, redis, temporal] = await Promise.all([
      supplierProbe(SUPPLIERS[0]),
      supplierProbe(SUPPLIERS[1]),
      probe(() => this.redis.ping()),
      probe(() =>
        this.temporalConnection.withDeadline(Date.now() + 2000, () =>
          this.temporalConnection.workflowService.getSystemInfo({}),
        ),
      ),
    ]);

    const suppliersDown = [supplierA, supplierB].filter((s) => s.status === 'down').length;
    let status: HealthReport['status'] = 'ok';
    if (suppliersDown === 1) status = 'degraded';
    if (suppliersDown === 2 || redis.status === 'down' || temporal.status === 'down') status = 'down';

    return {
      status,
      timestamp: new Date().toISOString(),
      suppliers: { supplierA, supplierB },
      dependencies: { redis, temporal },
    };
  }
}
