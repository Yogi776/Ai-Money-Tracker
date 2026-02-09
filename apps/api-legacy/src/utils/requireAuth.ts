import { Request } from 'express';
import { AppError } from './errors.js';

/**
 * Extracts and validates user authentication from request.
 * Throws UnauthorizedError if user is not authenticated.
 * 
 * @param req - Express request object
 * @returns The authenticated user's ID
 * @throws AppError.unauthorized if not authenticated
 * 
 * @example
 * ```typescript
 * // In a controller
 * const userId = requireAuth(req);
 * const data = await service.getData(userId);
 * ```
 */
export function requireAuth(req: Request): string {
  if (!req.user?.userId) {
    throw AppError.unauthorized('Authentication required');
  }
  return req.user.userId;
}

/**
 * Checks if user is authenticated without throwing.
 * Useful for optional authentication scenarios.
 * 
 * @param req - Express request object
 * @returns The user ID if authenticated, null otherwise
 */
export function getAuthUserId(req: Request): string | null {
  return req.user?.userId || null;
}
