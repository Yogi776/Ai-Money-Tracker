import { prisma } from '../../../config/database.js';
import { cacheService } from '../../../services/cache.service.js';

// Cache TTL: 5 minutes for savings analysis (avoids duplicate computation)
const SAVINGS_CACHE_TTL = 300;

// Cost Saving Agent - Identifies savings opportunities
export class CostSavingAgent {
  /**
   * Analyze savings opportunities for a user
   * OPTIMIZED: Results are cached for 5 minutes to avoid duplicate computation
   */
  async analyzeSavings(userId: string): Promise<SavingsAnalysis> {
    const cacheKey = `savings:analysis:${userId}`;
    
    return cacheService.getOrSet(cacheKey, async () => {
      return this.performSavingsAnalysis(userId);
    }, SAVINGS_CACHE_TTL);
  }

  /**
   * Internal method that performs the actual analysis
   */
  private async performSavingsAnalysis(userId: string): Promise<SavingsAnalysis> {
    // Get last 3 months of expenses
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        type: 'expense',
        occurredAt: { gte: threeMonthsAgo },
      },
      include: {
        category: { select: { name: true } },
      },
    });

    const suggestions: SavingSuggestion[] = [];

    // Analyze by category
    const categoryTotals = new Map<string, { total: number; count: number; transactions: typeof transactions }>();
    
    for (const tx of transactions) {
      const cat = tx.category?.name || 'Other';
      const current = categoryTotals.get(cat) || { total: 0, count: 0, transactions: [] };
      current.total += tx.amount.toNumber();
      current.count += 1;
      current.transactions.push(tx);
      categoryTotals.set(cat, current);
    }

    // Find high-spending categories
    const sortedCategories = Array.from(categoryTotals.entries())
      .sort((a, b) => b[1].total - a[1].total);

    // Calculate average for comparison
    const totalSpend = transactions.reduce((sum, tx) => sum + tx.amount.toNumber(), 0);
    const monthlySpend = totalSpend / 3;
    
    // Create category analysis
    const categoryAnalysis: CategoryAnalysis[] = sortedCategories.slice(0, 5).map(([category, data]) => {
      const monthlyAvg = data.total / 3;
      const percentage = Math.round((data.total / totalSpend) * 100);
      
      // Determine trend (simplified - in production would compare to previous period)
      let trend: 'increasing' | 'decreasing' | 'stable' = 'stable';
      if (percentage > 30) trend = 'increasing';
      else if (percentage < 10) trend = 'decreasing';
      
      return {
        category,
        currentSpend: Math.round(monthlyAvg),
        average: Math.round(monthlyAvg),
        percentage,
        trend,
        transactionCount: data.count,
      };
    });

    // Suggestion 1: High category spending
    const topCategory = sortedCategories[0];
    if (topCategory && topCategory[1].total > 10000) {
      const monthlyAvg = topCategory[1].total / 3;
      const percentage = Math.round((topCategory[1].total / totalSpend) * 100);
      suggestions.push({
        type: 'category_reduction',
        category: topCategory[0],
        currentSpend: topCategory[1].total,
        potentialSavings: Math.round(monthlyAvg * 0.15),
        suggestion: `${topCategory[0]} takes ${percentage}% of your budget. Reduce by 15% to save significantly.`,
        priority: percentage > 40 ? 'high' : 'medium',
        details: `You spend ₹${Math.round(monthlyAvg).toLocaleString()}/month on ${topCategory[0]}. A 15% reduction would save ₹${Math.round(monthlyAvg * 0.15).toLocaleString()}/month.`,
      });
    }

    // Suggestion 2: Frequent small transactions (subscription candidates)
    for (const [category, data] of categoryTotals) {
      const avgAmount = data.total / data.count;
      if (data.count > 10 && avgAmount < 500) {
        const monthlyCount = Math.round(data.count / 3);
        suggestions.push({
          type: 'consolidation',
          category,
          currentSpend: data.total,
          potentialSavings: Math.round((data.total / 3) * 0.2),
          suggestion: `${monthlyCount} small ${category} transactions/month. Consider bulk buying or alternatives.`,
          priority: 'medium',
          details: `Small frequent purchases add up. Consolidating could reduce impulse spending.`,
        });
      }
    }

    // Suggestion 3: Entertainment/Dining if high
    const entertainmentCats = ['Entertainment', 'Food & Dining'];
    for (const cat of entertainmentCats) {
      const data = categoryTotals.get(cat);
      if (data && data.total > 15000) {
        const monthlyAvg = data.total / 3;
        suggestions.push({
          type: 'lifestyle',
          category: cat,
          currentSpend: data.total,
          potentialSavings: Math.round(monthlyAvg * 0.25),
          suggestion: `High ${cat} spending detected. Meal prep or home entertainment can help.`,
          priority: monthlyAvg > 10000 ? 'high' : 'medium',
          details: cat === 'Food & Dining' 
            ? 'Cooking at home 3x more per week could save 25% on food expenses.'
            : 'Free entertainment options and subscription audits can reduce costs.',
        });
      }
    }

    // Suggestion 4: Transport optimization
    const transport = categoryTotals.get('Transport');
    if (transport && transport.total > 10000) {
      const monthlyAvg = transport.total / 3;
      suggestions.push({
        type: 'category_reduction',
        category: 'Transport',
        currentSpend: transport.total,
        potentialSavings: Math.round(monthlyAvg * 0.2),
        suggestion: 'Consider carpooling, public transit, or combining trips to save on transport.',
        priority: 'medium',
        details: 'Transportation costs can often be reduced through better planning.',
      });
    }

    // Suggestion 5: Subscription audit
    const subscriptionLike = Array.from(categoryTotals.entries())
      .filter(([, data]) => {
        const avgAmount = data.total / data.count;
        return avgAmount >= 200 && avgAmount <= 2000 && data.count >= 3;
      });
    
    if (subscriptionLike.length > 0) {
      const potentialSavings = subscriptionLike.reduce((sum, [, data]) => sum + (data.total / 3) * 0.3, 0);
      suggestions.push({
        type: 'subscription',
        category: 'Subscriptions',
        currentSpend: subscriptionLike.reduce((sum, [, data]) => sum + data.total, 0),
        potentialSavings: Math.round(potentialSavings),
        suggestion: 'Review recurring subscriptions. Cancel unused services to save.',
        priority: 'low',
        details: 'Many people pay for subscriptions they rarely use.',
      });
    }

    // Calculate total potential savings
    const totalPotentialSavings = suggestions.reduce((sum, s) => sum + s.potentialSavings, 0);

    // Sort by priority and potential savings
    suggestions.sort((a, b) => {
      const priorityOrder = { high: 0, medium: 1, low: 2 };
      if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
        return priorityOrder[a.priority] - priorityOrder[b.priority];
      }
      return b.potentialSavings - a.potentialSavings;
    });

    return {
      totalMonthlySpend: Math.round(monthlySpend),
      potentialMonthlySavings: Math.round(totalPotentialSavings),
      suggestions: suggestions.slice(0, 5),
      categoryAnalysis,
      summary: suggestions.length > 0
        ? `Found ${suggestions.length} saving opportunities totaling ₹${totalPotentialSavings.toLocaleString()}/month`
        : 'Your spending looks well-managed. Keep it up!',
      healthScore: this.calculateHealthScore(monthlySpend, totalPotentialSavings, suggestions),
    };
  }

  private calculateHealthScore(monthlySpend: number, potentialSavings: number, suggestions: SavingSuggestion[]): number {
    // Score from 0-100
    let score = 80; // Base score
    
    // Deduct for high potential savings ratio
    const savingsRatio = potentialSavings / monthlySpend;
    if (savingsRatio > 0.3) score -= 30;
    else if (savingsRatio > 0.2) score -= 20;
    else if (savingsRatio > 0.1) score -= 10;
    
    // Deduct for high-priority suggestions
    const highPriority = suggestions.filter(s => s.priority === 'high').length;
    score -= highPriority * 10;
    
    // Bonus for low spending
    if (monthlySpend < 30000) score += 10;
    
    return Math.max(0, Math.min(100, score));
  }
}

export interface SavingSuggestion {
  type: 'category_reduction' | 'consolidation' | 'lifestyle' | 'subscription';
  category: string;
  currentSpend: number;
  potentialSavings: number;
  suggestion: string;
  priority: 'high' | 'medium' | 'low';
  details?: string;
}

export interface CategoryAnalysis {
  category: string;
  currentSpend: number;
  average: number;
  percentage: number;
  trend: 'increasing' | 'decreasing' | 'stable';
  transactionCount: number;
}

export interface SavingsAnalysis {
  totalMonthlySpend: number;
  potentialMonthlySavings: number;
  suggestions: SavingSuggestion[];
  categoryAnalysis: CategoryAnalysis[];
  summary: string;
  healthScore: number;
}

export const costSavingAgent = new CostSavingAgent();
