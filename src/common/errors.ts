export class AppError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, 400, 'VALIDATION_ERROR', details);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(message, 404, 'NOT_FOUND');
  }
}

/** A downstream dependency (all suppliers) failed. */
export class UpstreamUnavailableError extends AppError {
  constructor(message: string) {
    super(message, 502, 'UPSTREAM_UNAVAILABLE');
  }
}

/** This service (or its infra: Temporal, Redis) cannot serve the request right now. */
export class ServiceUnavailableError extends AppError {
  constructor(message: string) {
    super(message, 503, 'SERVICE_UNAVAILABLE');
  }
}
