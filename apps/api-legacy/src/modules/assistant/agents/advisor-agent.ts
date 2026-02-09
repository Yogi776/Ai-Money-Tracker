/**
 * Financial Advisor Agent
 * Provides personalized financial advice, recommendations, and health assessments
 */

import { prisma } from '../../../config/database.js';

// =============================================================================
// INTERFACES
// =============================================================================

export interface FinancialHealthScore {
  overall: number; // 0-100
  categories: {
    savingsRate: number;
    emergencyFund: number;
    debtManagement: number;
    spendingControl: number;
    diversification: number;
  };
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  summary: string;
  improvements: string[];
}

export interface FinancialAdvice {
  priority: 'high' | 'medium' | 'low';
  category: string;
  title: string;
  advice: string;
  actionItems: string[];
  potentialImpact: string;
  timeframe: string;
}

export interface EmergencyFundRecommendation {
  recommendedAmount: number;
  currentEstimate: number;
  monthsOfExpensesCovered: number;
  targetMonths: number;
  status: 'excellent' | 'good' | 'needs_attention' | 'critical';
  recommendation: string;
  buildingPlan: {
    monthlySavings: number;
    monthsToTarget: number;
  };
}

export interface SubscriptionAnalysis {
  totalMonthly: number;
  subscriptions: SubscriptionItem[];
  recommendations: SubscriptionRecommendation[];
  potentialSavings: number;
  summary: string;
}

export interface SubscriptionItem {
  name: string;
  amount: number;
  category: string;
  frequency: 'monthly' | 'yearly';
  usageEstimate: 'high' | 'medium' | 'low' | 'unknown';
}

export interface SubscriptionRecommendation {
  subscription: string;
  action: 'keep' | 'review' | 'cancel' | 'downgrade';
  reason: string;
  potentialSavings: number;
}

export interface BudgetRecommendation {
  method: string; // e.g., "50/30/20"
  breakdown: BudgetCategory[];
  currentVsRecommended: CategoryComparison[];
  adjustments: BudgetAdjustment[];
  summary: string;
}

export interface BudgetCategory {
  category: string;
  percentage: number;
  amount: number;
  description: string;
}

export interface CategoryComparison {
  category: string;
  current: number;
  recommended: number;
  difference: number;
  status: 'over' | 'under' | 'on_track';
}

export interface BudgetAdjustment {
  category: string;
  currentAmount: number;
  recommendedAmount: number;
  action: string;
}

export interface PersonalizedAdviceRequest {
  topic?: 'savings' | 'spending' | 'debt' | 'emergency_fund' | 'investments' | 'general';
  specificQuestion?: string;
}

export interface ComprehensiveAdvice {
  healthScore: FinancialHealthScore;
  topAdvice: FinancialAdvice[];
  emergencyFund: EmergencyFundRecommendation;
  budgetRecommendation: BudgetRecommendation;
  quickWins: string[];
  longTermGoals: string[];
}

// =============================================================================
// ADVISOR AGENT CLASS
// =============================================================================

export class AdvisorAgent {
  /**
   * Get comprehensive financial advice
   */
  async getComprehensiveAdvice(userId: string): Promise<ComprehensiveAdvice> {
    const [healthScore, emergencyFund, budgetRecommendation] = await Promise.all([
      this.calculateFinancialHealth(userId),
      this.getEmergencyFundRecommendation(userId),
      this.getBudgetRecommendation(userId),
    ]);

    const topAdvice = await this.generateTopAdvice(userId, healthScore);
    const quickWins = this.generateQuickWins(healthScore, emergencyFund);
    const longTermGoals = this.generateLongTermGoals(healthScore);

    return {
      healthScore,
      topAdvice,
      emergencyFund,
      budgetRecommendation,
      quickWins,
      longTermGoals,
    };
  }

  /**
   * Calculate overall financial health score
   */
  async calculateFinancialHealth(userId: string): Promise<FinancialHealthScore> {
    const financialData = await this.getFinancialData(userId);
    
    // Calculate individual scores
    const savingsRate = this.calculateSavingsRateScore(financialData);
    const emergencyFund = this.calculateEmergencyFundScore(financialData);
    const debtManagement = this.calculateDebtManagementScore(financialData);
    const spendingControl = this.calculateSpendingControlScore(financialData);
    const diversification = this.calculateDiversificationScore(financialData);

    // Calculate overall score (weighted average)
    const overall = Math.round(
      savingsRate * 0.25 +
      emergencyFund * 0.25 +
      debtManagement * 0.15 +
      spendingControl * 0.25 +
      diversification * 0.10
    );

    // Determine grade
    let grade: 'A' | 'B' | 'C' | 'D' | 'F';
    if (overall >= 90) grade = 'A';
    else if (overall >= 80) grade = 'B';
    else if (overall >= 70) grade = 'C';
    else if (overall >= 60) grade = 'D';
    else grade = 'F';

    // Generate summary and improvements
    const summary = this.generateHealthSummary(overall, grade);
    const improvements = this.generateImprovements({
      savingsRate,
      emergencyFund,
      debtManagement,
      spendingControl,
      diversification,
    });

    return {
      overall,
      categories: {
        savingsRate,
        emergencyFund,
        debtManagement,
        spendingControl,
        diversification,
      },
      grade,
      summary,
      improvements,
    };
  }

  /**
   * Get emergency fund recommendation
   */
  async getEmergencyFundRecommendation(userId: string): Promise<EmergencyFundRecommendation> {
    const financialData = await this.getFinancialData(userId);
    const { monthlyExpenses, monthlySavings } = financialData;

    // Recommend 6 months of expenses
    const targetMonths = 6;
    const recommendedAmount = monthlyExpenses * targetMonths;
    
    // Estimate current emergency fund (3 months of savings as approximation)
    const currentEstimate = monthlySavings * 3;
    const monthsOfExpensesCovered = monthlyExpenses > 0 
      ? currentEstimate / monthlyExpenses 
      : 0;

    // Determine status
    let status: 'excellent' | 'good' | 'needs_attention' | 'critical';
    if (monthsOfExpensesCovered >= 6) status = 'excellent';
    else if (monthsOfExpensesCovered >= 3) status = 'good';
    else if (monthsOfExpensesCovered >= 1) status = 'needs_attention';
    else status = 'critical';

    // Generate recommendation
    let recommendation = '';
    switch (status) {
      case 'excellent':
        recommendation = 'Your emergency fund is in great shape! You have enough to cover 6+ months of expenses.';
        break;
      case 'good':
        recommendation = 'You have a good start on your emergency fund. Aim to build it up to 6 months of expenses.';
        break;
      case 'needs_attention':
        recommendation = 'Your emergency fund needs attention. Try to save at least 3 months of expenses as soon as possible.';
        break;
      case 'critical':
        recommendation = 'Building an emergency fund should be your top priority. Start with a goal of 1 month of expenses.';
        break;
    }

    // Building plan
    const amountNeeded = Math.max(0, recommendedAmount - currentEstimate);
    const monthlyContribution = monthlySavings > 0 ? monthlySavings * 0.5 : monthlyExpenses * 0.1;
    const monthsToTarget = monthlyContribution > 0 ? Math.ceil(amountNeeded / monthlyContribution) : 999;

    return {
      recommendedAmount: Math.round(recommendedAmount),
      currentEstimate: Math.round(currentEstimate),
      monthsOfExpensesCovered: Math.round(monthsOfExpensesCovered * 10) / 10,
      targetMonths,
      status,
      recommendation,
      buildingPlan: {
        monthlySavings: Math.round(monthlyContribution),
        monthsToTarget,
      },
    };
  }

  /**
   * Analyze subscriptions and recurring expenses
   */
  async analyzeSubscriptions(userId: string): Promise<SubscriptionAnalysis> {
    const now = new Date();
    const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 1);

    // Find recurring expenses (similar amounts appearing monthly)
    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        type: 'expense',
        occurredAt: { gte: threeMonthsAgo },
      },
      include: {
        category: { select: { name: true } },
      },
      orderBy: { occurredAt: 'desc' },
    });

    // Group by merchant and find recurring patterns
    const merchantGroups = new Map<string, { amounts: number[]; category: string }>();
    
    for (const tx of transactions) {
      const merchant = tx.merchant || 'Unknown';
      if (!merchantGroups.has(merchant)) {
        merchantGroups.set(merchant, { amounts: [], category: tx.category?.name || 'Other' });
      }
      merchantGroups.get(merchant)!.amounts.push(tx.amount.toNumber());
    }

    // Identify likely subscriptions (consistent amounts, appearing 2+ times)
    const subscriptions: SubscriptionItem[] = [];
    
    for (const [merchant, data] of merchantGroups) {
      if (data.amounts.length >= 2) {
        // Check if amounts are consistent (within 10%)
        const avg = data.amounts.reduce((a, b) => a + b, 0) / data.amounts.length;
        const isConsistent = data.amounts.every(a => Math.abs(a - avg) / avg < 0.1);
        
        if (isConsistent) {
          subscriptions.push({
            name: merchant,
            amount: Math.round(avg),
            category: data.category,
            frequency: 'monthly',
            usageEstimate: this.estimateUsage(merchant),
          });
        }
      }
    }

    // Sort by amount
    subscriptions.sort((a, b) => b.amount - a.amount);

    // Generate recommendations
    const recommendations: SubscriptionRecommendation[] = [];
    let potentialSavings = 0;

    for (const sub of subscriptions) {
      const rec = this.generateSubscriptionRecommendation(sub);
      recommendations.push(rec);
      potentialSavings += rec.potentialSavings;
    }

    const totalMonthly = subscriptions.reduce((sum, s) => sum + s.amount, 0);

    return {
      totalMonthly,
      subscriptions,
      recommendations,
      potentialSavings,
      summary: this.generateSubscriptionSummary(totalMonthly, potentialSavings, subscriptions.length),
    };
  }

  /**
   * Get budget recommendation based on income
   */
  async getBudgetRecommendation(userId: string): Promise<BudgetRecommendation> {
    const financialData = await this.getFinancialData(userId);
    const { monthlyIncome, monthlyExpenses, categoryBreakdown } = financialData;

    // 50/30/20 Rule
    const method = '50/30/20 Rule';
    const breakdown: BudgetCategory[] = [
      {
        category: 'Needs',
        percentage: 50,
        amount: Math.round(monthlyIncome * 0.5),
        description: 'Essential expenses: rent, utilities, groceries, transport, insurance',
      },
      {
        category: 'Wants',
        percentage: 30,
        amount: Math.round(monthlyIncome * 0.3),
        description: 'Discretionary spending: entertainment, dining out, shopping, hobbies',
      },
      {
        category: 'Savings',
        percentage: 20,
        amount: Math.round(monthlyIncome * 0.2),
        description: 'Savings and investments: emergency fund, retirement, goals',
      },
    ];

    // Map current spending to needs/wants/savings
    const currentNeeds = this.calculateNeedsSpending(categoryBreakdown);
    const currentWants = this.calculateWantsSpending(categoryBreakdown);
    const currentSavings = Math.max(0, monthlyIncome - monthlyExpenses);

    const currentVsRecommended: CategoryComparison[] = [
      {
        category: 'Needs',
        current: Math.round(currentNeeds),
        recommended: breakdown[0].amount,
        difference: Math.round(currentNeeds - breakdown[0].amount),
        status: currentNeeds <= breakdown[0].amount ? 'on_track' : 'over',
      },
      {
        category: 'Wants',
        current: Math.round(currentWants),
        recommended: breakdown[1].amount,
        difference: Math.round(currentWants - breakdown[1].amount),
        status: currentWants <= breakdown[1].amount ? 'on_track' : 'over',
      },
      {
        category: 'Savings',
        current: Math.round(currentSavings),
        recommended: breakdown[2].amount,
        difference: Math.round(currentSavings - breakdown[2].amount),
        status: currentSavings >= breakdown[2].amount ? 'on_track' : 'under',
      },
    ];

    // Generate adjustments
    const adjustments = this.generateBudgetAdjustments(currentVsRecommended);

    // Generate summary
    const overBudgetCategories = currentVsRecommended.filter(c => c.status === 'over');
    let summary = '';
    
    if (overBudgetCategories.length === 0) {
      summary = 'Your budget allocation is well-balanced! Keep maintaining this discipline.';
    } else {
      const categories = overBudgetCategories.map(c => c.category).join(' and ');
      summary = `You're overspending on ${categories}. Consider rebalancing to save more.`;
    }

    return {
      method,
      breakdown,
      currentVsRecommended,
      adjustments,
      summary,
    };
  }

  /**
   * Get personalized advice based on specific topic or question
   */
  async getPersonalizedAdvice(
    userId: string,
    request: PersonalizedAdviceRequest
  ): Promise<FinancialAdvice[]> {
    const healthScore = await this.calculateFinancialHealth(userId);
    const advice: FinancialAdvice[] = [];

    switch (request.topic) {
      case 'savings':
        advice.push(...this.getSavingsAdvice(healthScore));
        break;
      case 'spending':
        advice.push(...this.getSpendingAdvice(healthScore));
        break;
      case 'emergency_fund':
        const efAdvice = await this.getEmergencyFundAdvice(userId);
        advice.push(efAdvice);
        break;
      case 'debt':
        advice.push(...this.getDebtAdvice());
        break;
      default:
        advice.push(...await this.generateTopAdvice(userId, healthScore));
    }

    return advice;
  }

  /**
   * Get natural language financial advice
   */
  async explainFinancialAdvice(userId: string): Promise<string> {
    const comprehensive = await this.getComprehensiveAdvice(userId);
    
    let explanation = `## Your Financial Health Report\n\n`;
    
    // Health Score
    const gradeEmoji = comprehensive.healthScore.grade === 'A' ? '🏆' :
                       comprehensive.healthScore.grade === 'B' ? '👍' :
                       comprehensive.healthScore.grade === 'C' ? '📊' :
                       comprehensive.healthScore.grade === 'D' ? '⚠️' : '🚨';
    
    explanation += `### Financial Health Score: ${comprehensive.healthScore.overall}/100 ${gradeEmoji}\n`;
    explanation += `**Grade: ${comprehensive.healthScore.grade}**\n\n`;
    explanation += `${comprehensive.healthScore.summary}\n\n`;

    // Score Breakdown
    explanation += `### Score Breakdown\n`;
    explanation += `- Savings Rate: ${comprehensive.healthScore.categories.savingsRate}/100\n`;
    explanation += `- Emergency Fund: ${comprehensive.healthScore.categories.emergencyFund}/100\n`;
    explanation += `- Spending Control: ${comprehensive.healthScore.categories.spendingControl}/100\n`;
    explanation += `- Debt Management: ${comprehensive.healthScore.categories.debtManagement}/100\n\n`;

    // Top Advice
    explanation += `### Top Recommendations\n\n`;
    for (const advice of comprehensive.topAdvice.slice(0, 3)) {
      const priorityIcon = advice.priority === 'high' ? '🔴' :
                          advice.priority === 'medium' ? '🟡' : '🟢';
      explanation += `${priorityIcon} **${advice.title}**\n`;
      explanation += `${advice.advice}\n`;
      if (advice.actionItems.length > 0) {
        explanation += `Action: ${advice.actionItems[0]}\n`;
      }
      explanation += `\n`;
    }

    // Quick Wins
    if (comprehensive.quickWins.length > 0) {
      explanation += `### Quick Wins 🎯\n`;
      for (const win of comprehensive.quickWins.slice(0, 3)) {
        explanation += `- ${win}\n`;
      }
      explanation += `\n`;
    }

    // Emergency Fund Status
    const efStatus = comprehensive.emergencyFund.status === 'excellent' ? '✅' :
                     comprehensive.emergencyFund.status === 'good' ? '👍' :
                     comprehensive.emergencyFund.status === 'needs_attention' ? '⚠️' : '🚨';
    explanation += `### Emergency Fund ${efStatus}\n`;
    explanation += `${comprehensive.emergencyFund.recommendation}\n\n`;

    // Budget Summary
    explanation += `### Budget Analysis\n`;
    explanation += `${comprehensive.budgetRecommendation.summary}\n`;

    return explanation;
  }

  // =============================================================================
  // PRIVATE HELPER METHODS
  // =============================================================================

  /**
   * Get financial data for analysis
   * OPTIMIZED: Parallelized income and expense queries
   */
  private async getFinancialData(userId: string): Promise<{
    monthlyIncome: number;
    monthlyExpenses: number;
    monthlySavings: number;
    categoryBreakdown: Map<string, number>;
    transactionCount: number;
  }> {
    const now = new Date();
    const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 1);
    const monthsAnalyzed = 3;

    // OPTIMIZATION: Run income and expense queries in parallel
    const [incomeData, expensesByCategory] = await Promise.all([
      // Get income
      prisma.transaction.aggregate({
        where: {
          userId,
          type: 'income',
          occurredAt: { gte: threeMonthsAgo },
        },
        _sum: { amount: true },
        _count: true,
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
        _count: true,
      }),
    ]);

    // Get category names (depends on expensesByCategory results)
    const categoryIds = expensesByCategory.map(e => e.categoryId);
    const categories = await prisma.category.findMany({
      where: { id: { in: categoryIds } },
      select: { id: true, name: true },
    });
    const categoryNameMap = new Map(categories.map(c => [c.id, c.name]));

    // Calculate monthly values
    const totalIncome = incomeData._sum.amount?.toNumber() || 0;
    const monthlyIncome = totalIncome / monthsAnalyzed;

    let totalExpenses = 0;
    const categoryBreakdown = new Map<string, number>();
    
    for (const exp of expensesByCategory) {
      const amount = (exp._sum.amount?.toNumber() || 0) / monthsAnalyzed;
      totalExpenses += amount;
      const categoryName = categoryNameMap.get(exp.categoryId) || 'Other';
      categoryBreakdown.set(categoryName, amount);
    }

    const monthlyExpenses = totalExpenses;
    const monthlySavings = Math.max(0, monthlyIncome - monthlyExpenses);

    // If no income, estimate it
    let estimatedIncome = monthlyIncome;
    if (estimatedIncome === 0 && monthlyExpenses > 0) {
      estimatedIncome = monthlyExpenses / 0.7; // Assume 70% of income is spent
    }

    return {
      monthlyIncome: estimatedIncome,
      monthlyExpenses,
      monthlySavings,
      categoryBreakdown,
      transactionCount: incomeData._count + expensesByCategory.reduce((s, e) => s + e._count, 0),
    };
  }

  private calculateSavingsRateScore(data: { monthlyIncome: number; monthlySavings: number }): number {
    if (data.monthlyIncome <= 0) return 50;
    const savingsRate = (data.monthlySavings / data.monthlyIncome) * 100;
    
    if (savingsRate >= 30) return 100;
    if (savingsRate >= 20) return 85;
    if (savingsRate >= 15) return 70;
    if (savingsRate >= 10) return 55;
    if (savingsRate >= 5) return 40;
    return 20;
  }

  private calculateEmergencyFundScore(data: { monthlyExpenses: number; monthlySavings: number }): number {
    // Estimate emergency fund as 3x monthly savings
    const estimatedFund = data.monthlySavings * 3;
    const monthsCovered = data.monthlyExpenses > 0 ? estimatedFund / data.monthlyExpenses : 0;

    if (monthsCovered >= 6) return 100;
    if (monthsCovered >= 4) return 80;
    if (monthsCovered >= 3) return 65;
    if (monthsCovered >= 2) return 50;
    if (monthsCovered >= 1) return 35;
    return 20;
  }

  private calculateDebtManagementScore(_data: { monthlyExpenses: number }): number {
    // Without debt data, assume average score
    // In production, this would analyze actual debt payments
    return 70;
  }

  private calculateSpendingControlScore(data: { monthlyIncome: number; monthlyExpenses: number }): number {
    if (data.monthlyIncome <= 0) return 50;
    const spendingRatio = data.monthlyExpenses / data.monthlyIncome;

    if (spendingRatio <= 0.6) return 100;
    if (spendingRatio <= 0.7) return 85;
    if (spendingRatio <= 0.8) return 70;
    if (spendingRatio <= 0.9) return 55;
    if (spendingRatio <= 1.0) return 40;
    return 20; // Overspending
  }

  private calculateDiversificationScore(data: { categoryBreakdown: Map<string, number> }): number {
    const categories = data.categoryBreakdown.size;
    
    if (categories >= 6) return 100;
    if (categories >= 4) return 75;
    if (categories >= 2) return 50;
    return 25;
  }

  private generateHealthSummary(overall: number, _grade: string): string {
    if (overall >= 90) {
      return 'Excellent! Your financial health is outstanding. You\'re on track to achieve your financial goals.';
    } else if (overall >= 80) {
      return 'Good job! Your finances are in good shape with room for minor improvements.';
    } else if (overall >= 70) {
      return 'Your financial health is fair. Focus on building savings and controlling spending.';
    } else if (overall >= 60) {
      return 'Your finances need attention. Consider creating a budget and building an emergency fund.';
    } else {
      return 'Your financial health needs immediate attention. Start with basic budgeting and expense tracking.';
    }
  }

  private generateImprovements(scores: {
    savingsRate: number;
    emergencyFund: number;
    debtManagement: number;
    spendingControl: number;
    diversification: number;
  }): string[] {
    const improvements: string[] = [];
    
    if (scores.savingsRate < 70) {
      improvements.push('Increase your savings rate to at least 20% of income');
    }
    if (scores.emergencyFund < 70) {
      improvements.push('Build your emergency fund to cover 6 months of expenses');
    }
    if (scores.spendingControl < 70) {
      improvements.push('Review your spending and identify areas to cut back');
    }
    if (scores.debtManagement < 70) {
      improvements.push('Focus on paying down high-interest debt');
    }
    if (scores.diversification < 70) {
      improvements.push('Track spending across more categories for better insights');
    }

    if (improvements.length === 0) {
      improvements.push('Continue your excellent financial habits!');
      improvements.push('Consider setting more ambitious savings goals');
    }

    return improvements;
  }

  private async generateTopAdvice(
    _userId: string,
    healthScore: FinancialHealthScore
  ): Promise<FinancialAdvice[]> {
    const advice: FinancialAdvice[] = [];

    // Based on lowest scores, generate targeted advice
    const { categories } = healthScore;
    
    if (categories.savingsRate < 70) {
      advice.push({
        priority: 'high',
        category: 'Savings',
        title: 'Boost Your Savings Rate',
        advice: 'Your savings rate is below the recommended 20%. Try automating transfers to savings.',
        actionItems: [
          'Set up automatic transfer to savings account',
          'Review subscriptions for potential cuts',
          'Use the 24-hour rule before discretionary purchases',
        ],
        potentialImpact: 'Could increase savings by 10-15% monthly',
        timeframe: '1-2 months',
      });
    }

    if (categories.emergencyFund < 70) {
      advice.push({
        priority: 'high',
        category: 'Emergency Fund',
        title: 'Build Your Safety Net',
        advice: 'Your emergency fund needs attention. Aim for 6 months of expenses.',
        actionItems: [
          'Open a separate high-yield savings account',
          'Start with ₹1,000/month automatic deposit',
          'Redirect any bonuses or windfalls to this fund',
        ],
        potentialImpact: 'Financial security and peace of mind',
        timeframe: '6-12 months',
      });
    }

    if (categories.spendingControl < 70) {
      advice.push({
        priority: 'medium',
        category: 'Spending',
        title: 'Control Your Spending',
        advice: 'Your expenses are high relative to income. Review your biggest spending categories.',
        actionItems: [
          'Track every expense for one month',
          'Identify your top 3 expense categories',
          'Set spending limits for discretionary categories',
        ],
        potentialImpact: 'Reduce spending by 10-20%',
        timeframe: '1 month',
      });
    }

    // Add general advice if no specific issues
    if (advice.length === 0) {
      advice.push({
        priority: 'low',
        category: 'General',
        title: 'Maintain Your Success',
        advice: 'Your finances are in great shape! Consider optimizing further.',
        actionItems: [
          'Review your investment strategy',
          'Consider increasing retirement contributions',
          'Set new financial goals',
        ],
        potentialImpact: 'Long-term wealth building',
        timeframe: 'Ongoing',
      });
    }

    return advice;
  }

  private estimateUsage(merchant: string): 'high' | 'medium' | 'low' | 'unknown' {
    const highUsage = ['netflix', 'spotify', 'amazon prime', 'internet', 'mobile', 'electricity'];
    const lowUsage = ['gym', 'magazine', 'newspaper'];
    
    const lowerMerchant = merchant.toLowerCase();
    
    if (highUsage.some(h => lowerMerchant.includes(h))) return 'high';
    if (lowUsage.some(l => lowerMerchant.includes(l))) return 'low';
    return 'unknown';
  }

  private generateSubscriptionRecommendation(sub: SubscriptionItem): SubscriptionRecommendation {
    if (sub.usageEstimate === 'low') {
      return {
        subscription: sub.name,
        action: 'cancel',
        reason: 'Low estimated usage - consider if you need this',
        potentialSavings: sub.amount,
      };
    }
    
    if (sub.amount > 1000) {
      return {
        subscription: sub.name,
        action: 'review',
        reason: 'High monthly cost - look for cheaper alternatives',
        potentialSavings: Math.round(sub.amount * 0.3),
      };
    }

    return {
      subscription: sub.name,
      action: 'keep',
      reason: 'Good value subscription',
      potentialSavings: 0,
    };
  }

  private generateSubscriptionSummary(total: number, savings: number, count: number): string {
    if (count === 0) {
      return 'No recurring subscriptions detected in your spending.';
    }
    return `You have ${count} recurring subscriptions totaling ₹${total.toLocaleString()}/month. ` +
           `Potential savings: ₹${savings.toLocaleString()}/month by reviewing recommendations.`;
  }

  private calculateNeedsSpending(categoryBreakdown: Map<string, number>): number {
    const needsCategories = ['bills', 'utilities', 'groceries', 'transport', 'healthcare', 'rent', 'insurance'];
    let total = 0;
    
    for (const [category, amount] of categoryBreakdown) {
      if (needsCategories.some(n => category.toLowerCase().includes(n))) {
        total += amount;
      }
    }
    
    return total;
  }

  private calculateWantsSpending(categoryBreakdown: Map<string, number>): number {
    const wantsCategories = ['entertainment', 'dining', 'shopping', 'food & dining', 'hobbies', 'subscriptions'];
    let total = 0;
    
    for (const [category, amount] of categoryBreakdown) {
      if (wantsCategories.some(w => category.toLowerCase().includes(w))) {
        total += amount;
      }
    }
    
    return total;
  }

  private generateBudgetAdjustments(comparisons: CategoryComparison[]): BudgetAdjustment[] {
    return comparisons
      .filter(c => c.status !== 'on_track')
      .map(c => ({
        category: c.category,
        currentAmount: c.current,
        recommendedAmount: c.recommended,
        action: c.status === 'over' 
          ? `Reduce by ₹${Math.abs(c.difference).toLocaleString()}`
          : `Increase by ₹${Math.abs(c.difference).toLocaleString()}`,
      }));
  }

  private getSavingsAdvice(healthScore: FinancialHealthScore): FinancialAdvice[] {
    const advice: FinancialAdvice[] = [];
    
    if (healthScore.categories.savingsRate < 50) {
      advice.push({
        priority: 'high',
        category: 'Savings',
        title: 'Start Your Savings Journey',
        advice: 'Begin with saving just 5% of your income and gradually increase.',
        actionItems: ['Set up automatic transfers', 'Start with any amount', 'Increase by 1% each month'],
        potentialImpact: 'Build wealth over time',
        timeframe: '3-6 months',
      });
    } else {
      advice.push({
        priority: 'medium',
        category: 'Savings',
        title: 'Optimize Your Savings',
        advice: 'You\'re saving! Now focus on where to put those savings for maximum growth.',
        actionItems: ['Review savings account interest rates', 'Consider investment options', 'Set specific goals'],
        potentialImpact: 'Maximize returns on savings',
        timeframe: 'Ongoing',
      });
    }
    
    return advice;
  }

  private getSpendingAdvice(healthScore: FinancialHealthScore): FinancialAdvice[] {
    const advice: FinancialAdvice[] = [];
    
    if (healthScore.categories.spendingControl < 60) {
      advice.push({
        priority: 'high',
        category: 'Spending',
        title: 'Get Your Spending Under Control',
        advice: 'Your spending is exceeding healthy levels. Time for a spending audit.',
        actionItems: [
          'List all expenses for the past month',
          'Identify non-essential spending',
          'Set weekly spending limits',
        ],
        potentialImpact: 'Reduce expenses by 20-30%',
        timeframe: '1 month',
      });
    }
    
    return advice;
  }

  private async getEmergencyFundAdvice(userId: string): Promise<FinancialAdvice> {
    const efRec = await this.getEmergencyFundRecommendation(userId);
    
    return {
      priority: efRec.status === 'critical' ? 'high' : 'medium',
      category: 'Emergency Fund',
      title: 'Emergency Fund Strategy',
      advice: efRec.recommendation,
      actionItems: [
        `Save ₹${efRec.buildingPlan.monthlySavings.toLocaleString()}/month`,
        'Keep emergency fund in a separate account',
        'Only use for true emergencies',
      ],
      potentialImpact: 'Financial security and peace of mind',
      timeframe: `${efRec.buildingPlan.monthsToTarget} months to target`,
    };
  }

  private getDebtAdvice(): FinancialAdvice[] {
    return [{
      priority: 'medium',
      category: 'Debt',
      title: 'Debt Management Strategy',
      advice: 'Focus on paying off high-interest debt first while maintaining minimum payments on others.',
      actionItems: [
        'List all debts with interest rates',
        'Pay extra on highest interest debt',
        'Consider balance transfer options',
      ],
      potentialImpact: 'Reduce interest payments',
      timeframe: 'Varies by debt amount',
    }];
  }

  private generateQuickWins(
    healthScore: FinancialHealthScore,
    emergencyFund: EmergencyFundRecommendation
  ): string[] {
    const wins: string[] = [];

    if (healthScore.categories.savingsRate < 70) {
      wins.push('Set up a ₹500 automatic weekly transfer to savings');
    }
    if (emergencyFund.status !== 'excellent') {
      wins.push('Open a dedicated emergency fund account today');
    }
    wins.push('Review and cancel one unused subscription');
    wins.push('Pack lunch twice this week instead of eating out');
    wins.push('Use the 24-hour rule before any purchase over ₹1,000');

    return wins.slice(0, 5);
  }

  private generateLongTermGoals(healthScore: FinancialHealthScore): string[] {
    const goals: string[] = [];

    goals.push('Build emergency fund to 6 months of expenses');
    goals.push('Achieve 20% savings rate');
    goals.push('Become debt-free (except mortgage)');
    
    if (healthScore.overall >= 80) {
      goals.push('Start investing for retirement');
      goals.push('Build wealth through diversified investments');
    }

    return goals;
  }
}

// =============================================================================
// SINGLETON EXPORT
// =============================================================================

export const advisorAgent = new AdvisorAgent();
