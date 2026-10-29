import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { ApiError, ApiErrorCode } from '../errors/api.error';
import { CalculationError, CalculationErrorCode } from '../../engine/errors';

export function errorMiddleware(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestId = req.id || 'req_unknown';

  // 1. Handled ApiError
  if (err instanceof ApiError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
        requestId,
      },
    });
    return;
  }

  // 2. Pure CalculationEngine CalculationError mapping
  if (err instanceof CalculationError) {
    let statusCode = 422;
    if (err.code === CalculationErrorCode.INVALID_INPUT) {
      statusCode = 400;
    }

    res.status(statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
        requestId,
      },
    });
    return;
  }

  // 3. Known Prisma Client Request Errors mapping (Document 03 §8.2)
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res.status(409).json({
        error: {
          code: ApiErrorCode.DUPLICATE_RESOURCE,
          message: 'A resource with the specified unique value(s) already exists.',
          requestId,
        },
      });
      return;
    }

    if (err.code === 'P2003') {
      res.status(400).json({
        error: {
          code: ApiErrorCode.VALIDATION_FAILED,
          message: 'Referenced entity does not exist or relation constraint was violated.',
          requestId,
        },
      });
      return;
    }

    if (err.code === 'P2025') {
      res.status(404).json({
        error: {
          code: ApiErrorCode.NOT_FOUND,
          message: 'Requested record was not found.',
          requestId,
        },
      });
      return;
    }
  }

  // 4. Fallback unhandled internal server error (safe message, no SQL/stack exposure)
  console.error('[UNHANDLED_ERROR]', err);
  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected internal server error occurred.',
      requestId,
    },
  });
}
