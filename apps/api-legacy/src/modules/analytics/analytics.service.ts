import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { cacheService } from '../../services/cache.service.js';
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

// Cache TTLs in seconds
const CACHE_TTL = {
  SUMMARY: 300,      // 5 minutes
  CATEGORIES: 300,   // 5 minutes
  TRENDS: 600,       // 10 minutes
  TOP_MERCHANTS: 300 // 5 minutes
};

export class AnalyticsService {
  // Get summary for a period (with caching)
  // Optimized: Run all date range queries in parallel for faster response
  async getSummary(userId: string, query: SummaryQuery): Promise<SummaryResponse[]> {
    const { period, from, to } = query;
    const cacheKey = `analytics:summary:${userId}:${period || 'monthly'}:${from || ''}:${to || ''}`;
    
    return cacheService.getOrSet(cacheKey, async () => {
      const dateRange = this.getDateRange(from, to, period);
      
      // Run all date range queries in parallel for better performance
      const aggregationPromises = dateRange.map(range => {
        const where: Prisma.TransactionWhereInput = {
          userId,
          occurredAt: {
            gte: range.start,
            lt: range.end,
          },
        };

        return prisma.transaction.groupBy({
          by: ['type'],
          where,
          _sum: { amount: true },
          _count: true,
        }).then(aggregations => ({ range, aggregations }));
      });

      const aggregationResults = await Promise.all(aggregationPromises);

      // Process results in order
      return aggregationResults.map(({ range, aggregations }) => {
        const income = aggregations.find(a => a.type === 'income');
        const expense = aggregations.find(a => a.type === 'expense');

        const totalIncome = income?._sum.amount?.toNumber() || 0;
        const totalExpense = expense?._sum.amount?.toNumber() || 0;

        return {
          period: range.label,
          totalIncome,
          totalExpense,
          netSavings: totalIncome - totalExpense,
          transactionCount: (income?._count || 0) + (expense?._count || 0),
        };
      });
    }, CACHE_TTL.SUMMARY);
  }

  // Get category breakdown (with caching)
  async getCategoryBreakdown(userId: string, query: CategoriesQuery): Promise<CategoryBreakdown[]> {
    const { from, to, type } = query;
    const cacheKey = `analytics:categories:${userId}:${from || ''}:${to || ''}:${type || 'all'}`;
    
    return cacheService.getOrSet(cacheKey, async () => {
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
      // OPTIMIZED: Sort by amount in database instead of in-memory
      const aggregations = await prisma.transaction.groupBy({
        by: ['categoryId', 'type'],
        where,
        _sum: { amount: true },
        _count: true,
        orderBy: { _sum: { amount: 'desc' } }, // Database sorting instead of JS sort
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

      // Build response (already sorted by database query)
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

      // Already sorted by amount DESC in the database query
      return breakdown;
    }, CACHE_TTL.CATEGORIES);
  }

  /**
   * Get trends over time (with caching)
   * OPTIMIZED: Uses SQL GROUP BY with DATE_TRUNC instead of loading all transactions
   */
  async getTrends(userId: string, query: TrendsQuery): Promise<TrendDataPoint[]> {
    const { interval, from, to } = query;
    const cacheKey = `analytics:trends:${userId}:${interval || 'month'}:${from || ''}:${to || ''}`;
    
    return cacheService.getOrSet(cacheKey, async () => {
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

      // Map interval to PostgreSQL DATE_TRUNC format
      // SECURITY: Whitelist truncUnit to prevent SQL injection via interval values
      const truncUnit = interval === 'day' ? 'day' : interval === 'week' ? 'week' : 'month';
      const dateFormat = interval === 'day' ? 'YYYY-MM-DD' : interval === 'week' ? 'YYYY-MM-DD' : 'YYYY-MM';

      // OPTIMIZED: Use SQL GROUP BY instead of loading all transactions
      // SECURITY FIX: Use Prisma.sql tagged template for parameterized queries
      // Note: truncUnit & dateFormat are whitelisted above (hardcoded, never from user input),
      // so using Prisma.raw() for them is safe. User data (userId, dates) is parameterized.
      const aggregatedData = await prisma.$queryRaw<Array<{
        period: string;
        type: string;
        total: number;
      }>>(Prisma.sql`
        SELECT 
          TO_CHAR(DATE_TRUNC(${Prisma.raw(`'${truncUnit}'`)}, occurred_at), ${Prisma.raw(`'${dateFormat}'`)}) as period,
          type,
          COALESCE(SUM(amount), 0)::float as total
        FROM transactions
        WHERE user_id = ${userId}::uuid
          AND occurred_at >= ${startDate.toISOString()}::timestamptz
          AND occurred_at <= ${endDate.toISOString()}::timestamptz
        GROUP BY DATE_TRUNC(${Prisma.raw(`'${truncUnit}'`)}, occurred_at), type
        ORDER BY period ASC
      `);

      // Build period map from aggregated data
      const periodMap = new Map<string, { income: number; expense: number }>();
      for (const row of aggregatedData) {
        const current = periodMap.get(row.period) || { income: 0, expense: 0 };
        if (row.type === 'income') {
          current.income = row.total;
        } else {
          current.expense = row.total;
        }
        periodMap.set(row.period, current);
      }

      // Build response with all periods (including empty ones)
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
    }, CACHE_TTL.TRENDS);
  }

  // Get top merchants by spending (with caching)
  async getTopMerchants(userId: string, query: TopMerchantsQuery): Promise<TopMerchant[]> {
    const { from, to, limit } = query;
    const cacheKey = `analytics:merchants:${userId}:${from || ''}:${to || ''}:${limit || 10}`;
    
    return cacheService.getOrSet(cacheKey, async () => {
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
    }, CACHE_TTL.TOP_MERCHANTS);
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
