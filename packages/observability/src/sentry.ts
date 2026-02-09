import * as Sentry from '@sentry/node';

export interface SentryOptions {
  dsn?: string;
  environment?: string;
  release?: string;
  tracesSampleRate?: number;
}

/**
 * Initialize Sentry error reporting.
 */
export function initSentry(options: SentryOptions): void {
  const {
    dsn = process.env.SENTRY_DSN,
    environment = process.env.NODE_ENV ?? 'development',
    release = process.env.APP_VERSION ?? '0.0.0',
    tracesSampleRate = environment === 'production' ? 0.1 : 1.0,
  } = options;

  if (!dsn) {
    return;
  }

  Sentry.init({
    dsn,
    environment,
    release,
    tracesSampleRate,
    beforeSend(event) {
      // Strip PII from error reports
      if (event.user) {
        delete event.user.email;
        delete event.user.ip_address;
      }
      return event;
    },
  });
}

export { Sentry };
