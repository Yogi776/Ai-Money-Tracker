import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';
import { setRLSContext } from '../config/database.js';

// JWT payload interface
export interface JwtPayload {
  userId: string;
  email: string;
  iat?: number;
  exp?: number;
}

// Extend Express Request to include user
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
      requestId?: string;
    }
  }
}

// Cookie name for JWT token
export const AUTH_COOKIE_NAME = 'auth_token';

// Generate JWT token
export function generateToken(payload: Omit<JwtPayload, 'iat' | 'exp'>): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as string,
  } as jwt.SignOptions);
}

// Verify JWT token
export function verifyToken(token: string): JwtPayload {
  try {
    return jwt.verify(token, env.JWT_SECRET) as JwtPayload;
  } catch {
    throw AppError.unauthorized('Invalid or expired token');
  }
}

// Set auth cookie
export function setAuthCookie(res: Response, token: string): void {
  const maxAge = parseExpiry(env.JWT_EXPIRES_IN);
  const isProduction = env.NODE_ENV === 'production';
  
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProduction, // Required for sameSite: 'none'
    sameSite: isProduction ? 'none' : 'lax', // 'none' for cross-origin in production
    maxAge,
    path: '/',
  });
}

// Clear auth cookie
export function clearAuthCookie(res: Response): void {
  const isProduction = env.NODE_ENV === 'production';
  
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
  });
}

// Parse JWT expiry string to milliseconds
function parseExpiry(expiry: string): number {
  const match = expiry.match(/^(\d+)([smhd])$/);
  if (!match) {
    return 7 * 24 * 60 * 60 * 1000; // Default 7 days
  }

  const value = parseInt(match[1], 10);
  const unit = match[2];

  switch (unit) {
    case 's':
      return value * 1000;
    case 'm':
      return value * 60 * 1000;
    case 'h':
      return value * 60 * 60 * 1000;
    case 'd':
      return value * 24 * 60 * 60 * 1000;
    default:
      return 7 * 24 * 60 * 60 * 1000;
  }
}

// Authentication middleware
export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Get token from cookie or Authorization header
    const token =
      req.cookies?.[AUTH_COOKIE_NAME] ||
      req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      throw AppError.unauthorized('No authentication token provided');
    }

    // Verify token
    const payload = verifyToken(token);

    // Set user on request
    req.user = payload;

    // Set RLS context for database queries
    await setRLSContext(payload.userId);

    next();
  } catch (error) {
    next(error);
  }
}

// Optional authentication middleware (doesn't fail if no token)
export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token =
      req.cookies?.[AUTH_COOKIE_NAME] ||
      req.headers.authorization?.replace('Bearer ', '');

    if (token) {
      try {
        const payload = verifyToken(token);
        req.user = payload;
        await setRLSContext(payload.userId);
      } catch {
        // Token invalid, continue without user
      }
    }

    next();
  } catch (error) {
    next(error);
  }
}
