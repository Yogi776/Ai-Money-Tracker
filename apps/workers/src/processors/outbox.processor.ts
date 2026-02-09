import { Job } from 'bullmq';
import { createLogger } from '@money-tracker/logger';

const logger = createLogger({ service: 'workers' });

export interface OutboxJobData {
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  payload: Record<string, unknown>;
}

/**
 * Process outbox events.
 * Routes events to the appropriate handler based on event type.
 *
 * This is the central event dispatcher for the modular monolith.
 * When a module is extracted to a microservice, this becomes an
 * SQS/SNS publisher instead.
 */
export async function processOutboxJob(job: Job<OutboxJobData>) {
  const { eventType, aggregateType, aggregateId } = job.data;

  logger.info({ jobId: job.id, eventType, aggregateType, aggregateId }, 'Processing outbox event');

  switch (eventType) {
    case 'transaction.created':
      // Trigger: budget check, streak update, micro-savings calculation
      logger.info({ aggregateId }, 'Transaction created event - triggering downstream');
      break;

    case 'transaction.deleted':
      // Trigger: budget recalculation
      logger.info({ aggregateId }, 'Transaction deleted event');
      break;

    case 'budget.exceeded':
      // Trigger: notification
      logger.info({ aggregateId }, 'Budget exceeded event - sending notification');
      break;

    case 'streak.updated':
      // Trigger: badge evaluation
      logger.info({ aggregateId }, 'Streak updated event - checking badges');
      break;

    default:
      logger.warn({ eventType }, 'Unknown event type in outbox');
  }
}
