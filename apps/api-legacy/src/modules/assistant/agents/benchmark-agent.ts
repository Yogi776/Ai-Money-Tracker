/**
 * Benchmark Agent
 * Compares user spending to averages, standards, and best practices
 */

import { prisma } from '../../../config/database.js';

// =============================================================================
// BENCHMARK DATA (Industry Standards & Best Practices)
// =============================================================================

// Recommended spending percentages based on 50/30/20 rule and Indian context
const SPENDING_BENCHMARKS: Record<string, SpendingBenchmark> = {
  'food & dining': {
    category: 'Food & Dining',
    recommendedPercentage: { min: 10, max: 15, ideal: 12 },
    description: 'Includes groceries and eating out',
    tips: [
      'Cook at home more often',
      'Plan meals weekly',
      'Use grocery lists to avoid impulse buys',
    ],
  },
  'groceries': {
    category: 'Groceries',
    recommendedPercentage: { min: 8, max: 12, ideal: 10 },
    description: 'Essential food and household items',
    tips: [
      'Buy in bulk for frequently used items',
      'Compare prices across stores',
      'Use seasonal produce',
    ],
  },
  'transport': {
    category: 'Transport',
    recommendedPercentage: { min: 5, max: 15, ideal: 10 },
    description: 'Commute, fuel, and vehicle maintenance',
    tips: [
      'Use public transport when possible',
      'Carpool to reduce costs',
      'Consider cycling for short distances',
    ],
  },
  'housing': {
    category: 'Housing',
    recommendedPercentage: { min: 25, max: 35, ideal: 28 },
    description: 'Rent or mortgage payments',
    tips: [
      'Housing should not exceed 30% of income',
      'Consider roommates to split costs',
      'Negotiate rent during renewal',
    ],
  },
  'utilities': {
    category: 'Utilities',
    recommendedPercentage: { min: 3, max: 8, ideal: 5 },
    description: 'Electricity, water, gas, internet',
    tips: [
      'Switch to energy-efficient appliances',
      'Turn off lights and devices when not in use',
      'Review utility plans annually',
    ],
  },
  'bills & utilities': {
    category: 'Bills & Utilities',
    recommendedPercentage: { min: 5, max: 10, ideal: 7 },
    description: 'All utility and bill payments',
    tips: [
      'Set up autopay to avoid late fees',
      'Review subscriptions quarterly',
      'Negotiate better rates',
    ],
  },
  'entertainment': {
    category: 'Entertainment',
    recommendedPercentage: { min: 3, max: 8, ideal: 5 },
    description: 'Movies, streaming, events, hobbies',
    tips: [
      'Set a monthly entertainment budget',
      'Look for free activities',
      'Share streaming subscriptions',
    ],
  },
  'shopping': {
    category: 'Shopping',
    recommendedPercentage: { min: 3, max: 10, ideal: 5 },
    description: 'Clothing, electronics, general purchases',
    tips: [
      'Wait 24-48 hours before purchases over ₹1000',
      'Buy during sales seasons',
      'Unsubscribe from retail emails',
    ],
  },
  'healthcare': {
    category: 'Healthcare',
    recommendedPercentage: { min: 3, max: 8, ideal: 5 },
    description: 'Medical expenses and insurance',
    tips: [
      'Maintain health insurance coverage',
      'Use generic medications when possible',
      'Schedule preventive checkups',
    ],
  },
  'education': {
    category: 'Education',
    recommendedPercentage: { min: 2, max: 10, ideal: 5 },
    description: 'Courses, books, skill development',
    tips: [
      'Use free online resources',
      'Look for employer education benefits',
      'Invest in high-value skills',
    ],
  },
  'savings': {
    category: 'Savings',
    recommendedPercentage: { min: 15, max: 30, ideal: 20 },
    description: 'Emergency fund, investments, goals',
    tips: [
      'Pay yourself first - save before spending',
      'Automate your savings',
      'Increase savings with each raise',
    ],
  },
};

// Financial health benchmarks
const FINANCIAL_BENCHMARKS = {
  savingsRate: {
    excellent: 25,
    good: 20,
    average: 15,
    belowAverage: 10,
    poor: 5,
  },
  emergencyFund: {
    excellent: 6, // months of expenses
    good: 4,
    average: 3,
    belowAverage: 1,
    poor: 0,
  },
  debtToIncomeRatio: {
    excellent: 10,
    good: 20,
    average: 30,
    belowAverage: 40,
    poor: 50,
  },
};

// =============================================================================
// INTERFACES
// =============================================================================

interface SpendingBenchmark {
  category: string;
  recommendedPercentage: { min: number; max: number; ideal: number };
  description: string;
  tips: string[];
}

export interface CategoryBenchmarkResult {
  category: string;
  userSpending: number;
  userPercentage: number;
  benchmark: {
    min: number;
    max: number;
    ideal: number;
  };
  status: 'excellent' | 'good' | 'high' | 'very_high';
  difference: number; // Positive means overspending
  recommendation: string;
  tips: string[];
}

export interface OverallBenchmarkResult {
  categories: CategoryBenchmarkResult[];
  overallStatus: 'excellent' | 'good' | 'needs_attention' | 'concerning';
  totalOverspending: number;
  areasOfConcern: string[];
  areasOfExcellence: string[];
  summary: string;
  recommendations: string[];
}

export interface SavingsRateBenchmark {
  userRate: number;
  rating: 'excellent' | 'good' | 'average' | 'below_average' | 'poor';
  benchmarkComparison: string;
  recommendation: string;
  targetRate: number;
  potentialIncrease: number;
}

export interface PeerComparison {
  metric: string;
  userValue: number;
  averageValue: number;
  percentile: number; // Where user stands (0-100)
  status: 'above_average' | 'average' | 'below_average';
  insight: string;
}

// =============================================================================
// BENCHMARK AGENT CLASS
// =============================================================================

export class BenchmarkAgent {
  /**
   * Compare user's spending to benchmarks across all categories
   */
  async compareTooBenchmarks(userId: string): Promise<OverallBenchmarkResult> {
    const spendingData = await this.getUserSpendingData(userId);
    const { monthlyIncome, categorySpending } = spendingData;

    const results: CategoryBenchmarkResult[] = [];
    let totalOverspending = 0;
    const areasOfConcern: string[] = [];
    const areasOfExcellence: string[] = [];

    // Analyze each category
    for (const [category, amount] of categorySpending) {
      const result = this.analyzeCategoryBenchmark(category, amount, monthlyIncome);
      results.push(result);

      if (result.difference > 0) {
        totalOverspending += result.difference;
        if (result.status === 'very_high') {
          areasOfConcern.push(category);
        }
      } else if (result.status === 'excellent') {
        areasOfExcellence.push(category);
      }
    }

    // Determine overall status
    let overallStatus: 'excellent' | 'good' | 'needs_attention' | 'concerning';
    const overspendingPercentage = (totalOverspending / monthlyIncome) * 100;

    if (overspendingPercentage <= 5 && areasOfConcern.length === 0) {
      overallStatus = 'excellent';
    } else if (overspendingPercentage <= 15 && areasOfConcern.length <= 1) {
      overallStatus = 'good';
    } else if (overspendingPercentage <= 30) {
      overallStatus = 'needs_attention';
    } else {
      overallStatus = 'concerning';
    }

    // Generate summary and recommendations
    const summary = this.generateBenchmarkSummary(overallStatus, areasOfConcern, areasOfExcellence);
    const recommendations = this.generateBenchmarkRecommendations(results, areasOfConcern);

    return {
      categories: results.sort((a, b) => b.difference - a.difference),
      overallStatus,
      totalOverspending: Math.round(totalOverspending),
      areasOfConcern,
      areasOfExcellence,
      summary,
      recommendations,
    };
  }

  /**
   * Check if spending in a specific category is appropriate
   */
  async isCategorySpendingAppropriate(
    userId: string,
    category: string
  ): Promise<CategoryBenchmarkResult> {
    const spendingData = await this.getUserSpendingData(userId);
    const { monthlyIncome, categorySpending } = spendingData;

    const amount = categorySpending.get(category) || 0;
    return this.analyzeCategoryBenchmark(category, amount, monthlyIncome);
  }

  /**
   * Get savings rate benchmark comparison
   */
  async getSavingsRateBenchmark(userId: string): Promise<SavingsRateBenchmark> {
    const spendingData = await this.getUserSpendingData(userId);
    const { monthlyIncome, totalExpenses } = spendingData;

    const monthlySavings = Math.max(0, monthlyIncome - totalExpenses);
    const userRate = monthlyIncome > 0 ? (monthlySavings / monthlyIncome) * 100 : 0;

    let rating: 'excellent' | 'good' | 'average' | 'below_average' | 'poor';
    let benchmarkComparison: string;

    if (userRate >= FINANCIAL_BENCHMARKS.savingsRate.excellent) {
      rating = 'excellent';
      benchmarkComparison = 'Your savings rate is in the top tier! You\'re doing better than 90% of people.';
    } else if (userRate >= FINANCIAL_BENCHMARKS.savingsRate.good) {
      rating = 'good';
      benchmarkComparison = 'Your savings rate is above average. You\'re in the top 30% of savers.';
    } else if (userRate >= FINANCIAL_BENCHMARKS.savingsRate.average) {
      rating = 'average';
      benchmarkComparison = 'Your savings rate is average. There\'s room for improvement.';
    } else if (userRate >= FINANCIAL_BENCHMARKS.savingsRate.belowAverage) {
      rating = 'below_average';
      benchmarkComparison = 'Your savings rate is below average. Focus on increasing it.';
    } else {
      rating = 'poor';
      benchmarkComparison = 'Your savings rate needs immediate attention. Start small and build up.';
    }

    const targetRate = FINANCIAL_BENCHMARKS.savingsRate.good;
    const potentialIncrease = Math.max(0, (targetRate - userRate) / 100 * monthlyIncome);

    let recommendation: string;
    if (userRate >= targetRate) {
      recommendation = 'Great job! Consider investing your surplus for long-term growth.';
    } else {
      recommendation = `Aim to save at least ${targetRate}% of your income. ` +
        `That\'s ₹${Math.round(monthlyIncome * targetRate / 100).toLocaleString()} per month.`;
    }

    return {
      userRate: Math.round(userRate * 10) / 10,
      rating,
      benchmarkComparison,
      recommendation,
      targetRate,
      potentialIncrease: Math.round(potentialIncrease),
    };
  }

  /**
   * Get peer comparison insights
   */
  async getPeerComparison(userId: string): Promise<PeerComparison[]> {
    const spendingData = await this.getUserSpendingData(userId);
    const { monthlyIncome, totalExpenses, categorySpending } = spendingData;

    const comparisons: PeerComparison[] = [];

    // Savings rate comparison
    const savingsRate = monthlyIncome > 0 ? ((monthlyIncome - totalExpenses) / monthlyIncome) * 100 : 0;
    const avgSavingsRate = 15; // Average Indian savings rate
    comparisons.push({
      metric: 'Savings Rate',
      userValue: Math.round(savingsRate * 10) / 10,
      averageValue: avgSavingsRate,
      percentile: this.calculatePercentile(savingsRate, avgSavingsRate, 10),
      status: savingsRate > avgSavingsRate * 1.1 ? 'above_average' :
              savingsRate < avgSavingsRate * 0.9 ? 'below_average' : 'average',
      insight: savingsRate > avgSavingsRate
        ? `You save ${Math.round(savingsRate - avgSavingsRate)}% more than average`
        : `You save ${Math.round(avgSavingsRate - savingsRate)}% less than average`,
    });

    // Food spending comparison (as % of income)
    const foodSpending = categorySpending.get('Food & Dining') || categorySpending.get('Groceries') || 0;
    const foodPercentage = monthlyIncome > 0 ? (foodSpending / monthlyIncome) * 100 : 0;
    const avgFoodPercentage = 12;
    comparisons.push({
      metric: 'Food & Dining',
      userValue: Math.round(foodPercentage * 10) / 10,
      averageValue: avgFoodPercentage,
      percentile: this.calculatePercentile(avgFoodPercentage, foodPercentage, 5), // Lower is better for spending
      status: foodPercentage < avgFoodPercentage * 0.9 ? 'above_average' :
              foodPercentage > avgFoodPercentage * 1.1 ? 'below_average' : 'average',
      insight: foodPercentage < avgFoodPercentage
        ? `You spend ${Math.round(avgFoodPercentage - foodPercentage)}% less on food than average`
        : `You spend ${Math.round(foodPercentage - avgFoodPercentage)}% more on food than average`,
    });

    // Entertainment spending
    const entertainmentSpending = categorySpending.get('Entertainment') || 0;
    const entertainmentPercentage = monthlyIncome > 0 ? (entertainmentSpending / monthlyIncome) * 100 : 0;
    const avgEntertainmentPercentage = 5;
    comparisons.push({
      metric: 'Entertainment',
      userValue: Math.round(entertainmentPercentage * 10) / 10,
      averageValue: avgEntertainmentPercentage,
      percentile: this.calculatePercentile(avgEntertainmentPercentage, entertainmentPercentage, 3),
      status: entertainmentPercentage < avgEntertainmentPercentage * 0.9 ? 'above_average' :
              entertainmentPercentage > avgEntertainmentPercentage * 1.1 ? 'below_average' : 'average',
      insight: entertainmentPercentage < avgEntertainmentPercentage
        ? 'Your entertainment spending is well controlled'
        : 'You spend more on entertainment than average',
    });

    return comparisons;
  }

  /**
   * Get reasonable budget for a category
   */
  async getReasonableBudget(
    userId: string,
    category: string
  ): Promise<{
    currentSpending: number;
    recommendedBudget: number;
    minimumBudget: number;
    maximumBudget: number;
    explanation: string;
  }> {
    const spendingData = await this.getUserSpendingData(userId);
    const { monthlyIncome, categorySpending } = spendingData;

    const currentSpending = categorySpending.get(category) || 0;
    const benchmark = this.findBenchmark(category);

    if (!benchmark) {
      return {
        currentSpending: Math.round(currentSpending),
        recommendedBudget: Math.round(currentSpending * 0.9), // Suggest 10% reduction
        minimumBudget: Math.round(currentSpending * 0.7),
        maximumBudget: Math.round(currentSpending * 1.1),
        explanation: `No specific benchmark available for ${category}. ` +
          `Based on your spending pattern, consider keeping it around ₹${Math.round(currentSpending).toLocaleString()}.`,
      };
    }

    const recommendedBudget = Math.round(monthlyIncome * benchmark.recommendedPercentage.ideal / 100);
    const minimumBudget = Math.round(monthlyIncome * benchmark.recommendedPercentage.min / 100);
    const maximumBudget = Math.round(monthlyIncome * benchmark.recommendedPercentage.max / 100);

    let explanation = `For ${category}, experts recommend spending ${benchmark.recommendedPercentage.min}-${benchmark.recommendedPercentage.max}% of income. `;
    
    if (currentSpending > maximumBudget) {
      explanation += `Your current spending of ₹${Math.round(currentSpending).toLocaleString()} ` +
        `is above the recommended maximum of ₹${maximumBudget.toLocaleString()}.`;
    } else if (currentSpending < minimumBudget) {
      explanation += `Your current spending of ₹${Math.round(currentSpending).toLocaleString()} ` +
        `is below average, which is great!`;
    } else {
      explanation += `Your current spending of ₹${Math.round(currentSpending).toLocaleString()} ` +
        `is within the healthy range.`;
    }

    return {
      currentSpending: Math.round(currentSpending),
      recommendedBudget,
      minimumBudget,
      maximumBudget,
      explanation,
    };
  }

  /**
   * Get natural language benchmark explanation
   */
  async explainBenchmarks(userId: string): Promise<string> {
    const benchmark = await this.compareTooBenchmarks(userId);
    const savingsRate = await this.getSavingsRateBenchmark(userId);

    let explanation = `## How Your Spending Compares\n\n`;

    // Overall status
    const statusIcon = benchmark.overallStatus === 'excellent' ? '🏆' :
                       benchmark.overallStatus === 'good' ? '👍' :
                       benchmark.overallStatus === 'needs_attention' ? '⚠️' : '🚨';
    
    explanation += `### Overall Status: ${statusIcon} ${benchmark.overallStatus.replace('_', ' ').toUpperCase()}\n\n`;
    explanation += `${benchmark.summary}\n\n`;

    // Savings rate
    explanation += `### Savings Rate\n`;
    explanation += `Your savings rate: **${savingsRate.userRate}%** (${savingsRate.rating})\n`;
    explanation += `${savingsRate.benchmarkComparison}\n\n`;

    // Areas of concern
    if (benchmark.areasOfConcern.length > 0) {
      explanation += `### Areas to Improve 🔴\n`;
      for (const area of benchmark.areasOfConcern) {
        const cat = benchmark.categories.find(c => c.category.toLowerCase().includes(area.toLowerCase()));
        if (cat) {
          explanation += `- **${cat.category}**: ${cat.userPercentage.toFixed(1)}% of income ` +
            `(recommended: ${cat.benchmark.ideal}%)\n`;
        }
      }
      explanation += `\n`;
    }

    // Areas of excellence
    if (benchmark.areasOfExcellence.length > 0) {
      explanation += `### You're Doing Great! 🟢\n`;
      for (const area of benchmark.areasOfExcellence) {
        explanation += `- ${area}\n`;
      }
      explanation += `\n`;
    }

    // Category breakdown
    explanation += `### Category Breakdown\n\n`;
    explanation += `| Category | Your % | Ideal % | Status |\n`;
    explanation += `|----------|--------|---------|--------|\n`;
    
    for (const cat of benchmark.categories.slice(0, 6)) {
      const statusEmoji = cat.status === 'excellent' ? '✅' :
                         cat.status === 'good' ? '👍' :
                         cat.status === 'high' ? '⚠️' : '🔴';
      explanation += `| ${cat.category} | ${cat.userPercentage.toFixed(1)}% | ${cat.benchmark.ideal}% | ${statusEmoji} |\n`;
    }

    explanation += `\n### Top Recommendations\n`;
    for (const rec of benchmark.recommendations.slice(0, 3)) {
      explanation += `- ${rec}\n`;
    }

    return explanation;
  }

  // =============================================================================
  // PRIVATE HELPER METHODS
  // =============================================================================

  /**
   * Get user spending data for benchmark comparison
   * OPTIMIZED: Parallelized income and expense queries
   */
  private async getUserSpendingData(userId: string): Promise<{
    monthlyIncome: number;
    totalExpenses: number;
    categorySpending: Map<string, number>;
  }> {
    const now = new Date();
    const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 1);
    const monthsAnalyzed = 3;

    // OPTIMIZATION: Run income and expense queries in parallel
    const [income, expenses] = await Promise.all([
      // Get income
      prisma.transaction.aggregate({
        where: {
          userId,
          type: 'income',
          occurredAt: { gte: threeMonthsAgo },
        },
        _sum: { amount: true },
      }),
      // Get expenses by category
      prisma.transaction.groupBy({
        by: ['categoryId'],
        where: {
          userId,
          type: 'expense',
          occurredAt: { gte: threeMonthsAgo },
        },
        _sum: { amount: true },
      }),
    ]);

    // Get category names (depends on expenses results)
    const categoryIds = expenses.map(e => e.categoryId);
    const categories = await prisma.category.findMany({
      where: { id: { in: categoryIds } },
      select: { id: true, name: true },
    });
    const categoryMap = new Map(categories.map(c => [c.id, c.name]));

    // Calculate monthly values
    const totalIncome = income._sum.amount?.toNumber() || 0;
    let monthlyIncome = totalIncome / monthsAnalyzed;

    let totalExpenses = 0;
    const categorySpending = new Map<string, number>();

    for (const exp of expenses) {
      const amount = (exp._sum.amount?.toNumber() || 0) / monthsAnalyzed;
      totalExpenses += amount;
      const categoryName = categoryMap.get(exp.categoryId) || 'Other';
      categorySpending.set(categoryName, amount);
    }

    // Estimate income if not available
    if (monthlyIncome === 0 && totalExpenses > 0) {
      monthlyIncome = totalExpenses / 0.7; // Assume 70% spent
    }

    return { monthlyIncome, totalExpenses, categorySpending };
  }

  private analyzeCategoryBenchmark(
    category: string,
    amount: number,
    monthlyIncome: number
  ): CategoryBenchmarkResult {
    const benchmark = this.findBenchmark(category);
    const userPercentage = monthlyIncome > 0 ? (amount / monthlyIncome) * 100 : 0;

    if (!benchmark) {
      return {
        category,
        userSpending: Math.round(amount),
        userPercentage: Math.round(userPercentage * 10) / 10,
        benchmark: { min: 0, max: 10, ideal: 5 },
        status: 'good',
        difference: 0,
        recommendation: 'No specific benchmark available for this category.',
        tips: ['Track this category to understand your spending patterns'],
      };
    }

    let status: 'excellent' | 'good' | 'high' | 'very_high';
    const difference = amount - (monthlyIncome * benchmark.recommendedPercentage.ideal / 100);

    if (userPercentage <= benchmark.recommendedPercentage.min) {
      status = 'excellent';
    } else if (userPercentage <= benchmark.recommendedPercentage.ideal) {
      status = 'good';
    } else if (userPercentage <= benchmark.recommendedPercentage.max) {
      status = 'high';
    } else {
      status = 'very_high';
    }

    let recommendation: string;
    switch (status) {
      case 'excellent':
        recommendation = `Great job! Your ${category} spending is well below average.`;
        break;
      case 'good':
        recommendation = `Your ${category} spending is within healthy limits.`;
        break;
      case 'high':
        recommendation = `Your ${category} spending is slightly high. Consider reducing by ₹${Math.round(difference).toLocaleString()}.`;
        break;
      case 'very_high':
        recommendation = `Your ${category} spending is significantly above recommended levels. Target: ₹${Math.round(monthlyIncome * benchmark.recommendedPercentage.ideal / 100).toLocaleString()}/month.`;
        break;
    }

    return {
      category: benchmark.category,
      userSpending: Math.round(amount),
      userPercentage: Math.round(userPercentage * 10) / 10,
      benchmark: benchmark.recommendedPercentage,
      status,
      difference: Math.round(difference),
      recommendation,
      tips: benchmark.tips,
    };
  }

  private findBenchmark(category: string): SpendingBenchmark | null {
    const lowerCategory = category.toLowerCase();
    
    // Direct match
    if (SPENDING_BENCHMARKS[lowerCategory]) {
      return SPENDING_BENCHMARKS[lowerCategory];
    }

    // Partial match
    for (const [key, benchmark] of Object.entries(SPENDING_BENCHMARKS)) {
      if (lowerCategory.includes(key) || key.includes(lowerCategory)) {
        return benchmark;
      }
    }

    return null;
  }

  private generateBenchmarkSummary(
    status: string,
    areasOfConcern: string[],
    _areasOfExcellence: string[]
  ): string {
    if (status === 'excellent') {
      return 'Your spending is well-balanced across all categories. You\'re managing your money better than most!';
    } else if (status === 'good') {
      return 'Your overall spending is healthy with minor areas for improvement. Keep up the good work!';
    } else if (status === 'needs_attention') {
      return `Some spending categories need attention, particularly ${areasOfConcern.join(', ')}. ` +
        `Small adjustments can make a big difference.`;
    } else {
      return `Your spending patterns show significant overspending in ${areasOfConcern.length} categories. ` +
        `A budget review is recommended.`;
    }
  }

  private generateBenchmarkRecommendations(
    results: CategoryBenchmarkResult[],
    areasOfConcern: string[]
  ): string[] {
    const recommendations: string[] = [];

    // Prioritize areas of concern
    for (const area of areasOfConcern.slice(0, 2)) {
      const result = results.find(r => r.category.toLowerCase().includes(area.toLowerCase()));
      if (result && result.difference > 0) {
        recommendations.push(
          `Reduce ${result.category} spending by ₹${result.difference.toLocaleString()}/month to reach healthy levels`
        );
      }
    }

    // Add general recommendations
    const highCategories = results.filter(r => r.status === 'high' || r.status === 'very_high');
    if (highCategories.length > 0 && recommendations.length < 3) {
      recommendations.push(`Track daily expenses in ${highCategories[0].category} for one week`);
    }

    if (recommendations.length < 3) {
      recommendations.push('Review subscriptions and cancel unused services');
    }
    if (recommendations.length < 3) {
      recommendations.push('Set category-specific budgets and monitor weekly');
    }

    return recommendations;
  }

  private calculatePercentile(userValue: number, average: number, stdDev: number): number {
    // Simplified percentile calculation using normal distribution approximation
    const zScore = (userValue - average) / stdDev;
    // Convert z-score to percentile (0-100)
    const percentile = Math.round((1 - Math.exp(-0.717 * zScore - 0.416 * zScore * zScore)) * 100);
    return Math.max(0, Math.min(100, percentile));
  }
}

// =============================================================================
// SINGLETON EXPORT
// =============================================================================

export const benchmarkAgent = new BenchmarkAgent();
