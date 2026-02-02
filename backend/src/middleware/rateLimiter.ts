import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

// Rate limit response helper
const createRateLimitHandler = (message: string) => {
  return (_req: unknown, res: { status: (code: number) => { json: (body: unknown) => void } }) => {
    logger.warn({ message }, 'Rate limit exceeded');
    res.status(429).json({
      error: {
        code: 'RATE_LIMITED',
        message,
        statusCode: 429,
      },
    });
  };
};

// Standard rate limiter
export const standardRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX_REQUESTS,
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler('Too many requests, please try again later'),
  keyGenerator: (req) => {
    // Use user ID if authenticated, otherwise IP
    return req.user?.userId || req.ip || 'unknown';
  },
  skip: () => env.NODE_ENV === 'test', // Skip in test environment
});

// Strict rate limiter for auth endpoints
export const authRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler('Too many authentication attempts, please try again later'),
  keyGenerator: (req) => {
    // Use IP for auth endpoints
    return req.ip || 'unknown';
  },
  skip: () => env.NODE_ENV === 'test',
});

// Rate limiter for AI assistant endpoints
export const assistantRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: env.ASSISTANT_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler('Too many assistant requests, please try again later'),
  keyGenerator: (req) => {
    return req.user?.userId || req.ip || 'unknown';
  },
  skip: () => env.NODE_ENV === 'test',
});
