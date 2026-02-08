import { notificationsService } from './notifications.service.js';
import { logger } from '../../utils/logger.js';

/**
 * Notification triggers - called by other modules to create notifications.
 * All triggers are fire-and-forget (don't block the calling operation).
 */
export const notificationTriggers = {
  /**
   * Budget threshold alert: fires when a category budget crosses its alertAt threshold
   */
  async budgetThresholdAlert(userId: string, data: {
    categoryName: string;
    budgetId: string;
    spent: number;
    limit: number;
    percentage: number;
  }) {
    try {
      await notificationsService.create({
        userId,
        type: 'budget_alert',
        title: `Budget Alert: ${data.categoryName}`,
        body: `You've used ${data.percentage}% of your ${data.categoryName} budget (₹${data.spent.toLocaleString()} of ₹${data.limit.toLocaleString()}).`,
        data,
      });
    } catch (err) {
      logger.error({ err }, 'Failed to create budget alert notification');
    }
  },

  /**
   * Anomaly detected: unusual transaction flagged
   */
  async anomalyDetected(userId: string, data: {
    transactionId: string;
    merchant: string;
    amount: number;
    reason: string;
  }) {
    try {
      await notificationsService.create({
        userId,
        type: 'anomaly',
        title: 'Unusual Transaction Detected',
        body: `We noticed a ₹${data.amount.toLocaleString()} charge at ${data.merchant}. ${data.reason}`,
        data,
      });
    } catch (err) {
      logger.error({ err }, 'Failed to create anomaly notification');
    }
  },

  /**
   * Goal milestone reached (25%, 50%, 75%, 100%)
   */
  async goalMilestone(userId: string, data: {
    goalId: string;
    goalName: string;
    milestone: number;
    currentAmount: number;
    targetAmount: number;
  }) {
    try {
      const emoji = data.milestone === 100 ? '🎉' : data.milestone >= 75 ? '🔥' : data.milestone >= 50 ? '💪' : '🌱';
      await notificationsService.create({
        userId,
        type: 'goal_milestone',
        title: `${emoji} Goal Milestone: ${data.goalName}`,
        body: data.milestone === 100
          ? `Congratulations! You've reached your goal of ₹${data.targetAmount.toLocaleString()}!`
          : `You've reached ${data.milestone}% of your ${data.goalName} goal (₹${data.currentAmount.toLocaleString()} of ₹${data.targetAmount.toLocaleString()}).`,
        data,
      });
    } catch (err) {
      logger.error({ err }, 'Failed to create goal milestone notification');
    }
  },

  /**
   * Weekly review summary available
   */
  async weeklyReview(userId: string, data: {
    totalSpent: number;
    totalIncome: number;
    netSavings: number;
    topCategory: string;
    budgetsOnTrack: number;
    budgetsOverBudget: number;
  }) {
    try {
      await notificationsService.create({
        userId,
        type: 'weekly_review',
        title: 'Your Weekly Money Snapshot',
        body: `This week: ₹${data.totalSpent.toLocaleString()} spent, ₹${data.netSavings.toLocaleString()} saved. Top spending: ${data.topCategory}.`,
        data,
      });
    } catch (err) {
      logger.error({ err }, 'Failed to create weekly review notification');
    }
  },

  /**
   * Upcoming bill reminder
   */
  async billReminder(userId: string, data: {
    recurringRuleId: string;
    name: string;
    amount: number;
    dueDate: string;
  }) {
    try {
      await notificationsService.create({
        userId,
        type: 'bill_reminder',
        title: `Upcoming Bill: ${data.name}`,
        body: `Your ${data.name} payment of ₹${data.amount.toLocaleString()} is due on ${data.dueDate}.`,
        data,
      });
    } catch (err) {
      logger.error({ err }, 'Failed to create bill reminder notification');
    }
  },

  /**
   * Challenge update (started, progress, completed)
   */
  async challengeUpdate(userId: string, data: {
    challengeId: string;
    title: string;
    status: string;
    progress: number;
  }) {
    try {
      const isComplete = data.status === 'completed';
      await notificationsService.create({
        userId,
        type: 'challenge',
        title: isComplete ? `Challenge Complete: ${data.title}` : `Challenge Update: ${data.title}`,
        body: isComplete
          ? `Congratulations! You completed the "${data.title}" challenge!`
          : `Your "${data.title}" challenge is ${data.progress}% complete.`,
        data,
      });
    } catch (err) {
      logger.error({ err }, 'Failed to create challenge notification');
    }
  },

  /**
   * Personalized tip of the week
   */
  async personalizedTip(userId: string, data: {
    tip: string;
    category?: string;
    potentialSavings?: number;
  }) {
    try {
      await notificationsService.create({
        userId,
        type: 'tip',
        title: 'Tip of the Week',
        body: data.tip,
        data,
      });
    } catch (err) {
      logger.error({ err }, 'Failed to create tip notification');
    }
  },

  /**
   * Low cash buffer warning
   */
  async lowBalanceWarning(userId: string, data: {
    projectedBalance: number;
    daysUntilLow: number;
    threshold: number;
  }) {
    try {
      await notificationsService.create({
        userId,
        type: 'low_balance',
        title: 'Low Balance Alert',
        body: `Your balance may drop below ₹${data.threshold.toLocaleString()} within ${data.daysUntilLow} days. Consider reducing discretionary spending.`,
        data,
      });
    } catch (err) {
      logger.error({ err }, 'Failed to create low balance notification');
    }
  },

  /**
   * Subscription price hike detected
   */
  async priceHikeDetected(userId: string, data: {
    merchant: string;
    oldAmount: number;
    newAmount: number;
    increase: number;
  }) {
    try {
      await notificationsService.create({
        userId,
        type: 'price_hike',
        title: `Price Increase: ${data.merchant}`,
        body: `${data.merchant} increased from ₹${data.oldAmount.toLocaleString()} to ₹${data.newAmount.toLocaleString()} (+₹${data.increase.toLocaleString()}).`,
        data,
      });
    } catch (err) {
      logger.error({ err }, 'Failed to create price hike notification');
    }
  },

  /**
   * Monthly reflection available
   */
  async monthlyReview(userId: string, data: {
    month: string;
    totalSpent: number;
    totalIncome: number;
    categoriesOverBudget: string[];
    categoriesUnderBudget: string[];
  }) {
    try {
      await notificationsService.create({
        userId,
        type: 'monthly_review',
        title: `${data.month} Monthly Review`,
        body: `Your monthly review is ready. You spent ₹${data.totalSpent.toLocaleString()} and earned ₹${data.totalIncome.toLocaleString()}.`,
        data,
      });
    } catch (err) {
      logger.error({ err }, 'Failed to create monthly review notification');
    }
  },

  /**
   * Debt payment due reminder — fires 3 days before the due date
   */
  async debtDueReminder(userId: string, data: {
    debtId: string;
    name: string;
    amount: number;
    dueDate: number;
  }) {
    try {
      await notificationsService.create({
        userId,
        type: 'debt_due',
        title: `Debt Payment Due: ${data.name}`,
        body: `Your ${data.name} payment of ₹${data.amount.toLocaleString()} is due in 3 days (on the ${data.dueDate}${getOrdinalSuffix(data.dueDate)}).`,
        data,
      });
    } catch (err) {
      logger.error({ err }, 'Failed to create debt due reminder notification');
    }
  },

  /**
   * Quarterly health check
   */
  async quarterlyHealthCheck(userId: string, data: {
    quarter: string;
    healthScore: number;
    savingsRateChange: number;
    netWorthChange: number;
  }) {
    try {
      await notificationsService.create({
        userId,
        type: 'quarterly_review',
        title: `${data.quarter} Financial Health Check`,
        body: `Your financial health score is ${data.healthScore}/100. Savings rate changed by ${data.savingsRateChange > 0 ? '+' : ''}${data.savingsRateChange}%.`,
        data,
      });
    } catch (err) {
      logger.error({ err }, 'Failed to create quarterly health check notification');
    }
  },
};

/** Helper to get ordinal suffix (st, nd, rd, th) for a day number */
function getOrdinalSuffix(day: number): string {
  if (day >= 11 && day <= 13) return 'th';
  const lastDigit = day % 10;
  if (lastDigit === 1) return 'st';
  if (lastDigit === 2) return 'nd';
  if (lastDigit === 3) return 'rd';
  return 'th';
}
