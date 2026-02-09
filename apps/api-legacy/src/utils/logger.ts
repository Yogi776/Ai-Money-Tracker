import pino from 'pino';
import { env, isProduction, isTest } from '../config/env.js';

export const logger = pino({
  level: isTest ? 'silent' : env.LOG_LEVEL,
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
    pid: false,
  },
  formatters: {
    level: (label) => ({ level: label }),
  },
});

// Create a child logger with request context
export function createRequestLogger(requestId: string) {
  return logger.child({ requestId });
}
