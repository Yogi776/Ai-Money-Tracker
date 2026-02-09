import { prisma } from '../../config/database.js';
import { CreateBudgetInput, UpdateBudgetInput, BudgetQuery } from './budgets.schema.js';
import { AppError } from '../../utils/errors.js';
import { Decimal } from '@prisma/client/runtime/library';

// Calculate period date range
function getPeriodDateRange(period: string): { start: Date; end: Date } {
  const now = new Date();
  const start = new Date();
  const end = new Date();

  switch (period) {
    case 'weekly':
      // Start of current week (Sunday)
      start.setDate(now.getDate() - now.getDay());
      start.setHours(0, 0, 0, 0);
      // End of current week (Saturday)
      end.setDate(start.getDate() + 6);
      end.setHours(23, 59, 59, 999);
      break;
    case 'monthly':
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
      end.setMonth(now.getMonth() + 1, 0);
      end.setHours(23, 59, 59, 999);
      break;
    case 'quarterly':
      const quarter = Math.floor(now.getMonth() / 3);
      start.setMonth(quarter * 3, 1);
      start.setHours(0, 0, 0, 0);
      end.setMonth(quarter * 3 + 3, 0);
      end.setHours(23, 59, 59, 999);
      break;
    case 'yearly':
      start.setMonth(0, 1);
      start.setHours(0, 0, 0, 0);
      end.setMonth(11, 31);
      end.setHours(23, 59, 59, 999);
      break;
    default:
      // Default to monthly
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
      end.setMonth(now.getMonth() + 1, 0);
      end.setHours(23, 59, 59, 999);
  }

  return { start, end };
}

export const budgetsService = {
  // Get all budgets for a user with spending data
  // OPTIMIZED: Uses single grouped query instead of N+1 queries
  async getBudgets(userId: string, query?: BudgetQuery) {
    const where: any = { userId };
    
    if (query?.isActive !== undefined) {
      where.isActive = query.isActive;
    }
    if (query?.period) {
      where.period = query.period;
    }

    const budgets = await prisma.categoryBudget.findMany({
      where,
      include: {
        category: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (budgets.length === 0) {
      return [];
    }

    // Group budgets by period to batch queries efficiently
    const periodGroups = new Map<string, { start: Date; end: Date; categoryIds: string[] }>();
    
    for (const budget of budgets) {
      const { start, end } = getPeriodDateRange(budget.period);
      const periodKey = `${budget.period}`;
      
      if (!periodGroups.has(periodKey)) {
        periodGroups.set(periodKey, { start, end, categoryIds: [] });
      }
      periodGroups.get(periodKey)!.categoryIds.push(budget.categoryId);
    }

    // Fetch all spending data in batched queries (one per period type)
    const spendingMap = new Map<string, number>();
    
    for (const [periodKey, { start, end, categoryIds }] of periodGroups) {
      const spending = await prisma.transaction.groupBy({
        by: ['categoryId'],
        where: {
          userId,
          categoryId: { in: categoryIds },
          type: 'expense',
          occurredAt: {
            gte: start,
            lte: end,
          },
        },
        _sum: {
          amount: true,
        },
      });

      // Map spending by "period:categoryId" key
      for (const s of spending) {
        const key = `${periodKey}:${s.categoryId}`;
        spendingMap.set(key, s._sum.amount?.toNumber() || 0);
      }
    }

    // Build response with spending data
    const budgetsWithSpending = budgets.map((budget) => {
      const { start, end } = getPeriodDateRange(budget.period);
      const spendingKey = `${budget.period}:${budget.categoryId}`;
      const spentAmount = spendingMap.get(spendingKey) || 0;
      
      const spent = new Decimal(spentAmount);
      const limit = budget.amountLimit;
      const remaining = limit.minus(spent);
      const percentUsed = limit.isZero() ? 0 : spent.dividedBy(limit).times(100).toNumber();

      return {
        ...budget,
        spent: spent.toNumber(),
        remaining: remaining.toNumber(),
        percentUsed: Math.round(percentUsed * 100) / 100,
        isOverBudget: remaining.isNegative(),
        isNearLimit: percentUsed >= budget.alertAt,
        periodStart: start.toISOString(),
        periodEnd: end.toISOString(),
      };
    });

    return budgetsWithSpending;
  },

  // Get a single budget by ID
  async getBudgetById(userId: string, budgetId: string) {
    const budget = await prisma.categoryBudget.findFirst({
      where: {
        id: budgetId,
        userId,
      },
      include: {
        category: true,
      },
    });

    if (!budget) {
      throw AppError.notFound('Budget');
    }

    const { start, end } = getPeriodDateRange(budget.period);
    
    const spending = await prisma.transaction.aggregate({
      where: {
        userId,
        categoryId: budget.categoryId,
        type: 'expense',
        occurredAt: {
          gte: start,
          lte: end,
        },
      },
      _sum: {
        amount: true,
      },
    });

    const spent = spending._sum.amount || new Decimal(0);
    const limit = budget.amountLimit;
    const remaining = limit.minus(spent);
    const percentUsed = limit.isZero() ? 0 : spent.dividedBy(limit).times(100).toNumber();

    return {
      ...budget,
      spent: spent.toNumber(),
      remaining: remaining.toNumber(),
      percentUsed: Math.round(percentUsed * 100) / 100,
      isOverBudget: remaining.isNegative(),
      isNearLimit: percentUsed >= budget.alertAt,
      periodStart: start.toISOString(),
      periodEnd: end.toISOString(),
    };
  },

  // Create a new budget
  // OPTIMIZED: Parallelize category check + duplicate check (saves ~100ms)
  async createBudget(userId: string, input: CreateBudgetInput) {
    // Run category verification and duplicate check in parallel
    const [category, existing] = await Promise.all([
      prisma.category.findFirst({
        where: { id: input.categoryId, userId },
      }),
      prisma.categoryBudget.findFirst({
        where: { userId, categoryId: input.categoryId, period: input.period },
      }),
    ]);

    if (!category) {
      throw AppError.notFound('Category');
    }

    if (existing) {
      throw AppError.conflict('A budget for this category and period already exists');
    }

    const budget = await prisma.categoryBudget.create({
      data: {
        userId,
        categoryId: input.categoryId,
        amountLimit: input.amountLimit,
        period: input.period,
        alertAt: input.alertAt,
      },
      include: {
        category: true,
      },
    });

    return budget;
  },

  // Update a budget
  async updateBudget(userId: string, budgetId: string, input: UpdateBudgetInput) {
    const budget = await prisma.categoryBudget.findFirst({
      where: {
        id: budgetId,
        userId,
      },
    });

    if (!budget) {
      throw AppError.notFound('Budget');
    }

    const updated = await prisma.categoryBudget.update({
      where: { id: budgetId },
      data: input,
      include: {
        category: true,
      },
    });

    return updated;
  },

  // Delete a budget
  async deleteBudget(userId: string, budgetId: string) {
    const budget = await prisma.categoryBudget.findFirst({
      where: {
        id: budgetId,
        userId,
      },
    });

    if (!budget) {
      throw AppError.notFound('Budget');
    }

    await prisma.categoryBudget.delete({
      where: { id: budgetId },
    });

    return { success: true };
  },

  // Get budget summary for dashboard
  async getBudgetSummary(userId: string) {
    const budgets = await this.getBudgets(userId, { isActive: true });
    
    const totalBudgeted = budgets.reduce((sum, b) => sum + Number(b.amountLimit), 0);
    const totalSpent = budgets.reduce((sum, b) => sum + b.spent, 0);
    const overBudgetCount = budgets.filter(b => b.isOverBudget).length;
    const nearLimitCount = budgets.filter(b => b.isNearLimit && !b.isOverBudget).length;

    return {
      totalBudgets: budgets.length,
      totalBudgeted,
      totalSpent,
      overBudgetCount,
      nearLimitCount,
      budgets: budgets.slice(0, 5), // Top 5 for dashboard
    };
  },
};
