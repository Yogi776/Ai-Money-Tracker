import { Request, Response, NextFunction, ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { AppError, sendError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

const isProduction = env.NODE_ENV === 'production';

/**
 * Sanitize error details for production logging to prevent DB schema leakage.
 * In production, strip table names, column names, constraint names from Prisma errors.
 */
function sanitizeErrorForLog(error: Error): Record<string, unknown> {
  if (isProduction) {
    // In production, only log error name and a generic message
    // Never log stack traces or Prisma meta info that could expose DB schema
    return {
      name: error.name,
      message: error instanceof Prisma.PrismaClientKnownRequestError
        ? `Prisma error code: ${error.code}`
        : error.message,
      // Omit: stack, meta, model, target - these can leak schema info
    };
  }
  
  // In development, log full details for debugging
  return {
    name: error.name,
    message: error.message,
    stack: error.stack,
  };
}

// Error handler middleware
export const errorHandler: ErrorRequestHandler = (
  error: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const traceId = req.requestId;

  // SECURITY FIX: Sanitize error details in production to prevent DB schema leakage
  logger.error(
    {
      error: sanitizeErrorForLog(error),
      traceId,
      path: req.path,
      method: req.method,
    },
    'Request error'
  );

  // Handle AppError
  if (error instanceof AppError) {
    sendError(res, error, traceId);
    return;
  }

  // Handle Zod validation errors
  if (error instanceof ZodError) {
    sendError(res, error, traceId);
    return;
  }

  // Handle Prisma errors
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    handlePrismaError(error, res, traceId);
    return;
  }

  if (error instanceof Prisma.PrismaClientValidationError) {
    const appError = AppError.badRequest('Invalid data provided');
    sendError(res, appError, traceId);
    return;
  }

  // Handle JWT errors
  if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
    const appError = AppError.unauthorized('Invalid or expired token');
    sendError(res, appError, traceId);
    return;
  }

  // Generic error
  sendError(res, error, traceId);
};

// Handle Prisma-specific errors
function handlePrismaError(
  error: Prisma.PrismaClientKnownRequestError,
  res: Response,
  traceId?: string
): void {
  let appError: AppError;

  switch (error.code) {
    case 'P2002': {
      // Unique constraint violation
      const target = (error.meta?.target as string[]) || ['field'];
      appError = AppError.conflict(`${target.join(', ')} already exists`);
      break;
    }
    case 'P2003': {
      // Foreign key constraint violation
      appError = AppError.badRequest('Referenced record does not exist');
      break;
    }
    case 'P2025': {
      // Record not found
      appError = AppError.notFound('Record');
      break;
    }
    case 'P2014': {
      // Required relation violation
      appError = AppError.badRequest('Cannot delete record due to existing relations');
      break;
    }
    default: {
      // SECURITY FIX: Don't log Prisma meta in production (contains table/column names)
      if (isProduction) {
        logger.error({ prismaCode: error.code }, 'Unhandled Prisma error');
      } else {
        logger.error({ prismaCode: error.code, meta: error.meta }, 'Unhandled Prisma error');
      }
      appError = AppError.internal('Database operation failed');
    }
  }

  sendError(res, appError, traceId);
}

// Not found handler for undefined routes
export function notFoundHandler(req: Request, res: Response): void {
  const error = AppError.notFound(`Route ${req.method} ${req.path}`);
  sendError(res, error, req.requestId);
}

// Async handler wrapper to catch promise rejections
export function asyncHandler<T>(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<T>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
