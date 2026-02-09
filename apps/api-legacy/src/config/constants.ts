// Application-wide constants
// Centralized constants to avoid magic numbers scattered across the codebase

// Authentication constants
export const AUTH = {
  BCRYPT_ROUNDS: 12,
  RESET_TOKEN_BYTES: 32,
  RESET_TOKEN_EXPIRY_MS: 15 * 60 * 1000, // 15 minutes
} as const;

// Security constants
export const SECURITY = {
  MAX_FAILED_ATTEMPTS: 5,
  LOCKOUT_DURATION_MS: 15 * 60 * 1000, // 15 minutes
  ATTEMPT_WINDOW_MS: 60 * 60 * 1000, // 1 hour
} as const;

// Recurring transactions constants
export const RECURRING = {
  MAX_GENERATE_PER_RUN: 100,
  MAX_OCCURRENCES_PER_RULE: 10,
} as const;

// Forecast constants
export const FORECAST = {
  MIN_MONTHS_FOR_CONFIDENCE: 3,
  HISTORY_MONTHS: 12,
  MONTHS_AHEAD: 3,
} as const;

// Pagination constants
export const PAGINATION = {
  DEFAULT_LIMIT: 50,
  MAX_LIMIT: 100,
} as const;

// Search constants
export const SEARCH = {
  DEFAULT_LIMIT: 50,
  MAX_RESULTS: 200,
  SUGGESTION_LIMIT: 10,
} as const;

// Analytics constants
export const ANALYTICS = {
  SUMMARY_MONTHS: 12,
  TOP_MERCHANTS_LIMIT: 10,
  TREND_MONTHS: 6,
} as const;

// Cache TTL (in seconds)
export const CACHE_TTL = {
  SHORT: 60, // 1 minute
  MEDIUM: 300, // 5 minutes
  LONG: 900, // 15 minutes
  HOUR: 3600, // 1 hour
} as const;

// Currency
export const CURRENCY = {
  DEFAULT: 'INR',
  SUPPORTED: ['INR', 'USD', 'EUR', 'GBP'] as const,
} as const;
