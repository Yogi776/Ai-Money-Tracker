import { prisma } from '../../../config/database.js';

/**
 * Income Intelligence Agent
 * Predicts paycheck/invoice dates, detects low-balance risk, tracks income trends.
 * Purely informational — states predictions are estimates with confidence levels.
 */
export class IncomeAgent {
  async query(userId: string, intent: IncomeIntent): Promise<IncomeResult> {
    switch (intent.type) {
      case 'income_prediction':
        return this.predictIncome(userId);
      case 'income_trend':
        return this.getIncomeTrend(userId, intent.params);
      case 'low_balance_risk':
        return this.detectLowBalanceRisk(userId, intent.params);
      case 'income_sources':
        return this.getIncomeSources(userId);
      default:
        return { type: 'error', data: null, message: 'Unknown income query type' };
    }
  }

  /**
   * Predict next income dates based on historical patterns
   */
  private async predictIncome(userId: string): Promise<IncomeResult> {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    // Get income transactions grouped by merchant (employer/client)
    const incomes = await prisma.transaction.findMany({
      where: { userId, type: 'income', occurredAt: { gte: sixMonthsAgo } },
      orderBy: { occurredAt: 'asc' },
      select: { merchant: true, amount: true, occurredAt: true },
    });

    if (incomes.length === 0) {
      return { type: 'prediction', data: null, message: 'No income data available yet. Log your income transactions to get predictions.' };
    }

    // Group by merchant and detect cadence
    const byMerchant = new Map<string, Array<{ amount: number; date: Date }>>();
    for (const inc of incomes) {
      const key = inc.merchant || 'Unknown';
      if (!byMerchant.has(key)) byMerchant.set(key, []);
      byMerchant.get(key)!.push({ amount: Number(inc.amount), date: inc.occurredAt });
    }

    const predictions: Array<{
      source: string;
      averageAmount: number;
      cadenceDays: number;
      nextExpectedDate: string;
      confidence: string;
    }> = [];

    for (const [merchant, txns] of byMerchant.entries()) {
      if (txns.length < 2) continue;

      // Calculate average interval between payments
      const intervals: number[] = [];
      for (let i = 1; i < txns.length; i++) {
        const diff = (txns[i].date.getTime() - txns[i - 1].date.getTime()) / (24 * 60 * 60 * 1000);
        intervals.push(diff);
      }

      const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
      const avgAmount = txns.reduce((a, b) => a + b.amount, 0) / txns.length;
      const stddevInterval = Math.sqrt(intervals.reduce((sum, i) => sum + Math.pow(i - avgInterval, 2), 0) / intervals.length);

      // Predict next date
      const lastDate = txns[txns.length - 1].date;
      const nextDate = new Date(lastDate.getTime() + avgInterval * 24 * 60 * 60 * 1000);

      // Confidence based on consistency
      const confidence = stddevInterval < 3 ? 'high' : stddevInterval < 7 ? 'medium' : 'low';

      predictions.push({
        source: merchant,
        averageAmount: Math.round(avgAmount * 100) / 100,
        cadenceDays: Math.round(avgInterval),
        nextExpectedDate: nextDate.toISOString().split('T')[0],
        confidence,
      });
    }

    return {
      type: 'prediction',
      data: { predictions, totalSources: predictions.length },
      message: predictions.length > 0
        ? `Based on your income history, I predict ${predictions.length} income source(s). Next expected: ${predictions[0].source} ~₹${predictions[0].averageAmount.toLocaleString()} around ${predictions[0].nextExpectedDate}. Note: these are estimates, not guarantees.`
        : 'Not enough recurring income data to make predictions yet.',
    };
  }

  /**
   * Track income trends over time
   */
  private async getIncomeTrend(userId: string, params: { months?: number }): Promise<IncomeResult> {
    const months = params.months || 12;
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months);

    const monthlyIncome = await prisma.$queryRaw<Array<{ month: string; total: number; count: number }>>`
      SELECT 
        TO_CHAR(occurred_at, 'YYYY-MM') as month,
        SUM(amount)::float as total,
        COUNT(*)::int as count
      FROM transactions
      WHERE user_id = ${userId}::uuid
        AND type = 'income'
        AND occurred_at >= ${startDate}
      GROUP BY TO_CHAR(occurred_at, 'YYYY-MM')
      ORDER BY month ASC
    `;

    if (monthlyIncome.length < 2) {
      return { type: 'trend', data: null, message: 'Need at least 2 months of income data for trend analysis.' };
    }

    const avgMonthly = monthlyIncome.reduce((sum, m) => sum + m.total, 0) / monthlyIncome.length;
    const lastMonth = monthlyIncome[monthlyIncome.length - 1];
    const prevMonth = monthlyIncome[monthlyIncome.length - 2];
    const change = prevMonth.total > 0 ? ((lastMonth.total - prevMonth.total) / prevMonth.total) * 100 : 0;

    return {
      type: 'trend',
      data: {
        monthly: monthlyIncome.map(m => ({ month: m.month, total: m.total, count: m.count })),
        averageMonthly: Math.round(avgMonthly * 100) / 100,
        lastMonthChange: Math.round(change * 100) / 100,
        direction: change > 5 ? 'increasing' : change < -5 ? 'decreasing' : 'stable',
      },
      message: `Your average monthly income is ₹${Math.round(avgMonthly).toLocaleString()}. Income is ${change > 5 ? 'increasing' : change < -5 ? 'decreasing' : 'stable'} (${change > 0 ? '+' : ''}${Math.round(change)}% vs last month).`,
    };
  }

  /**
   * Detect low-balance risk by projecting upcoming expenses vs income
   */
  private async detectLowBalanceRisk(
    userId: string,
    params: { threshold?: number; daysAhead?: number }
  ): Promise<IncomeResult> {
    const threshold = params.threshold || 5000;
    const daysAhead = params.daysAhead || 14;

    // Calculate current "balance" from net income - expenses over last 3 months
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

    const [income, expenses] = await Promise.all([
      prisma.transaction.aggregate({
        _sum: { amount: true },
        where: { userId, type: 'income', occurredAt: { gte: threeMonthsAgo } },
      }),
      prisma.transaction.aggregate({
        _sum: { amount: true },
        where: { userId, type: 'expense', occurredAt: { gte: threeMonthsAgo } },
      }),
    ]);

    const avgMonthlyIncome = Number(income._sum.amount || 0) / 3;
    const avgMonthlyExpense = Number(expenses._sum.amount || 0) / 3;
    const dailyBurnRate = avgMonthlyExpense / 30;
    const dailyIncome = avgMonthlyIncome / 30;

    // Project balance over next N days
    const projections: Array<{ day: number; projectedBalance: number }> = [];
    let balance = avgMonthlyIncome - avgMonthlyExpense; // Current month's estimated balance
    let daysUntilLow = -1;

    for (let day = 1; day <= daysAhead; day++) {
      balance += dailyIncome - dailyBurnRate;
      projections.push({ day, projectedBalance: Math.round(balance * 100) / 100 });
      if (balance < threshold && daysUntilLow === -1) {
        daysUntilLow = day;
      }
    }

    const atRisk = daysUntilLow > 0;

    return {
      type: 'low_balance_risk',
      data: {
        atRisk,
        threshold,
        daysUntilLow: atRisk ? daysUntilLow : null,
        dailyBurnRate: Math.round(dailyBurnRate * 100) / 100,
        avgMonthlyIncome: Math.round(avgMonthlyIncome * 100) / 100,
        avgMonthlyExpense: Math.round(avgMonthlyExpense * 100) / 100,
        projections: projections.filter((_, i) => i % 3 === 0), // Every 3 days
      },
      message: atRisk
        ? `Your balance may drop below ₹${threshold.toLocaleString()} within ${daysUntilLow} days based on your average daily burn rate of ₹${Math.round(dailyBurnRate).toLocaleString()}/day. Consider reducing discretionary spending.`
        : `Your balance looks healthy for the next ${daysAhead} days. Daily burn rate: ₹${Math.round(dailyBurnRate).toLocaleString()}/day.`,
    };
  }

  /**
   * Break down income by source
   */
  private async getIncomeSources(userId: string): Promise<IncomeResult> {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const sources = await prisma.transaction.groupBy({
      by: ['merchant'],
      where: { userId, type: 'income', occurredAt: { gte: sixMonthsAgo } },
      _sum: { amount: true },
      _count: true,
      orderBy: { _sum: { amount: 'desc' } },
    });

    const totalIncome = sources.reduce((sum, s) => sum + Number(s._sum.amount || 0), 0);

    const breakdown = sources.map(s => ({
      source: s.merchant || 'Unknown',
      total: Number(s._sum.amount || 0),
      count: s._count,
      percentage: totalIncome > 0 ? Math.round((Number(s._sum.amount || 0) / totalIncome) * 100) : 0,
      monthlyAvg: Math.round((Number(s._sum.amount || 0) / 6) * 100) / 100,
    }));

    return {
      type: 'income_sources',
      data: { sources: breakdown, totalIncome, period: '6 months' },
      message: `You have ${breakdown.length} income source(s) totaling ₹${Math.round(totalIncome).toLocaleString()} over 6 months. Primary: ${breakdown[0]?.source || 'None'} (${breakdown[0]?.percentage || 0}%).`,
    };
  }
}

export interface IncomeIntent {
  type: 'income_prediction' | 'income_trend' | 'low_balance_risk' | 'income_sources';
  params: Record<string, unknown>;
}

export interface IncomeResult {
  type: string;
  data: unknown;
  message: string;
}

export const incomeAgent = new IncomeAgent();
