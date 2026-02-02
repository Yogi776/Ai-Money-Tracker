import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import {
  SummaryQuery,
  CategoriesQuery,
  TrendsQuery,
  TopMerchantsQuery,
  SummaryResponse,
  CategoryBreakdown,
  TrendDataPoint,
  TopMerchant,
} from './analytics.schema.js';

export class AnalyticsService {
  // Get summary for a period
  async getSummary(userId: string, query: SummaryQuery): Promise<SummaryResponse[]> {
    const { period, from, to } = query;
    const dateRange = this.getDateRange(from, to, period);

    const results: SummaryResponse[] = [];
    
    for (const range of dateRange) {
      const where: Prisma.TransactionWhereInput = {
        userId,
        occurredAt: {
          gte: range.start,
          lt: range.end,
        },
      };

      const aggregations = await prisma.transaction.groupBy({
        by: ['type'],
        where,
        _sum: { amount: true },
        _count: true,
      });

      const income = aggregations.find(a => a.type === 'income');
      const expense = aggregations.find(a => a.type === 'expense');

      const totalIncome = income?._sum.amount?.toNumber() || 0;
      const totalExpense = expense?._sum.amount?.toNumber() || 0;

      results.push({
        period: range.label,
        totalIncome,
        totalExpense,
        netSavings: totalIncome - totalExpense,
        transactionCount: (income?._count || 0) + (expense?._count || 0),
      });
    }

    return results;
  }

  // Get category breakdown
  async getCategoryBreakdown(userId: string, query: CategoriesQuery): Promise<CategoryBreakdown[]> {
    const { from, to, type } = query;
    
    const where: Prisma.TransactionWhereInput = { userId };
    
    if (from || to) {
      where.occurredAt = {};
      if (from) where.occurredAt.gte = new Date(from);
      if (to) where.occurredAt.lte = new Date(to);
    }
    
    if (type) {
      where.type = type;
    }

    // Get totals by category
    const aggregations = await prisma.transaction.groupBy({
      by: ['categoryId', 'type'],
      where,
      _sum: { amount: true },
      _count: true,
    });

    // Get category names
    const categoryIds = [...new Set(aggregations.map(a => a.categoryId))];
    const categories = await prisma.category.findMany({
      where: { id: { in: categoryIds } },
      select: { id: true, name: true, type: true },
    });

    const categoryMap = new Map(categories.map(c => [c.id, c]));

    // Calculate totals for percentages
    const totalByType = new Map<string, number>();
    for (const agg of aggregations) {
      const current = totalByType.get(agg.type) || 0;
      totalByType.set(agg.type, current + (agg._sum.amount?.toNumber() || 0));
    }

    // Build response
    const breakdown: CategoryBreakdown[] = aggregations.map(agg => {
      const category = categoryMap.get(agg.categoryId);
      const total = agg._sum.amount?.toNumber() || 0;
      const typeTotal = totalByType.get(agg.type) || 1;

      return {
        categoryId: agg.categoryId,
        categoryName: category?.name || 'Unknown',
        type: agg.type as 'expense' | 'income',
        total,
        count: agg._count,
        percentage: Math.round((total / typeTotal) * 100 * 100) / 100,
      };
    });

    // Sort by total descending
    return breakdown.sort((a, b) => b.total - a.total);
  }

  // Get trends over time
  async getTrends(userId: string, query: TrendsQuery): Promise<TrendDataPoint[]> {
    const { interval, from, to } = query;
    
    // Get default date range (last 12 periods)
    const endDate = to ? new Date(to) : new Date();
    let startDate: Date;
    
    if (from) {
      startDate = new Date(from);
    } else {
      startDate = new Date(endDate);
      switch (interval) {
        case 'day':
          startDate.setDate(startDate.getDate() - 30);
          break;
        case 'week':
          startDate.setDate(startDate.getDate() - 84); // 12 weeks
          break;
        case 'month':
          startDate.setMonth(startDate.getMonth() - 12);
          break;
      }
    }

    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        occurredAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      select: {
        type: true,
        amount: true,
        occurredAt: true,
      },
      orderBy: { occurredAt: 'asc' },
    });

    // Group by period
    const periodMap = new Map<string, { income: number; expense: number }>();

    for (const tx of transactions) {
      const periodKey = this.getPeriodKey(tx.occurredAt, interval);
      const current = periodMap.get(periodKey) || { income: 0, expense: 0 };
      
      if (tx.type === 'income') {
        current.income += tx.amount.toNumber();
      } else {
        current.expense += tx.amount.toNumber();
      }
      
      periodMap.set(periodKey, current);
    }

    // Build response
    const trends: TrendDataPoint[] = [];
    const periods = this.generatePeriods(startDate, endDate, interval);
    
    for (const period of periods) {
      const data = periodMap.get(period) || { income: 0, expense: 0 };
      trends.push({
        period,
        income: Math.round(data.income * 100) / 100,
        expense: Math.round(data.expense * 100) / 100,
        net: Math.round((data.income - data.expense) * 100) / 100,
      });
    }

    return trends;
  }

  // Get top merchants by spending
  async getTopMerchants(userId: string, query: TopMerchantsQuery): Promise<TopMerchant[]> {
    const { from, to, limit } = query;
    
    const where: Prisma.TransactionWhereInput = {
      userId,
      type: 'expense',
      merchant: { not: null },
    };
    
    if (from || to) {
      where.occurredAt = {};
      if (from) where.occurredAt.gte = new Date(from);
      if (to) where.occurredAt.lte = new Date(to);
    }

    // Get totals by merchant
    const aggregations = await prisma.transaction.groupBy({
      by: ['merchant'],
      where,
      _sum: { amount: true },
      _count: true,
      orderBy: { _sum: { amount: 'desc' } },
      take: limit,
    });

    // Calculate total for percentage
    const total = aggregations.reduce((sum, a) => sum + (a._sum.amount?.toNumber() || 0), 0);

    return aggregations.map(agg => ({
      merchant: agg.merchant || 'Unknown',
      total: agg._sum.amount?.toNumber() || 0,
      count: agg._count,
      percentage: total > 0 ? Math.round(((agg._sum.amount?.toNumber() || 0) / total) * 100 * 100) / 100 : 0,
    }));
  }

  // Helper: Get date ranges for summary
  private getDateRange(from?: string, to?: string, period?: string): Array<{ start: Date; end: Date; label: string }> {
    const ranges: Array<{ start: Date; end: Date; label: string }> = [];
    
    // Use end of today to ensure current period is included
    const now = new Date();
    const endDate = to ? new Date(to) : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    let startDate: Date;
    
    if (from) {
      startDate = new Date(from);
    } else {
      startDate = new Date(now);
      switch (period) {
        case 'monthly':
          startDate.setMonth(startDate.getMonth() - 11); // Include current month + 11 previous
          break;
        case 'quarterly':
          startDate.setMonth(startDate.getMonth() - 11);
          break;
        case 'yearly':
          startDate.setFullYear(startDate.getFullYear() - 4); // Include current year + 4 previous
          break;
        default:
          startDate.setMonth(startDate.getMonth() - 11);
      }
    }
    
    // Start from the beginning of the start period
    startDate = new Date(startDate.getFullYear(), startDate.getMonth(), 1);

    let current = new Date(startDate);
    
    // Use <= to include the current period
    while (current <= endDate) {
      let periodStart: Date;
      let periodEnd: Date;
      let label: string;

      switch (period) {
        case 'monthly':
          periodStart = new Date(current.getFullYear(), current.getMonth(), 1);
          periodEnd = new Date(current.getFullYear(), current.getMonth() + 1, 1);
          label = periodStart.toISOString().slice(0, 7);
          current.setMonth(current.getMonth() + 1);
          break;
        case 'quarterly':
          const quarter = Math.floor(current.getMonth() / 3);
          periodStart = new Date(current.getFullYear(), quarter * 3, 1);
          periodEnd = new Date(current.getFullYear(), quarter * 3 + 3, 1);
          label = `${current.getFullYear()}-Q${quarter + 1}`;
          current.setMonth(current.getMonth() + 3);
          break;
        case 'yearly':
          periodStart = new Date(current.getFullYear(), 0, 1);
          periodEnd = new Date(current.getFullYear() + 1, 0, 1);
          label = current.getFullYear().toString();
          current.setFullYear(current.getFullYear() + 1);
          break;
        default:
          periodStart = new Date(current.getFullYear(), current.getMonth(), 1);
          periodEnd = new Date(current.getFullYear(), current.getMonth() + 1, 1);
          label = periodStart.toISOString().slice(0, 7);
          current.setMonth(current.getMonth() + 1);
      }

      ranges.push({ start: periodStart, end: periodEnd, label });
    }

    return ranges;
  }

  // Helper: Get period key for a date
  private getPeriodKey(date: Date, interval: string): string {
    switch (interval) {
      case 'day':
        return date.toISOString().slice(0, 10);
      case 'week':
        const weekStart = new Date(date);
        weekStart.setDate(date.getDate() - date.getDay());
        return weekStart.toISOString().slice(0, 10);
      case 'month':
        return date.toISOString().slice(0, 7);
      default:
        return date.toISOString().slice(0, 7);
    }
  }

  // Helper: Generate period labels
  private generatePeriods(start: Date, end: Date, interval: string): string[] {
    const periods: string[] = [];
    const current = new Date(start);

    while (current <= end) {
      periods.push(this.getPeriodKey(current, interval));
      
      switch (interval) {
        case 'day':
          current.setDate(current.getDate() + 1);
          break;
        case 'week':
          current.setDate(current.getDate() + 7);
          break;
        case 'month':
          current.setMonth(current.getMonth() + 1);
          break;
      }
    }

    return [...new Set(periods)];
  }
}

export const analyticsService = new AnalyticsService();
