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

    // Calculate spent amount for each budget
    const budgetsWithSpending = await Promise.all(
      budgets.map(async (budget) => {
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
      })
    );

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
      throw new AppError('Budget not found', 404);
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
  async createBudget(userId: string, input: CreateBudgetInput) {
    // Verify category belongs to user
    const category = await prisma.category.findFirst({
      where: {
        id: input.categoryId,
        userId,
      },
    });

    if (!category) {
      throw new AppError('Category not found', 404);
    }

    // Check if budget already exists for this category/period
    const existing = await prisma.categoryBudget.findFirst({
      where: {
        userId,
        categoryId: input.categoryId,
        period: input.period,
      },
    });

    if (existing) {
      throw new AppError('A budget for this category and period already exists', 400);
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
      throw new AppError('Budget not found', 404);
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
      throw new AppError('Budget not found', 404);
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
