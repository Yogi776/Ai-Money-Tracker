import { createLogger } from '@money-tracker/logger';
import { initTracing, shutdownTracing } from '@money-tracker/observability';
import { initSentry } from '@money-tracker/observability';
import { prisma, disconnectDatabase } from '@money-tracker/db';
import { Redis } from 'ioredis';
import { Worker } from 'bullmq';
import { processRecurringJob } from './processors/recurring.processor.js';
import { processNotificationJob } from './processors/notification.processor.js';
import { processOutboxJob } from './processors/outbox.processor.js';

// Initialize tracing
initTracing({
  serviceName: 'workers',
  serviceVersion: process.env.APP_VERSION,
  environment: process.env.NODE_ENV,
});

initSentry({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  release: process.env.APP_VERSION,
});

const logger = createLogger({ service: 'workers' });

async function bootstrap() {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    logger.error('REDIS_URL is required for workers');
    process.exit(1);
  }

  const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });

  // Test DB connection
  await prisma.$connect();
  logger.info('Database connected');

  // ---------------------------------------------------------------------------
  // Queue Workers
  // ---------------------------------------------------------------------------

  const defaultOpts = {
    connection,
    concurrency: 5,
    limiter: { max: 10, duration: 1000 },
  };

  const recurringWorker = new Worker('recurring', processRecurringJob, defaultOpts);
  const notificationWorker = new Worker('notifications', processNotificationJob, defaultOpts);
  const outboxWorker = new Worker('outbox', processOutboxJob, {
    ...defaultOpts,
    concurrency: 1, // Single consumer for ordering
  });

  // Error handlers
  [recurringWorker, notificationWorker, outboxWorker].forEach((worker) => {
    worker.on('failed', (job, err) => {
      logger.error({ jobId: job?.id, queue: worker.name, error: err.message }, 'Job failed');
    });
    worker.on('completed', (job) => {
      logger.debug({ jobId: job.id, queue: worker.name }, 'Job completed');
    });
  });

  logger.info(
    { queues: ['recurring', 'notifications', 'outbox'] },
    'Workers started',
  );

  // ---------------------------------------------------------------------------
  // Graceful shutdown
  // ---------------------------------------------------------------------------
  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down workers');
    await Promise.all([
      recurringWorker.close(),
      notificationWorker.close(),
      outboxWorker.close(),
    ]);
    await disconnectDatabase();
    await shutdownTracing();
    connection.disconnect();
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((err) => {
  logger.fatal({ err }, 'Failed to start workers');
  process.exit(1);
});
