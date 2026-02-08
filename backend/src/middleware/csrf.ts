import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

/**
 * CSRF Protection Middleware
 * 
 * Since frontend (Vercel) and backend (Render) are on different domains,
 * we use sameSite: 'none' for cookies, which requires CSRF token verification.
 * 
 * Strategy: Double-submit cookie pattern
 * - A CSRF token is generated and sent as a cookie + response header
 * - The frontend must include the token in the X-CSRF-Token header on state-changing requests
 * - The middleware verifies the header matches the cookie
 */

export const CSRF_COOKIE_NAME = 'csrf_token';
const CSRF_HEADER_NAME = 'x-csrf-token';

// State-changing methods that require CSRF protection
const PROTECTED_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

// Paths exempt from CSRF (e.g., login/register since no cookie exists yet)
const EXEMPT_PATHS = new Set([
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/auth/signup',
  '/api/v1/auth/demo',
]);

/**
 * Generate a cryptographically random CSRF token
 */
function generateCsrfToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Middleware to set CSRF token cookie on every response
 * Should be applied globally before routes
 */
export function csrfTokenSetter(req: Request, res: Response, next: NextFunction): void {
  // Only set CSRF token if user is authenticated (has auth cookie)
  // Skip for non-browser requests (no origin header)
  if (!req.cookies?.csrf_token) {
    const token = generateCsrfToken();
    const isProduction = env.NODE_ENV === 'production';
    
    res.cookie(CSRF_COOKIE_NAME, token, {
      httpOnly: false, // Must be readable by JavaScript to send in header
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      path: '/',
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
    });
  }
  
  next();
}

/**
 * Middleware to verify CSRF token on state-changing requests
 * Applied after authentication middleware
 */
export function csrfProtection(req: Request, _res: Response, next: NextFunction): void {
  // Skip non-state-changing methods (GET, HEAD, OPTIONS)
  if (!PROTECTED_METHODS.has(req.method)) {
    return next();
  }
  
  // Skip exempt paths (auth endpoints that don't have cookies yet)
  if (EXEMPT_PATHS.has(req.path)) {
    return next();
  }
  
  // Skip in development/test for ease of development
  if (env.NODE_ENV !== 'production') {
    return next();
  }
  
  // Get token from cookie and header
  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.headers[CSRF_HEADER_NAME] as string | undefined;
  
  // Both must be present and match
  if (!cookieToken || !headerToken) {
    return next(AppError.forbidden('CSRF token missing'));
  }
  
  // Constant-time comparison to prevent timing attacks
  // timingSafeEqual throws if buffers differ in length, so check length first
  const cookieBuf = Buffer.from(cookieToken, 'utf-8');
  const headerBuf = Buffer.from(headerToken, 'utf-8');
  
  if (cookieBuf.length !== headerBuf.length || !crypto.timingSafeEqual(cookieBuf, headerBuf)) {
    return next(AppError.forbidden('CSRF token mismatch'));
  }
  
  next();
}
