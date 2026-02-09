import * as cron from 'node-cron';
import { prisma } from '../config/database.js';
import { recurringService } from '../modules/recurring/recurring.service.js';
import { notificationTriggers } from '../modules/notifications/notifications.triggers.js';
import { logger } from '../utils/logger.js';

type ScheduledTask = ReturnType<typeof cron.schedule>;

/**
 * Scheduler Service for automated recurring transaction processing
 * 
 * Runs scheduled jobs to automatically generate transactions from recurring rules
 * at their scheduled dates and times.
 */
class SchedulerService {
  private jobs: Map<string, ScheduledTask> = new Map();
  private isRunning = false;
  private isProcessing = false; // Mutex to prevent concurrent processing

  /**
   * Start the scheduler with all configured jobs
   */
  start(): void {
    if (this.isRunning) {
      logger.warn('Scheduler is already running');
      return;
    }

    logger.info('Starting scheduler service...');

    // Primary scheduler: Run every hour to process due recurring rules
    // This is the main job that handles all recurring rule processing
    this.scheduleJob('recurring-hourly', '0 * * * *', async () => {
      await this.processAllDueRecurringRules();
    });

    // Additional check at 6 AM for overnight rules (early morning processing)
    this.scheduleJob('recurring-morning', '0 6 * * *', async () => {
      logger.info('Running morning recurring rules check...');
      await this.processAllDueRecurringRules();
    });

    // Daily at 8 AM: Send upcoming bill reminders (bills due within 3 days)
    this.scheduleJob('bill-reminders', '0 8 * * *', async () => {
      await this.sendBillReminders();
    });

    // Weekly on Mondays at 9 AM: Send weekly review notifications
    this.scheduleJob('weekly-review', '0 9 * * 1', async () => {
      await this.sendWeeklyReviewNotifications();
    });

    // Monthly on the 1st at 9 AM: Send monthly review notifications
    this.scheduleJob('monthly-review', '0 9 1 * *', async () => {
      await this.sendMonthlyReviewNotifications();
    });

    this.isRunning = true;
    logger.info({ jobCount: this.jobs.size }, 'Scheduler service started');

    // Run immediately on startup to process any pending rules
    this.processAllDueRecurringRules().catch((err) => {
      logger.error({ err }, 'Error during initial recurring rules processing');
    });
  }

  /**
   * Stop all scheduled jobs
   */
  stop(): void {
    logger.info('Stopping scheduler service...');
    
    for (const [name, job] of this.jobs) {
      job.stop();
      logger.info({ job: name }, 'Stopped scheduled job');
    }

    this.jobs.clear();
    this.isRunning = false;
    logger.info('Scheduler service stopped');
  }

  /**
   * Schedule a named cron job
   */
  private scheduleJob(name: string, cronExpression: string, task: () => Promise<void>): void {
    if (this.jobs.has(name)) {
      logger.warn({ job: name }, 'Job already exists, skipping');
      return;
    }

    const job = cron.schedule(cronExpression, async () => {
      const startTime = Date.now();
      logger.info({ job: name }, 'Starting scheduled job');
      
      try {
        await task();
        const duration = Date.now() - startTime;
        logger.info({ job: name, duration }, 'Scheduled job completed');
      } catch (error) {
        logger.error({ job: name, error }, 'Scheduled job failed');
      }
    }, {
      timezone: 'Asia/Kolkata', // IST timezone for India
    });

    this.jobs.set(name, job);
    logger.info({ job: name, cron: cronExpression }, 'Scheduled job registered');
  }

  /**
   * Process all due recurring rules for all users
   */
  private async processAllDueRecurringRules(): Promise<void> {
    // Mutex to prevent concurrent processing from overlapping cron jobs
    if (this.isProcessing) {
      logger.info('Skipping - another processing job is already running');
      return;
    }

    this.isProcessing = true;
    const now = new Date();
    logger.info({ timestamp: now.toISOString() }, 'Processing due recurring rules...');

    try {
      // Get all users with active recurring rules that are due
      const usersWithDueRules = await prisma.recurringRule.findMany({
        where: {
          isActive: true,
          nextRunAt: { lte: now },
          OR: [
            { endDate: null },
            { endDate: { gte: now } },
          ],
        },
        select: { userId: true },
        distinct: ['userId'],
      });

      if (usersWithDueRules.length === 0) {
        logger.info('No users with due recurring rules');
        return;
      }

      logger.info({ userCount: usersWithDueRules.length }, 'Found users with due rules');

      let totalGenerated = 0;
      let totalSkipped = 0;
      const errors: { userId: string; error: string }[] = [];

      // Process users in parallel batches for better performance
      // Batch size of 10 to avoid overwhelming the database
      const BATCH_SIZE = 10;
      const userBatches: { userId: string }[][] = [];
      
      for (let i = 0; i < usersWithDueRules.length; i += BATCH_SIZE) {
        userBatches.push(usersWithDueRules.slice(i, i + BATCH_SIZE));
      }

      for (const batch of userBatches) {
        const results = await Promise.allSettled(
          batch.map(async ({ userId }) => {
            const result = await recurringService.runDue(userId);
            return { userId, result };
          })
        );

        // Process results
        for (const settledResult of results) {
          if (settledResult.status === 'fulfilled') {
            const { userId, result } = settledResult.value;
            totalGenerated += result.generated;
            totalSkipped += result.skipped;

            if (result.generated > 0) {
              logger.info(
                { userId, generated: result.generated, transactions: result.transactions.length },
                'Generated transactions for user'
              );
            }
          } else {
            const errorMessage = settledResult.reason instanceof Error 
              ? settledResult.reason.message 
              : 'Unknown error';
            errors.push({ userId: 'unknown', error: errorMessage });
            logger.error({ error: settledResult.reason }, 'Failed to process recurring rules for user');
          }
        }
      }

      logger.info(
        {
          totalGenerated,
          totalSkipped,
          usersProcessed: usersWithDueRules.length,
          errors: errors.length,
        },
        'Recurring rules processing completed'
      );

    } catch (error) {
      logger.error({ error }, 'Failed to process recurring rules');
      throw error;
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Send bill reminders for recurring rules due within 3 days
   */
  private async sendBillReminders(): Promise<void> {
    const now = new Date();
    const threeDaysFromNow = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

    try {
      const upcomingBills = await prisma.recurringRule.findMany({
        where: {
          isActive: true,
          type: 'expense',
          nextRunAt: {
            gte: now,
            lte: threeDaysFromNow,
          },
        },
      });

      for (const bill of upcomingBills) {
        await notificationTriggers.billReminder(bill.userId, {
          recurringRuleId: bill.id,
          name: bill.name || 'Recurring bill',
          amount: Number(bill.amount),
          dueDate: bill.nextRunAt.toLocaleDateString('en-IN'),
        });
      }

      logger.info({ count: upcomingBills.length }, 'Sent bill reminders');
    } catch (error) {
      logger.error({ error }, 'Failed to send bill reminders');
    }
  }

  /**
   * Send weekly review notifications to all users with transactions
   */
  private async sendWeeklyReviewNotifications(): Promise<void> {
    const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    try {
      // Find users with transactions this week
      const activeUsers = await prisma.transaction.findMany({
        where: { occurredAt: { gte: oneWeekAgo } },
        select: { userId: true },
        distinct: ['userId'],
      });

      for (const { userId } of activeUsers) {
        const [expenses, income] = await Promise.all([
          prisma.transaction.aggregate({
            where: { userId, type: 'expense', occurredAt: { gte: oneWeekAgo } },
            _sum: { amount: true },
          }),
          prisma.transaction.aggregate({
            where: { userId, type: 'income', occurredAt: { gte: oneWeekAgo } },
            _sum: { amount: true },
          }),
        ]);

        const totalSpent = Number(expenses._sum.amount || 0);
        const totalIncome = Number(income._sum.amount || 0);

        await notificationTriggers.weeklyReview(userId, {
          totalSpent,
          totalIncome,
          netSavings: totalIncome - totalSpent,
          topCategory: 'Check your review',
          budgetsOnTrack: 0,
          budgetsOverBudget: 0,
        });
      }

      logger.info({ users: activeUsers.length }, 'Sent weekly review notifications');
    } catch (error) {
      logger.error({ error }, 'Failed to send weekly review notifications');
    }
  }

  /**
   * Send monthly review notifications
   */
  private async sendMonthlyReviewNotifications(): Promise<void> {
    const now = new Date();
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
    const monthName = lastMonthStart.toLocaleString('en-US', { month: 'long', year: 'numeric' });

    try {
      const activeUsers = await prisma.transaction.findMany({
        where: { occurredAt: { gte: lastMonthStart, lte: lastMonthEnd } },
        select: { userId: true },
        distinct: ['userId'],
      });

      for (const { userId } of activeUsers) {
        const [expenses, income] = await Promise.all([
          prisma.transaction.aggregate({
            where: { userId, type: 'expense', occurredAt: { gte: lastMonthStart, lte: lastMonthEnd } },
            _sum: { amount: true },
          }),
          prisma.transaction.aggregate({
            where: { userId, type: 'income', occurredAt: { gte: lastMonthStart, lte: lastMonthEnd } },
            _sum: { amount: true },
          }),
        ]);

        await notificationTriggers.monthlyReview(userId, {
          month: monthName,
          totalSpent: Number(expenses._sum.amount || 0),
          totalIncome: Number(income._sum.amount || 0),
          categoriesOverBudget: [],
          categoriesUnderBudget: [],
        });
      }

      logger.info({ users: activeUsers.length }, 'Sent monthly review notifications');
    } catch (error) {
      logger.error({ error }, 'Failed to send monthly review notifications');
    }
  }

  /**
   * Get the status of the scheduler
   */
  getStatus(): {
    isRunning: boolean;
    jobs: { name: string; running: boolean }[];
  } {
    return {
      isRunning: this.isRunning,
      jobs: Array.from(this.jobs.entries()).map(([name, job]) => ({
        name,
        running: job.getStatus() === 'scheduled',
      })),
    };
  }

  /**
   * Manually trigger processing of due rules (for testing/admin purposes)
   */
  async triggerNow(): Promise<{
    success: boolean;
    processed: number;
    errors: number;
  }> {
    logger.info('Manually triggered recurring rules processing');
    
    try {
      await this.processAllDueRecurringRules();
      return { success: true, processed: 1, errors: 0 };
    } catch (error) {
      logger.error({ error }, 'Manual trigger failed');
      return { success: false, processed: 0, errors: 1 };
    }
  }
}

// Export singleton instance
export const schedulerService = new SchedulerService();
