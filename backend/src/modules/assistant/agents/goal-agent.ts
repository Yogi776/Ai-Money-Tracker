/**
 * Financial Goal Agent
 * Handles savings goals, affordability analysis, and progress tracking
 */

import { prisma } from '../../../config/database.js';

// =============================================================================
// INTERFACES
// =============================================================================

export interface FinancialGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  deadline?: Date;
  category?: string;
  status: 'active' | 'completed' | 'paused';
  progress: number; // 0-100
  createdAt: Date;
}

export interface GoalProgress {
  goal: FinancialGoal;
  monthlyRequired: number;
  weeklyRequired: number;
  daysRemaining?: number;
  isOnTrack: boolean;
  projectedCompletionDate?: Date;
  recommendation: string;
}

export interface AffordabilityAnalysis {
  canAfford: boolean;
  availableFunds: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  monthlySavings: number;
  requestedAmount: number;
  impactOnGoals: string;
  recommendation: string;
  alternativeOptions: string[];
}

export interface SavingsProjection {
  targetAmount: number;
  currentSavingsRate: number;
  monthsToReach: number;
  projectedDate: Date;
  requiredMonthlySavings: number;
  isAchievable: boolean;
  suggestions: string[];
}

export interface GoalAnalysis {
  goals: GoalProgress[];
  totalTargetAmount: number;
  totalCurrentAmount: number;
  overallProgress: number;
  monthlyRequiredTotal: number;
  insights: string[];
  recommendations: string[];
}

// =============================================================================
// GOAL AGENT CLASS
// =============================================================================

export class GoalAgent {
  /**
   * Calculate how long it will take to save a target amount
   */
  async calculateTimeToGoal(
    userId: string,
    targetAmount: number,
    monthlySavings?: number
  ): Promise<SavingsProjection> {
    // Get user's savings rate from historical data
    const savingsData = await this.getUserSavingsRate(userId);
    const actualMonthlySavings = monthlySavings || savingsData.averageMonthlySavings;

    if (actualMonthlySavings <= 0) {
      return {
        targetAmount,
        currentSavingsRate: 0,
        monthsToReach: Infinity,
        projectedDate: new Date('2099-12-31'),
        requiredMonthlySavings: targetAmount / 12, // Suggest 1-year target
        isAchievable: false,
        suggestions: [
          'You need to increase your savings to reach this goal',
          `Try saving ₹${Math.ceil(targetAmount / 12).toLocaleString()} per month to reach this in 1 year`,
          'Review your expenses to find savings opportunities',
          'Consider setting a longer timeline for this goal',
        ],
      };
    }

    const monthsToReach = Math.ceil(targetAmount / actualMonthlySavings);
    const projectedDate = new Date();
    projectedDate.setMonth(projectedDate.getMonth() + monthsToReach);

    const isAchievable = monthsToReach <= 60; // 5 years is considered achievable

    const suggestions: string[] = [];
    if (monthsToReach > 24) {
      suggestions.push(`This goal will take ${monthsToReach} months (~${Math.round(monthsToReach / 12)} years)`);
      suggestions.push(`Increase monthly savings to ₹${Math.ceil(targetAmount / 12).toLocaleString()} to reach in 1 year`);
    }
    if (monthsToReach <= 12) {
      suggestions.push('Great! This goal is achievable within a year');
    }
    if (actualMonthlySavings < savingsData.averageMonthlyIncome * 0.2) {
      suggestions.push('Consider saving at least 20% of your income for faster progress');
    }

    return {
      targetAmount,
      currentSavingsRate: actualMonthlySavings,
      monthsToReach,
      projectedDate,
      requiredMonthlySavings: targetAmount / monthsToReach,
      isAchievable,
      suggestions,
    };
  }

  /**
   * Check if user can afford a purchase
   */
  async checkAffordability(
    userId: string,
    amount: number,
    timeframe: 'now' | 'next_month' | 'next_quarter' = 'next_month'
  ): Promise<AffordabilityAnalysis> {
    const savingsData = await this.getUserSavingsRate(userId);
    const { averageMonthlyIncome, averageMonthlyExpenses, averageMonthlySavings } = savingsData;

    let availableFunds = averageMonthlySavings;

    switch (timeframe) {
      case 'now':
      case 'next_month':
        // Single month's savings
        break;
      case 'next_quarter':
        availableFunds = averageMonthlySavings * 3;
        break;
    }

    const canAfford = availableFunds >= amount;
    const deficit = amount - availableFunds;

    // Analyze impact on goals
    let impactOnGoals = 'No significant impact on your financial goals';
    if (amount > averageMonthlySavings * 2) {
      impactOnGoals = 'This purchase may delay your savings goals by 1-2 months';
    }
    if (amount > averageMonthlySavings * 6) {
      impactOnGoals = 'This is a significant expense that could impact your financial goals considerably';
    }

    // Generate recommendation
    let recommendation = '';
    if (canAfford) {
      if (amount < averageMonthlySavings * 0.5) {
        recommendation = 'This purchase fits comfortably within your budget. Go ahead!';
      } else if (amount < averageMonthlySavings) {
        recommendation = 'You can afford this, but it will use most of your savings this month.';
      } else {
        recommendation = 'You can afford this by using savings from multiple months. Consider if it\'s essential.';
      }
    } else {
      recommendation = `You would need ₹${Math.ceil(deficit).toLocaleString()} more to afford this comfortably.`;
    }

    // Alternative options
    const alternativeOptions: string[] = [];
    if (!canAfford) {
      alternativeOptions.push(`Save for ${Math.ceil(amount / averageMonthlySavings)} more months`);
      alternativeOptions.push(`Reduce the purchase to ₹${Math.floor(availableFunds).toLocaleString()}`);
      alternativeOptions.push('Look for ways to cut expenses temporarily');
    } else {
      alternativeOptions.push('Proceed with the purchase');
      if (amount > averageMonthlySavings * 0.5) {
        alternativeOptions.push('Consider spreading the cost over time');
        alternativeOptions.push('Look for discounts or alternatives');
      }
    }

    return {
      canAfford,
      availableFunds: Math.round(availableFunds),
      monthlyIncome: Math.round(averageMonthlyIncome),
      monthlyExpenses: Math.round(averageMonthlyExpenses),
      monthlySavings: Math.round(averageMonthlySavings),
      requestedAmount: amount,
      impactOnGoals,
      recommendation,
      alternativeOptions,
    };
  }

  /**
   * Analyze all financial goals and their progress
   */
  async analyzeGoals(userId: string): Promise<GoalAnalysis> {
    // For now, we'll simulate goals based on user's spending patterns
    // In production, this would fetch from the FinancialGoal table
    const savingsData = await this.getUserSavingsRate(userId);
    
    // Create default goals based on financial best practices
    const defaultGoals = this.createDefaultGoals(savingsData);
    
    const goalProgresses: GoalProgress[] = [];
    let totalTargetAmount = 0;
    let totalCurrentAmount = 0;

    for (const goal of defaultGoals) {
      const progress = await this.calculateGoalProgress(userId, goal, savingsData);
      goalProgresses.push(progress);
      totalTargetAmount += goal.targetAmount;
      totalCurrentAmount += goal.currentAmount;
    }

    const overallProgress = totalTargetAmount > 0 
      ? Math.round((totalCurrentAmount / totalTargetAmount) * 100)
      : 0;

    const monthlyRequiredTotal = goalProgresses.reduce(
      (sum, gp) => sum + gp.monthlyRequired, 0
    );

    // Generate insights
    const insights = this.generateGoalInsights(goalProgresses, savingsData);
    
    // Generate recommendations
    const recommendations = this.generateGoalRecommendations(
      goalProgresses, 
      savingsData,
      monthlyRequiredTotal
    );

    return {
      goals: goalProgresses,
      totalTargetAmount,
      totalCurrentAmount,
      overallProgress,
      monthlyRequiredTotal,
      insights,
      recommendations,
    };
  }

  /**
   * Get goal progress for a specific goal
   */
  async getGoalProgress(userId: string, goalId: string): Promise<GoalProgress | null> {
    // In production, fetch from database
    const analysis = await this.analyzeGoals(userId);
    return analysis.goals.find(g => g.goal.id === goalId) || null;
  }

  /**
   * Create a new financial goal
   */
  async createGoal(
    _userId: string,
    name: string,
    targetAmount: number,
    deadline?: Date,
    category?: string
  ): Promise<FinancialGoal> {
    // This would normally save to database
    // For now, return a simulated goal
    const goal: FinancialGoal = {
      id: `goal-${Date.now()}`,
      name,
      targetAmount,
      currentAmount: 0,
      deadline,
      category,
      status: 'active',
      progress: 0,
      createdAt: new Date(),
    };

    return goal;
  }

  /**
   * Get user's savings rate from historical data
   * OPTIMIZED: Parallelized income and expense aggregation queries
   */
  private async getUserSavingsRate(userId: string): Promise<{
    averageMonthlyIncome: number;
    averageMonthlyExpenses: number;
    averageMonthlySavings: number;
    monthsAnalyzed: number;
  }> {
    const now = new Date();
    const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 1);

    // OPTIMIZATION: Run both aggregations in parallel
    const [incomeData, expenseData] = await Promise.all([
      // Get income transactions
      prisma.transaction.aggregate({
        where: {
          userId,
          type: 'income',
          occurredAt: { gte: threeMonthsAgo },
        },
        _sum: { amount: true },
        _count: true,
      }),
      // Get expense transactions
      prisma.transaction.aggregate({
        where: {
          userId,
          type: 'expense',
          occurredAt: { gte: threeMonthsAgo },
        },
        _sum: { amount: true },
        _count: true,
      }),
    ]);

    const monthsAnalyzed = 3;
    const totalIncome = incomeData._sum.amount?.toNumber() || 0;
    const totalExpenses = expenseData._sum.amount?.toNumber() || 0;

    const averageMonthlyIncome = totalIncome / monthsAnalyzed;
    const averageMonthlyExpenses = totalExpenses / monthsAnalyzed;
    const averageMonthlySavings = Math.max(0, averageMonthlyIncome - averageMonthlyExpenses);

    // If no income data, estimate based on expenses
    if (averageMonthlyIncome === 0 && averageMonthlyExpenses > 0) {
      // Assume expenses are about 70% of income
      const estimatedIncome = averageMonthlyExpenses / 0.7;
      return {
        averageMonthlyIncome: estimatedIncome,
        averageMonthlyExpenses,
        averageMonthlySavings: estimatedIncome * 0.3,
        monthsAnalyzed,
      };
    }

    return {
      averageMonthlyIncome,
      averageMonthlyExpenses,
      averageMonthlySavings,
      monthsAnalyzed,
    };
  }

  /**
   * Create default financial goals based on best practices
   */
  private createDefaultGoals(savingsData: {
    averageMonthlyIncome: number;
    averageMonthlyExpenses: number;
    averageMonthlySavings: number;
  }): FinancialGoal[] {
    const { averageMonthlyExpenses, averageMonthlySavings } = savingsData;

    return [
      {
        id: 'emergency-fund',
        name: 'Emergency Fund',
        targetAmount: averageMonthlyExpenses * 6, // 6 months of expenses
        currentAmount: averageMonthlySavings * 3, // Assume 3 months saved
        status: 'active',
        progress: 50,
        createdAt: new Date(),
      },
      {
        id: 'monthly-savings',
        name: 'Monthly Savings Target',
        targetAmount: averageMonthlyExpenses * 0.2, // 20% savings rate
        currentAmount: averageMonthlySavings,
        status: 'active',
        progress: Math.min(100, (averageMonthlySavings / (averageMonthlyExpenses * 0.2)) * 100),
        createdAt: new Date(),
      },
    ];
  }

  /**
   * Calculate progress for a specific goal
   */
  private async calculateGoalProgress(
    _userId: string,
    goal: FinancialGoal,
    savingsData: {
      averageMonthlyIncome: number;
      averageMonthlyExpenses: number;
      averageMonthlySavings: number;
    }
  ): Promise<GoalProgress> {
    const { averageMonthlySavings } = savingsData;
    const remaining = goal.targetAmount - goal.currentAmount;
    
    const monthlyRequired = remaining > 0 && averageMonthlySavings > 0
      ? remaining / Math.max(1, Math.ceil(remaining / averageMonthlySavings))
      : 0;
    
    const weeklyRequired = monthlyRequired / 4;
    
    let daysRemaining: number | undefined;
    if (goal.deadline) {
      daysRemaining = Math.max(0, Math.ceil(
        (goal.deadline.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      ));
    }

    const monthsToComplete = averageMonthlySavings > 0 
      ? Math.ceil(remaining / averageMonthlySavings)
      : Infinity;
    
    const projectedCompletionDate = new Date();
    projectedCompletionDate.setMonth(projectedCompletionDate.getMonth() + monthsToComplete);

    const isOnTrack = goal.deadline 
      ? projectedCompletionDate <= goal.deadline
      : averageMonthlySavings >= monthlyRequired;

    let recommendation = '';
    if (goal.progress >= 100) {
      recommendation = 'Congratulations! You\'ve reached this goal!';
    } else if (isOnTrack) {
      recommendation = `You're on track! Keep saving ₹${Math.ceil(monthlyRequired).toLocaleString()} monthly.`;
    } else {
      recommendation = `Increase savings to ₹${Math.ceil(monthlyRequired).toLocaleString()} monthly to stay on track.`;
    }

    return {
      goal: {
        ...goal,
        progress: Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100)),
      },
      monthlyRequired: Math.round(monthlyRequired),
      weeklyRequired: Math.round(weeklyRequired),
      daysRemaining,
      isOnTrack,
      projectedCompletionDate,
      recommendation,
    };
  }

  /**
   * Generate insights about goals
   */
  private generateGoalInsights(
    goalProgresses: GoalProgress[],
    savingsData: { averageMonthlySavings: number }
  ): string[] {
    const insights: string[] = [];
    const { averageMonthlySavings } = savingsData;

    const onTrackCount = goalProgresses.filter(gp => gp.isOnTrack).length;
    const totalGoals = goalProgresses.length;

    if (onTrackCount === totalGoals) {
      insights.push('All your financial goals are on track! Keep up the great work.');
    } else if (onTrackCount > 0) {
      insights.push(`${onTrackCount} of ${totalGoals} goals are on track.`);
    } else {
      insights.push('Your goals need attention. Consider adjusting your savings strategy.');
    }

    const highestProgress = goalProgresses.reduce((max, gp) => 
      gp.goal.progress > max.goal.progress ? gp : max
    );
    if (highestProgress.goal.progress > 0) {
      insights.push(`${highestProgress.goal.name} is your closest goal at ${highestProgress.goal.progress}% complete.`);
    }

    if (averageMonthlySavings > 0) {
      insights.push(`Your current savings rate is ₹${Math.round(averageMonthlySavings).toLocaleString()} per month.`);
    }

    return insights;
  }

  /**
   * Generate recommendations for goals
   */
  private generateGoalRecommendations(
    goalProgresses: GoalProgress[],
    savingsData: { averageMonthlySavings: number; averageMonthlyExpenses: number },
    monthlyRequiredTotal: number
  ): string[] {
    const recommendations: string[] = [];
    const { averageMonthlySavings, averageMonthlyExpenses } = savingsData;

    if (monthlyRequiredTotal > averageMonthlySavings) {
      const deficit = monthlyRequiredTotal - averageMonthlySavings;
      recommendations.push(
        `Increase monthly savings by ₹${Math.ceil(deficit).toLocaleString()} to meet all goals.`
      );
    }

    const savingsRate = (averageMonthlySavings / averageMonthlyExpenses) * 100;
    if (savingsRate < 20) {
      recommendations.push('Aim for a 20% savings rate for better financial health.');
    }

    const needsAttention = goalProgresses.filter(gp => !gp.isOnTrack);
    if (needsAttention.length > 0) {
      recommendations.push(
        `Focus on ${needsAttention[0].goal.name} - it needs the most attention.`
      );
    }

    if (recommendations.length === 0) {
      recommendations.push('Your savings strategy is working well. Consider setting new goals!');
    }

    return recommendations;
  }

  /**
   * Get natural language explanation of goal status
   */
  async explainGoalStatus(userId: string): Promise<string> {
    const analysis = await this.analyzeGoals(userId);
    
    let explanation = `## Your Financial Goals\n\n`;
    explanation += `You have ${analysis.goals.length} active goals with an overall progress of ${analysis.overallProgress}%.\n\n`;

    explanation += `### Goal Details\n\n`;
    for (const gp of analysis.goals) {
      const statusIcon = gp.isOnTrack ? '✅' : '⚠️';
      explanation += `${statusIcon} **${gp.goal.name}**\n`;
      explanation += `- Progress: ${gp.goal.progress}% (₹${gp.goal.currentAmount.toLocaleString()} / ₹${gp.goal.targetAmount.toLocaleString()})\n`;
      explanation += `- ${gp.recommendation}\n\n`;
    }

    explanation += `### Insights\n`;
    for (const insight of analysis.insights) {
      explanation += `- ${insight}\n`;
    }

    explanation += `\n### Recommendations\n`;
    for (const rec of analysis.recommendations) {
      explanation += `- ${rec}\n`;
    }

    return explanation;
  }
}

// =============================================================================
// SINGLETON EXPORT
// =============================================================================

export const goalAgent = new GoalAgent();
