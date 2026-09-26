import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { logger } from '../logger';

// ---------------------------------------------------------------------------
// Standardised error shape:  { error: string, code: string, message: string }
// ---------------------------------------------------------------------------

export interface ApiError extends Error {
  statusCode?: number;
  code?: string;
}

export function createError(
  message: string,
  statusCode = 500,
  code = 'INTERNAL_ERROR'
): ApiError {
  const err: ApiError = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(
  err: ApiError | ZodError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Zod validation errors (thrown manually with .parse inside handlers)
  if (err instanceof ZodError) {
    res.status(422).json({
      error: 'Validation error',
      code: 'VALIDATION_ERROR',
      message: 'One or more fields are invalid.',
      issues: err.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      })),
    });
    return;
  }

  const statusCode = (err as ApiError).statusCode ?? 500;
  const code = (err as ApiError).code ?? 'INTERNAL_ERROR';

  if (statusCode >= 500) {
    // Database errors can embed request fields, including protected note content.
    logger.error({ errorType: err.name, code }, 'Request failed');
  }

  res.status(statusCode).json({
    error: statusCode >= 500 ? 'An unexpected error occurred.' : err.message,
    code,
    message: statusCode >= 500 ? 'An unexpected error occurred.' : err.message,
  });
}
