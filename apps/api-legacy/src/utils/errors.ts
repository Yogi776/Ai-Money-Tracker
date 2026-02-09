import { Response } from 'express';
import { ZodError } from 'zod';
import { logger } from './logger.js';

// Standard error codes
export enum ErrorCode {
  // Client errors (4xx)
  BAD_REQUEST = 'BAD_REQUEST',
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',
  NOT_FOUND = 'NOT_FOUND',
  CONFLICT = 'CONFLICT',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  RATE_LIMITED = 'RATE_LIMITED',

  // Server errors (5xx)
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE',
}

// Error response interface
export interface ErrorResponse {
  code: ErrorCode;
  message: string;
  details?: unknown;
  traceId?: string;
}

// Custom application error
export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly statusCode: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message: string, details?: unknown): AppError {
    return new AppError(ErrorCode.BAD_REQUEST, message, 400, details);
  }

  static unauthorized(message = 'Unauthorized'): AppError {
    return new AppError(ErrorCode.UNAUTHORIZED, message, 401);
  }

  static forbidden(message = 'Forbidden'): AppError {
    return new AppError(ErrorCode.FORBIDDEN, message, 403);
  }

  static notFound(resource = 'Resource'): AppError {
    return new AppError(ErrorCode.NOT_FOUND, `${resource} not found`, 404);
  }

  static conflict(message: string): AppError {
    return new AppError(ErrorCode.CONFLICT, message, 409);
  }

  static validationError(details: unknown): AppError {
    return new AppError(ErrorCode.VALIDATION_ERROR, 'Validation failed', 400, details);
  }

  static rateLimited(message = 'Too many requests'): AppError {
    return new AppError(ErrorCode.RATE_LIMITED, message, 429);
  }

  static internal(message = 'Internal server error'): AppError {
    return new AppError(ErrorCode.INTERNAL_ERROR, message, 500);
  }
}

// Format Zod errors for response
export function formatZodError(error: ZodError): Record<string, string[]> {
  const formatted: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const path = issue.path.join('.');
    if (!formatted[path]) {
      formatted[path] = [];
    }
    formatted[path].push(issue.message);
  }

  return formatted;
}

// Send error response
export function sendError(
  res: Response,
  error: AppError | Error,
  traceId?: string
): Response {
  if (error instanceof AppError) {
    const response: ErrorResponse = {
      code: error.code,
      message: error.message,
      traceId,
    };

    if (error.details) {
      response.details = error.details;
    }

    return res.status(error.statusCode).json(response);
  }

  // Handle Zod validation errors
  if (error instanceof ZodError) {
    const response: ErrorResponse = {
      code: ErrorCode.VALIDATION_ERROR,
      message: 'Validation failed',
      details: formatZodError(error),
      traceId,
    };

    return res.status(400).json(response);
  }

  // Log unexpected errors
  logger.error({ error, traceId }, 'Unexpected error');

  // Generic error response
  const response: ErrorResponse = {
    code: ErrorCode.INTERNAL_ERROR,
    message: 'Internal server error',
    traceId,
  };

  return res.status(500).json(response);
}
