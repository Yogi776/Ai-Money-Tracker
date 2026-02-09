import { config } from 'dotenv';
import { z } from 'zod';

// Load .env file
config();

// ---------------------------------------------------------------------------
// Base environment schema (shared across api, workers, etc.)
// ---------------------------------------------------------------------------

export const baseEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
});

// ---------------------------------------------------------------------------
// API-specific environment schema
// ---------------------------------------------------------------------------

export const apiEnvSchema = baseEnvSchema.extend({
  PORT: z
    .string()
    .transform(Number)
    .default('4000'),

  // Database
  DATABASE_URL: z.string().url(),
  DB_POOL_SIZE: z
    .string()
    .transform(Number)
    .default('10'),
  DB_POOL_TIMEOUT: z
    .string()
    .transform(Number)
    .default('30'),

  // Redis
  REDIS_URL: z.string().url().optional(),

  // JWT
  JWT_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32).optional(),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('30d'),

  // Legacy JWT compat
  JWT_EXPIRES_IN: z.string().default('24h'),

  // CORS
  CORS_ORIGIN: z.string().default('http://localhost:3000'),

  // Rate Limiting
  RATE_LIMIT_WINDOW_MS: z
    .string()
    .transform(Number)
    .default('60000'),
  RATE_LIMIT_MAX_REQUESTS: z
    .string()
    .transform(Number)
    .default('200'),
  AUTH_RATE_LIMIT_MAX: z
    .string()
    .transform(Number)
    .default('10'),
  ASSISTANT_RATE_LIMIT_MAX: z
    .string()
    .transform(Number)
    .default('30'),

  // OpenAI
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default('gpt-4-turbo-preview'),

  // Sentry
  SENTRY_DSN: z.string().url().optional(),

  // App version (set by CI)
  APP_VERSION: z.string().default('0.0.0'),
});

// ---------------------------------------------------------------------------
// Worker-specific environment schema
// ---------------------------------------------------------------------------

export const workerEnvSchema = baseEnvSchema.extend({
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  SENTRY_DSN: z.string().url().optional(),
  APP_VERSION: z.string().default('0.0.0'),
});

// ---------------------------------------------------------------------------
// Type exports
// ---------------------------------------------------------------------------

export type BaseEnv = z.infer<typeof baseEnvSchema>;
export type ApiEnv = z.infer<typeof apiEnvSchema>;
export type WorkerEnv = z.infer<typeof workerEnvSchema>;

// ---------------------------------------------------------------------------
// Validation helper
// ---------------------------------------------------------------------------

export function validateEnv<T extends z.ZodSchema>(schema: T): z.infer<T> {
  const result = schema.safeParse(process.env);

  if (!result.success) {
    console.error('Invalid environment variables:');
    console.error(result.error.format());
    process.exit(1);
  }

  return result.data;
}

// ---------------------------------------------------------------------------
// Convenience helpers
// ---------------------------------------------------------------------------

export const isProduction = process.env.NODE_ENV === 'production';
export const isDevelopment = process.env.NODE_ENV === 'development';
export const isTest = process.env.NODE_ENV === 'test';
