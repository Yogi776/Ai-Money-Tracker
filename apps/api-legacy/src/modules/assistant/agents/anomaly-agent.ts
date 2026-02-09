import { prisma } from '../../../config/database.js';
import { notificationTriggers } from '../../notifications/notifications.triggers.js';

/**
 * Anomaly Detection Agent
 * Builds behavioral baseline from transaction history and flags unusual spending.
 * Uses statistical methods (mean + standard deviation) per merchant/category.
 */
export class AnomalyAgent {
  async query(userId: string, intent: AnomalyIntent): Promise<AnomalyResult> {
    switch (intent.type) {
      case 'detect_anomalies':
        return this.detectAnomalies(userId, intent.params);
      case 'explain_transaction':
        return this.explainTransaction(userId, intent.params);
      case 'get_spending_baseline':
        return this.getSpendingBaseline(userId, intent.params);
      default:
        return { type: 'error', data: null, message: 'Unknown anomaly query type' };
    }
  }

  /**
   * Detect anomalous transactions from the last 30 days
   * by comparing to 6-month behavioral baseline
   */
  private async detectAnomalies(
    userId: string,
    params: { days?: number; threshold?: number }
  ): Promise<AnomalyResult> {
    const days = params.days || 30;
    const threshold = params.threshold || 2; // std deviations
    const now = new Date();
    const recentStart = new Date(now);
    recentStart.setDate(now.getDate() - days);
    const baselineStart = new Date(now);
    baselineStart.setMonth(now.getMonth() - 6);

    // Get baseline stats per merchant
    const baselineByMerchant = await prisma.$queryRaw<Array<{
      merchant: string;
      avg_amount: number;
      stddev_amount: number;
      count: number;
    }>>`
      SELECT 
        merchant,
        AVG(amount)::float as avg_amount,
        COALESCE(STDDEV(amount), 0)::float as stddev_amount,
        COUNT(*)::int as count
      FROM transactions
      WHERE user_id = ${userId}::uuid
        AND type = 'expense'
        AND occurred_at >= ${baselineStart}
        AND occurred_at < ${recentStart}
        AND merchant IS NOT NULL
      GROUP BY merchant
      HAVING COUNT(*) >= 3
    `;

    const baselineMap = new Map(
      baselineByMerchant.map(b => [b.merchant, { avg: b.avg_amount, stddev: b.stddev_amount, count: b.count }])
    );

    // Get recent transactions
    const recentTransactions = await prisma.transaction.findMany({
      where: {
        userId,
        type: 'expense',
        occurredAt: { gte: recentStart },
      },
      include: { category: { select: { name: true } } },
      orderBy: { amount: 'desc' },
    });

    // Flag anomalies
    const anomalies = recentTransactions
      .filter(tx => {
        if (!tx.merchant) return false;
        const baseline = baselineMap.get(tx.merchant);
        if (!baseline || baseline.stddev === 0) return false;
        const zScore = (Number(tx.amount) - baseline.avg) / baseline.stddev;
        return zScore > threshold;
      })
      .map(tx => {
        const baseline = baselineMap.get(tx.merchant!)!;
        const zScore = (Number(tx.amount) - baseline.avg) / baseline.stddev;
        return {
          transactionId: tx.id,
          merchant: tx.merchant!,
          amount: Number(tx.amount),
          date: tx.occurredAt,
          category: tx.category?.name || 'Unknown',
          averageAmount: Math.round(baseline.avg * 100) / 100,
          standardDeviation: Math.round(baseline.stddev * 100) / 100,
          zScore: Math.round(zScore * 100) / 100,
          severity: zScore > 3 ? 'high' : zScore > 2.5 ? 'medium' : 'low',
          reason: `This charge is ₹${Math.round(Number(tx.amount) - baseline.avg).toLocaleString()} above your average of ₹${Math.round(baseline.avg).toLocaleString()} at ${tx.merchant}.`,
        };
      });

    // Trigger notifications for high-severity anomalies
    for (const anomaly of anomalies.filter(a => a.severity === 'high')) {
      notificationTriggers.anomalyDetected(userId, {
        transactionId: anomaly.transactionId,
        merchant: anomaly.merchant,
        amount: anomaly.amount,
        reason: anomaly.reason,
      });
    }

    return {
      type: 'anomalies',
      data: {
        anomalies,
        totalFlagged: anomalies.length,
        highSeverity: anomalies.filter(a => a.severity === 'high').length,
        analysisWindow: `${days} days`,
        baselineWindow: '6 months',
      },
      message: anomalies.length > 0
        ? `We noticed ${anomalies.length} unusual transaction(s). ${anomalies[0].reason}`
        : 'No unusual transactions detected. Your spending patterns look normal.',
    };
  }

  /**
   * Explain a specific transaction in context
   */
  private async explainTransaction(
    userId: string,
    params: { transactionId?: string; merchant?: string; amount?: number }
  ): Promise<AnomalyResult> {
    let tx;
    if (params.transactionId) {
      tx = await prisma.transaction.findFirst({
        where: { id: params.transactionId, userId },
        include: { category: { select: { name: true } } },
      });
    } else if (params.merchant) {
      tx = await prisma.transaction.findFirst({
        where: { userId, merchant: { contains: params.merchant, mode: 'insensitive' } },
        include: { category: { select: { name: true } } },
        orderBy: { occurredAt: 'desc' },
      });
    }

    if (!tx) {
      return { type: 'error', data: null, message: 'Transaction not found.' };
    }

    // Get history for this merchant
    const history = await prisma.transaction.aggregate({
      where: { userId, merchant: tx.merchant, type: 'expense' },
      _avg: { amount: true },
      _min: { amount: true },
      _max: { amount: true },
      _count: true,
    });

    const avg = history._avg.amount?.toNumber() || 0;
    const isHigher = Number(tx.amount) > avg * 1.3;
    const isLower = Number(tx.amount) < avg * 0.7;

    return {
      type: 'explanation',
      data: {
        transaction: {
          amount: Number(tx.amount),
          merchant: tx.merchant,
          category: tx.category?.name,
          date: tx.occurredAt,
        },
        history: {
          averageAmount: Math.round(avg * 100) / 100,
          minAmount: history._min.amount?.toNumber() || 0,
          maxAmount: history._max.amount?.toNumber() || 0,
          totalTransactions: history._count,
        },
        assessment: isHigher ? 'above_average' : isLower ? 'below_average' : 'normal',
      },
      message: isHigher
        ? `This ₹${Number(tx.amount).toLocaleString()} charge at ${tx.merchant} is ${Math.round((Number(tx.amount) / avg - 1) * 100)}% above your average of ₹${Math.round(avg).toLocaleString()}.`
        : `This charge at ${tx.merchant} looks normal based on your spending history (avg: ₹${Math.round(avg).toLocaleString()}).`,
    };
  }

  /**
   * Get the user's spending baseline per category and merchant
   */
  private async getSpendingBaseline(
    userId: string,
    params: { months?: number }
  ): Promise<AnomalyResult> {
    const months = params.months || 6;
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months);

    const [categoryBaseline, merchantBaseline] = await Promise.all([
      prisma.$queryRaw<Array<{ category_name: string; avg_monthly: number; total: number }>>`
        SELECT 
          c.name as category_name,
          (SUM(t.amount) / ${months})::float as avg_monthly,
          SUM(t.amount)::float as total
        FROM transactions t
        JOIN categories c ON t.category_id = c.id
        WHERE t.user_id = ${userId}::uuid
          AND t.type = 'expense'
          AND t.occurred_at >= ${startDate}
        GROUP BY c.name
        ORDER BY avg_monthly DESC
      `,
      prisma.$queryRaw<Array<{ merchant: string; avg_amount: number; frequency: number }>>`
        SELECT 
          merchant,
          AVG(amount)::float as avg_amount,
          COUNT(*)::int as frequency
        FROM transactions
        WHERE user_id = ${userId}::uuid
          AND type = 'expense'
          AND occurred_at >= ${startDate}
          AND merchant IS NOT NULL
        GROUP BY merchant
        ORDER BY frequency DESC
        LIMIT 20
      `,
    ]);

    return {
      type: 'baseline',
      data: {
        categoryBaseline: categoryBaseline.map(c => ({
          category: c.category_name,
          avgMonthly: Math.round(c.avg_monthly * 100) / 100,
          total: Math.round(c.total * 100) / 100,
        })),
        merchantBaseline: merchantBaseline.map(m => ({
          merchant: m.merchant,
          avgAmount: Math.round(m.avg_amount * 100) / 100,
          frequency: m.frequency,
        })),
        period: `${months} months`,
      },
      message: `Your spending baseline across ${categoryBaseline.length} categories and ${merchantBaseline.length} merchants.`,
    };
  }
}

export interface AnomalyIntent {
  type: 'detect_anomalies' | 'explain_transaction' | 'get_spending_baseline';
  params: Record<string, unknown>;
}

export interface AnomalyResult {
  type: string;
  data: unknown;
  message: string;
}

export const anomalyAgent = new AnomalyAgent();
