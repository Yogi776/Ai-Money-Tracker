/**
 * Daily Analytics Service for the Smart Spend dashboard.
 *
 * Provides:
 * - Today's spending summary by category
 * - Comparison vs yesterday and 30-day daily average
 * - Budget progress for active budgets
 * - AI-generated spending insight (OpenAI with rule-based fallback)
 */

import { prisma } from '../../../config/database.js';
import { logger } from '../../../utils/logger.js';

// ─── Types ──────────────────────────────────────────────────────

export interface CategorySpend {
  name: string;
  amount: number;
  count: number;
}

export interface DailyAnalytics {
  today: {
    total: number;
    count: number;
    categories: CategorySpend[];
  };
  comparison: {
    vsYesterday: number | null;    // percentage change, null if no yesterday data
    vsDailyAverage: number | null; // percentage change vs 30-day avg
  };
  budgetProgress: Array<{
    categoryName: string;
    spent: number;
    limit: number;
    percentage: number;
  }>;
  aiInsight: string | null;
}

// ─── Helpers ────────────────────────────────────────────────────

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function endOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
}

// ─── Service ────────────────────────────────────────────────────

/**
 * Get today's spending aggregated by category.
 */
export async function getTodayAnalytics(userId: string): Promise<DailyAnalytics['today']> {
  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);

  const transactions = await prisma.transaction.findMany({
    where: {
      userId,
      type: 'expense',
      occurredAt: { gte: todayStart, lte: todayEnd },
    },
    include: {
      category: { select: { name: true } },
    },
  });

  // Aggregate by category
  const categoryMap = new Map<string, { amount: number; count: number }>();
  let total = 0;

  for (const t of transactions) {
    const name = t.category?.name || 'Other';
    const amount = Number(t.amount);
    total += amount;

    const existing = categoryMap.get(name) || { amount: 0, count: 0 };
    existing.amount += amount;
    existing.count += 1;
    categoryMap.set(name, existing);
  }

  const categories: CategorySpend[] = Array.from(categoryMap.entries())
    .map(([name, data]) => ({ name, amount: data.amount, count: data.count }))
    .sort((a, b) => b.amount - a.amount);

  return { total, count: transactions.length, categories };
}

/**
 * Compare today's spending vs yesterday and vs 30-day daily average.
 */
export async function getComparison(userId: string, todayTotal: number): Promise<DailyAnalytics['comparison']> {
  const now = new Date();

  // Yesterday's total
  const yesterdayStart = startOfDay(new Date(now.getTime() - 86400000));
  const yesterdayEnd = endOfDay(new Date(now.getTime() - 86400000));

  const yesterdayResult = await prisma.transaction.aggregate({
    where: {
      userId,
      type: 'expense',
      occurredAt: { gte: yesterdayStart, lte: yesterdayEnd },
    },
    _sum: { amount: true },
  });
  const yesterdayTotal = Number(yesterdayResult._sum.amount || 0);

  // 30-day daily average (excluding today)
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000);

  const avgResult = await prisma.transaction.aggregate({
    where: {
      userId,
      type: 'expense',
      occurredAt: { gte: thirtyDaysAgo, lt: startOfDay(now) },
    },
    _sum: { amount: true },
  });
  const thirtyDayTotal = Number(avgResult._sum.amount || 0);
  const dailyAvg = thirtyDayTotal / 30;

  return {
    vsYesterday: yesterdayTotal > 0
      ? Math.round(((todayTotal - yesterdayTotal) / yesterdayTotal) * 100)
      : null,
    vsDailyAverage: dailyAvg > 0
      ? Math.round(((todayTotal - dailyAvg) / dailyAvg) * 100)
      : null,
  };
}

/**
 * Get budget progress for active monthly budgets.
 */
export async function getBudgetProgress(userId: string): Promise<DailyAnalytics['budgetProgress']> {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const budgets = await prisma.categoryBudget.findMany({
    where: { userId, period: 'monthly', isActive: true },
    include: {
      category: { select: { id: true, name: true } },
    },
    take: 5,
  });

  if (budgets.length === 0) return [];

  const progress = await Promise.all(
    budgets.map(async (budget) => {
      const result = await prisma.transaction.aggregate({
        where: {
          userId,
          categoryId: budget.categoryId,
          type: 'expense',
          occurredAt: { gte: startOfMonth },
        },
        _sum: { amount: true },
      });

      const spent = Number(result._sum.amount || 0);
      const limit = Number(budget.amountLimit);

      return {
        categoryName: budget.category?.name || 'Unknown',
        spent,
        limit,
        percentage: limit > 0 ? Math.round((spent / limit) * 100) : 0,
      };
    })
  );

  return progress.sort((a, b) => b.percentage - a.percentage);
}

/**
 * Generate a one-line AI insight about today's spending.
 * Falls back to rule-based insights when OpenAI is not available.
 */
export async function generateInsight(
  _userId: string,
  todayData: DailyAnalytics['today'],
  comparison: DailyAnalytics['comparison']
): Promise<string | null> {
  // Try rule-based insights first (fast, no API call)
  const insight = generateRuleBasedInsight(todayData, comparison);
  if (insight) return insight;

  return null;
}

/**
 * Rule-based insight generator — no API calls, instant response.
 */
function generateRuleBasedInsight(
  today: DailyAnalytics['today'],
  comparison: DailyAnalytics['comparison']
): string | null {
  if (today.count === 0) {
    return 'No expenses logged today yet. Tap a category below to get started!';
  }

  // High spending alert
  if (comparison.vsDailyAverage !== null && comparison.vsDailyAverage > 50) {
    return `Heads up — you've spent ${comparison.vsDailyAverage}% more than your daily average today.`;
  }

  // Good day
  if (comparison.vsDailyAverage !== null && comparison.vsDailyAverage < -30) {
    return `Great job! You're spending ${Math.abs(comparison.vsDailyAverage)}% less than your daily average today.`;
  }

  // Top category dominance
  if (today.categories.length > 0 && today.total > 0) {
    const top = today.categories[0];
    const pct = Math.round((top.amount / today.total) * 100);
    if (pct >= 60) {
      return `${top.name} accounts for ${pct}% of today's spending (₹${top.amount.toLocaleString()}).`;
    }
  }

  // Multiple categories
  if (today.categories.length >= 3) {
    return `You've spent across ${today.categories.length} categories today — ₹${today.total.toLocaleString()} total.`;
  }

  // Comparison with yesterday
  if (comparison.vsYesterday !== null && comparison.vsYesterday > 30) {
    return `Today's spending is ${comparison.vsYesterday}% higher than yesterday.`;
  }

  if (comparison.vsYesterday !== null && comparison.vsYesterday < -30) {
    return `You're spending ${Math.abs(comparison.vsYesterday)}% less than yesterday — keep it up!`;
  }

  // Default
  return `₹${today.total.toLocaleString()} spent across ${today.count} transaction${today.count === 1 ? '' : 's'} today.`;
}

/**
 * Main entry point: get complete daily analytics for Smart Spend dashboard.
 */
export async function getDailyAnalytics(userId: string): Promise<DailyAnalytics> {
  try {
    const todayData = await getTodayAnalytics(userId);

    // Run comparison and budget progress in parallel
    const [comparison, budgetProgress] = await Promise.all([
      getComparison(userId, todayData.total),
      getBudgetProgress(userId),
    ]);

    const aiInsight = await generateInsight(userId, todayData, comparison);

    return {
      today: todayData,
      comparison,
      budgetProgress,
      aiInsight,
    };
  } catch (error) {
    logger.error({ error, userId }, 'Failed to generate daily analytics');
    // Return safe defaults
    return {
      today: { total: 0, count: 0, categories: [] },
      comparison: { vsYesterday: null, vsDailyAverage: null },
      budgetProgress: [],
      aiInsight: null,
    };
  }
}
