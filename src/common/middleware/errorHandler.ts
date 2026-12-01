import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError, NotFoundError, ValidationError } from '../errors';

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new NotFoundError(`Route ${req.method} ${req.path} not found`));
};

// Express identifies error middleware by arity, so all four params are required.
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const error =
    err instanceof ZodError
      ? new ValidationError(
          'Invalid request parameters',
          err.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message })),
        )
      : err;

  if (error instanceof AppError) {
    const context = { err: error, code: error.code };
    if (error.statusCode >= 500) req.log.error(context, error.message);
    else req.log.warn(context, error.message);

    res.status(error.statusCode).json({
      error: { code: error.code, message: error.message, details: error.details },
    });
    return;
  }

  req.log.error({ err: error }, 'Unhandled error');
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' } });
};
