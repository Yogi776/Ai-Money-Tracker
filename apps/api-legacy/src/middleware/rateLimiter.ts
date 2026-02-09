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

/**
 * SECURITY FIX: Generate a robust rate-limit key.
 * Previously fell back to 'unknown', which meant ALL unidentifiable requests 
 * shared a single bucket and could bypass per-IP rate limiting.
 * Now uses: userId > IP > X-Forwarded-For > User-Agent fingerprint
 */
function getRateLimitKey(req: { user?: { userId: string }; ip?: string; headers: Record<string, string | string[] | undefined> }): string {
  if (req.user?.userId) return `user:${req.user.userId}`;
  if (req.ip) return `ip:${req.ip}`;
  
  // Fallback to X-Forwarded-For (common behind proxies/load balancers)
  const forwarded = req.headers['x-forwarded-for'];
  const forwardedIp = Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0]?.trim();
  if (forwardedIp) return `fwd:${forwardedIp}`;
  
  // Last resort: create a fingerprint from User-Agent + Accept-Language
  const ua = req.headers['user-agent'] || '';
  const lang = req.headers['accept-language'] || '';
  return `fp:${ua}:${lang}`;
}

// Standard rate limiter
export const standardRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX_REQUESTS,
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler('Too many requests, please try again later'),
  keyGenerator: (req) => getRateLimitKey(req),
  skip: () => env.NODE_ENV === 'test', // Skip in test environment
});

// Strict rate limiter for auth endpoints
export const authRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler('Too many authentication attempts, please try again later'),
  keyGenerator: (req) => getRateLimitKey(req),
  skip: () => env.NODE_ENV === 'test',
});

// Rate limiter for AI assistant endpoints
export const assistantRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: env.ASSISTANT_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler('Too many assistant requests, please try again later'),
  keyGenerator: (req) => getRateLimitKey(req),
  skip: () => env.NODE_ENV === 'test',
});
