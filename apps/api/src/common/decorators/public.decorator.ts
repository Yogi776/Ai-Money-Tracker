import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Mark a route as public (no JWT authentication required).
 * Use on controller methods that should be accessible without auth:
 * - Health checks
 * - Login / signup
 * - Public endpoints
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
