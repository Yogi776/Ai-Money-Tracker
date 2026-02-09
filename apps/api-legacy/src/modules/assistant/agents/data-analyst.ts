import { prisma } from '../../../config/database.js';
import { Prisma } from '@prisma/client';

// Data Analyst Agent - Handles data queries and aggregations
export class DataAnalystAgent {
  async query(userId: string, intent: QueryIntent): Promise<QueryResult> {
    switch (intent.type) {
      case 'total_spent':
        return this.getTotalSpent(userId, intent.params);
      case 'category_breakdown':
        return this.getCategoryBreakdown(userId, intent.params);
      case 'spending_trend':
        return this.getSpendingTrend(userId, intent.params);
      case 'top_expenses':
        return this.getTopExpenses(userId, intent.params);
      case 'compare_periods':
        return this.comparePeriods(userId, intent.params as { period1: { from: Date; to: Date }; period2: { from: Date; to: Date } });
      default:
        return { type: 'error', data: null, message: 'Unknown query type' };
    }
  }

  private async getTotalSpent(
    userId: string,
    params: { from?: Date; to?: Date; category?: string }
  ): Promise<QueryResult> {
    const where: Prisma.TransactionWhereInput = {
      userId,
      type: 'expense',
    };

    if (params.from || params.to) {
      where.occurredAt = {};
      if (params.from) where.occurredAt.gte = params.from;
      if (params.to) where.occurredAt.lte = params.to;
    }

    if (params.category) {
      const cat = await prisma.category.findFirst({
        where: { userId, name: { contains: params.category, mode: 'insensitive' } },
      });
      if (cat) where.categoryId = cat.id;
    }

    const result = await prisma.transaction.aggregate({
      where,
      _sum: { amount: true },
      _count: true,
    });

    return {
      type: 'total',
      data: {
        amount: result._sum.amount?.toNumber() || 0,
        count: result._count,
        period: params.from && params.to 
          ? `${params.from.toISOString().slice(0, 10)} to ${params.to.toISOString().slice(0, 10)}`
          : 'all time',
      },
      message: `Total spent: ₹${result._sum.amount?.toNumber().toLocaleString() || 0}`,
    };
  }

  private async getCategoryBreakdown(
    userId: string,
    params: { from?: Date; to?: Date; type?: 'expense' | 'income' }
  ): Promise<QueryResult> {
    const where: Prisma.TransactionWhereInput = {
      userId,
      type: params.type || 'expense',
    };

    if (params.from || params.to) {
      where.occurredAt = {};
      if (params.from) where.occurredAt.gte = params.from;
      if (params.to) where.occurredAt.lte = params.to;
    }

    const results = await prisma.transaction.groupBy({
      by: ['categoryId'],
      where,
      _sum: { amount: true },
      _count: true,
      orderBy: { _sum: { amount: 'desc' } },
    });

    const categoryIds = results.map(r => r.categoryId);
    const categories = await prisma.category.findMany({
      where: { id: { in: categoryIds } },
    });
    const categoryMap = new Map(categories.map(c => [c.id, c.name]));

    const total = results.reduce((sum, r) => sum + (r._sum.amount?.toNumber() || 0), 0);

    const breakdown = results.map(r => ({
      category: categoryMap.get(r.categoryId) || 'Unknown',
      amount: r._sum.amount?.toNumber() || 0,
      count: r._count,
      percentage: total > 0 ? Math.round(((r._sum.amount?.toNumber() || 0) / total) * 100) : 0,
    }));

    return {
      type: 'breakdown',
      data: breakdown,
      message: `Top category: ${breakdown[0]?.category || 'None'} (${breakdown[0]?.percentage || 0}%)`,
    };
  }

  /**
   * Get spending trend over time
   * OPTIMIZED: Uses SQL GROUP BY instead of loading all transactions
   */
  private async getSpendingTrend(
    userId: string,
    params: { months?: number }
  ): Promise<QueryResult> {
    const months = params.months || 6;
    const now = new Date();
    const startDate = new Date(now.getFullYear(), now.getMonth() - months, 1);

    // OPTIMIZED: Use SQL aggregation instead of loading all transactions
    const monthlyData = await prisma.$queryRaw<Array<{ month: string; total: number }>>`
      SELECT 
        TO_CHAR(occurred_at, 'YYYY-MM') as month,
        COALESCE(SUM(amount), 0)::float as total
      FROM transactions
      WHERE user_id = ${userId}::uuid
        AND type = 'expense'
        AND occurred_at >= ${startDate}
      GROUP BY TO_CHAR(occurred_at, 'YYYY-MM')
      ORDER BY month ASC
    `;

    const trend = monthlyData.map(row => ({ 
      month: row.month, 
      amount: row.total 
    }));

    // Calculate trend direction
    let direction = 'stable';
    if (trend.length >= 2) {
      const recent = trend.slice(-2);
      if (recent[1].amount > recent[0].amount * 1.1) direction = 'increasing';
      else if (recent[1].amount < recent[0].amount * 0.9) direction = 'decreasing';
    }

    return {
      type: 'trend',
      data: { trend, direction },
      message: `Spending is ${direction} over the last ${months} months`,
    };
  }

  private async getTopExpenses(
    userId: string,
    params: { from?: Date; to?: Date; limit?: number }
  ): Promise<QueryResult> {
    const where: Prisma.TransactionWhereInput = {
      userId,
      type: 'expense',
    };

    if (params.from || params.to) {
      where.occurredAt = {};
      if (params.from) where.occurredAt.gte = params.from;
      if (params.to) where.occurredAt.lte = params.to;
    }

    const transactions = await prisma.transaction.findMany({
      where,
      include: { category: { select: { name: true } } },
      orderBy: { amount: 'desc' },
      take: params.limit || 5,
    });

    const topExpenses = transactions.map(tx => ({
      amount: tx.amount.toNumber(),
      merchant: tx.merchant || 'Unknown',
      category: tx.category?.name || 'Unknown',
      date: tx.occurredAt,
    }));

    return {
      type: 'list',
      data: topExpenses,
      message: `Top expense: ₹${topExpenses[0]?.amount.toLocaleString() || 0} at ${topExpenses[0]?.merchant || 'Unknown'}`,
    };
  }

  private async comparePeriods(
    userId: string,
    params: { period1: { from: Date; to: Date }; period2: { from: Date; to: Date } }
  ): Promise<QueryResult> {
    const [result1, result2] = await Promise.all([
      prisma.transaction.aggregate({
        where: {
          userId,
          type: 'expense',
          occurredAt: { gte: params.period1.from, lte: params.period1.to },
        },
        _sum: { amount: true },
      }),
      prisma.transaction.aggregate({
        where: {
          userId,
          type: 'expense',
          occurredAt: { gte: params.period2.from, lte: params.period2.to },
        },
        _sum: { amount: true },
      }),
    ]);

    const amount1 = result1._sum.amount?.toNumber() || 0;
    const amount2 = result2._sum.amount?.toNumber() || 0;
    const diff = amount2 - amount1;
    const percentChange = amount1 > 0 ? Math.round((diff / amount1) * 100) : 0;

    return {
      type: 'comparison',
      data: {
        period1: { amount: amount1 },
        period2: { amount: amount2 },
        difference: diff,
        percentChange,
      },
      message: `Spending ${diff > 0 ? 'increased' : 'decreased'} by ${Math.abs(percentChange)}%`,
    };
  }
}

export interface QueryIntent {
  type: 'total_spent' | 'category_breakdown' | 'spending_trend' | 'top_expenses' | 'compare_periods';
  params: Record<string, unknown>;
}

export interface QueryResult {
  type: string;
  data: unknown;
  message: string;
}

export const dataAnalystAgent = new DataAnalystAgent();
