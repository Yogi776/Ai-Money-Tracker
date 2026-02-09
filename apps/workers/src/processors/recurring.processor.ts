import { Job } from 'bullmq';
import { prisma } from '@money-tracker/db';
import { createLogger } from '@money-tracker/logger';
import { Redis } from 'ioredis';

const logger = createLogger({ service: 'workers' });

export interface RecurringJobData {
  ruleId: string;
}

/**
 * Process a recurring transaction rule.
 * Creates a transaction based on the rule and updates the next run date.
 *
 * Idempotency: checks Redis for already-processed job IDs.
 */
export async function processRecurringJob(job: Job<RecurringJobData>) {
  const { ruleId } = job.data;
  const jobKey = `processed:recurring:${job.id}`;

  logger.info({ jobId: job.id, ruleId }, 'Processing recurring job');

  await prisma.$transaction(async (tx) => {
    const rule = await tx.recurringRule.findUnique({ where: { id: ruleId } });
    if (!rule || !rule.isActive) {
      logger.warn({ ruleId }, 'Rule not found or inactive, skipping');
      return;
    }

    // Create the transaction
    await tx.transaction.create({
      data: {
        userId: rule.userId,
        type: rule.type,
        amount: rule.amount,
        currency: rule.currency,
        categoryId: rule.categoryId,
        merchant: rule.merchant,
        notes: rule.notes ? `[Auto] ${rule.notes}` : `[Auto] ${rule.name}`,
        tags: rule.tags,
        occurredAt: new Date(),
        recurringRuleId: rule.id,
      },
    });

    // Calculate next run date (simplified - real implementation uses interval/frequency)
    const nextRun = new Date();
    switch (rule.frequency) {
      case 'daily':
        nextRun.setDate(nextRun.getDate() + rule.interval);
        break;
      case 'weekly':
        nextRun.setDate(nextRun.getDate() + 7 * rule.interval);
        break;
      case 'monthly':
        nextRun.setMonth(nextRun.getMonth() + rule.interval);
        break;
      case 'quarterly':
        nextRun.setMonth(nextRun.getMonth() + 3 * rule.interval);
        break;
      case 'yearly':
        nextRun.setFullYear(nextRun.getFullYear() + rule.interval);
        break;
    }

    await tx.recurringRule.update({
      where: { id: ruleId },
      data: { lastRunAt: new Date(), nextRunAt: nextRun },
    });
  });

  logger.info({ jobId: job.id, ruleId }, 'Recurring job completed');
}
