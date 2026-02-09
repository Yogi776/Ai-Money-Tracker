import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '../../config/database.js';
import { requireAuth } from '../../utils/requireAuth.js';
import { authenticate } from '../../middleware/auth.js';

const router = Router();

router.use(authenticate);

/**
 * Generate a weekly review for the current user
 */
router.get('/weekly', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - 7);

    const [expenses, income, categories] = await Promise.all([
      prisma.transaction.aggregate({
        _sum: { amount: true },
        _count: true,
        where: { userId, type: 'expense', occurredAt: { gte: weekStart, lte: now } },
      }),
      prisma.transaction.aggregate({
        _sum: { amount: true },
        where: { userId, type: 'income', occurredAt: { gte: weekStart, lte: now } },
      }),
      prisma.transaction.groupBy({
        by: ['categoryId'],
        where: { userId, type: 'expense', occurredAt: { gte: weekStart, lte: now } },
        _sum: { amount: true },
        orderBy: { _sum: { amount: 'desc' } },
        take: 5,
      }),
    ]);

    // Get category names
    const categoryIds = categories.map(c => c.categoryId);
    const categoryNames = await prisma.category.findMany({
      where: { id: { in: categoryIds } },
      select: { id: true, name: true },
    });

    const totalSpent = Number(expenses._sum.amount || 0);
    const totalIncome = Number(income._sum.amount || 0);

    const topCategories = categories.map(c => {
      const cat = categoryNames.find(cn => cn.id === c.categoryId);
      return { name: cat?.name || 'Unknown', amount: Number(c._sum.amount || 0) };
    });

    // Get previous week for comparison
    const prevWeekStart = new Date(weekStart);
    prevWeekStart.setDate(prevWeekStart.getDate() - 7);
    const prevExpenses = await prisma.transaction.aggregate({
      _sum: { amount: true },
      where: { userId, type: 'expense', occurredAt: { gte: prevWeekStart, lte: weekStart } },
    });
    const prevTotalSpent = Number(prevExpenses._sum.amount || 0);
    const spendingChange = prevTotalSpent > 0 ? ((totalSpent - prevTotalSpent) / prevTotalSpent) * 100 : 0;

    res.json({
      review: {
        period: { start: weekStart.toISOString(), end: now.toISOString() },
        totalSpent,
        totalIncome,
        netSavings: totalIncome - totalSpent,
        transactionCount: expenses._count,
        topCategories,
        comparison: {
          previousWeekSpent: prevTotalSpent,
          changePercent: Math.round(spendingChange * 100) / 100,
          direction: spendingChange > 0 ? 'increased' : spendingChange < 0 ? 'decreased' : 'same',
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Generate a monthly review
 */
router.get('/monthly', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const [expenses, income, categories, budgets] = await Promise.all([
      prisma.transaction.aggregate({
        _sum: { amount: true },
        _count: true,
        where: { userId, type: 'expense', occurredAt: { gte: monthStart, lte: monthEnd } },
      }),
      prisma.transaction.aggregate({
        _sum: { amount: true },
        where: { userId, type: 'income', occurredAt: { gte: monthStart, lte: monthEnd } },
      }),
      prisma.transaction.groupBy({
        by: ['categoryId'],
        where: { userId, type: 'expense', occurredAt: { gte: monthStart, lte: monthEnd } },
        _sum: { amount: true },
        orderBy: { _sum: { amount: 'desc' } },
      }),
      prisma.categoryBudget.findMany({
        where: { userId, isActive: true, period: 'monthly' },
        include: { category: { select: { id: true, name: true } } },
      }),
    ]);

    const categorySpending = new Map(categories.map(c => [c.categoryId, Number(c._sum.amount || 0)]));

    const budgetPerformance = budgets.map(b => {
      const spent = categorySpending.get(b.categoryId) || 0;
      const limit = Number(b.amountLimit);
      return {
        category: b.category.name,
        spent,
        limit,
        percentage: Math.round((spent / limit) * 100),
        status: spent > limit ? 'over' : spent > limit * 0.8 ? 'near' : 'on_track',
      };
    });

    const totalSpent = Number(expenses._sum.amount || 0);
    const totalIncome = Number(income._sum.amount || 0);

    res.json({
      review: {
        month: monthStart.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        period: { start: monthStart.toISOString(), end: monthEnd.toISOString() },
        totalSpent,
        totalIncome,
        netSavings: totalIncome - totalSpent,
        savingsRate: totalIncome > 0 ? Math.round(((totalIncome - totalSpent) / totalIncome) * 100) : 0,
        transactionCount: expenses._count,
        budgetPerformance,
        categoriesOverBudget: budgetPerformance.filter(b => b.status === 'over').map(b => b.category),
        categoriesOnTrack: budgetPerformance.filter(b => b.status === 'on_track').map(b => b.category),
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
