import { randomUUID } from 'node:crypto';
import { Client, WorkflowFailedError } from '@temporalio/client';
import { ApplicationFailure } from '@temporalio/common';
import { ServiceUnavailableError, UpstreamUnavailableError } from '../common/errors';
import type { Logger } from '../config/logger';
import type { HotelOffersWorkflowResult } from '../domain/hotel.types';
import { normalizeCity } from '../domain/normalize';
import type { hotelOffersWorkflow } from './workflows/hotelOffers.workflow';
import { ALL_SUPPLIERS_UNAVAILABLE, HOTEL_OFFERS_WORKFLOW } from './constants';

export interface HotelWorkflowGatewayOptions {
  taskQueue: string;
  executionTimeoutMs: number;
}

/** Thin anti-corruption layer between the service layer and the Temporal SDK. */
export class HotelWorkflowGateway {
  constructor(
    private readonly client: Client,
    private readonly options: HotelWorkflowGatewayOptions,
    private readonly logger: Logger,
  ) {}

  async run(city: string): Promise<HotelOffersWorkflowResult> {
    const workflowId = `hotel-offers-${normalizeCity(city).replace(/\s+/g, '-')}-${randomUUID()}`;

    try {
      const handle = await this.client.workflow.start<typeof hotelOffersWorkflow>(HOTEL_OFFERS_WORKFLOW, {
        taskQueue: this.options.taskQueue,
        workflowId,
        args: [{ city }],
        workflowExecutionTimeout: this.options.executionTimeoutMs,
      });
      this.logger.debug({ workflowId, city }, 'Hotel offers workflow started');
      return await handle.result();
    } catch (err) {
      if (
        err instanceof WorkflowFailedError &&
        err.cause instanceof ApplicationFailure &&
        err.cause.type === ALL_SUPPLIERS_UNAVAILABLE
      ) {
        throw new UpstreamUnavailableError('All hotel suppliers are currently unavailable');
      }
      this.logger.error({ err, workflowId, city }, 'Hotel offers workflow failed');
      throw new ServiceUnavailableError('Unable to retrieve hotel offers right now');
    }
  }
}
