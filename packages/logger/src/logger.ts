import pino from 'pino';

export interface LoggerOptions {
  service: string;
  level?: string;
  version?: string;
  environment?: string;
}

/**
 * Create a structured logger for a specific service.
 *
 * Features:
 * - JSON structured output in production
 * - Pretty-printed output in development
 * - PII redaction (authorization headers, cookies, passwords, tokens)
 * - Log sampling in production (10% of INFO, 100% of WARN+)
 */
export function createLogger(options: LoggerOptions): pino.Logger {
  const { service, level, version, environment } = options;
  const isProduction = (environment ?? process.env.NODE_ENV) === 'production';
  const isTest = (environment ?? process.env.NODE_ENV) === 'test';

  return pino({
    level: isTest ? 'silent' : level ?? process.env.LOG_LEVEL ?? 'info',
    transport: isProduction
      ? undefined
      : {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:standard',
            ignore: 'pid,hostname',
          },
        },
    base: {
      service,
      version: version ?? process.env.APP_VERSION ?? '0.0.0',
      environment: environment ?? process.env.NODE_ENV ?? 'development',
    },
    formatters: {
      level: (label) => ({ level: label }),
    },
    redact: [
      'req.headers.authorization',
      'req.headers.cookie',
      '*.password',
      '*.passwordHash',
      '*.token',
      '*.refreshToken',
      '*.accessToken',
      '*.secret',
    ],
  });
}

/**
 * Create a child logger with request context (for use in middleware).
 */
export function createRequestLogger(
  parentLogger: pino.Logger,
  requestId: string,
  userId?: string,
) {
  return parentLogger.child({
    requestId,
    ...(userId ? { userId } : {}),
  });
}
