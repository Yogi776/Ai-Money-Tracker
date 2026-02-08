/**
 * What-If Scenario Agent
 * Simulates budget changes, projects impact of spending changes, and forecasts with modifications
 */

import { prisma } from '../../../config/database.js';

// =============================================================================
// INTERFACES
// =============================================================================

export interface ScenarioInput {
  type: 'reduce_category' | 'reduce_percentage' | 'set_budget' | 'cancel_subscription' | 'add_savings';
  category?: string;
  amount?: number;
  percentage?: number;
  description?: string;
}

export interface ScenarioResult {
  scenario: ScenarioInput;
  currentSpending: number;
  projectedSpending: number;
  monthlySavings: number;
  yearlySavings: number;
  impactDescription: string;
  feasibility: 'easy' | 'moderate' | 'challenging';
  tips: string[];
  comparison: {
    before: CategorySpending[];
    after: CategorySpending[];
  };
}

export interface CategorySpending {
  category: string;
  amount: number;
  percentage: number;
}

export interface SavingsGoalScenario {
  targetAmount: number;
  currentMonthlySavings: number;
  requiredMonthlySavings: number;
  monthsToGoal: number;
  targetDate: Date;
  adjustmentsNeeded: SpendingAdjustment[];
  feasibility: 'achievable' | 'challenging' | 'difficult';
  summary: string;
}

export interface SpendingAdjustment {
  category: string;
  currentAmount: number;
  suggestedAmount: number;
  reduction: number;
  reductionPercentage: number;
}

export interface MultiScenarioComparison {
  scenarios: ScenarioResult[];
  bestScenario: ScenarioResult;
  combinedSavings: number;
  recommendation: string;
}

// =============================================================================
// SCENARIO AGENT CLASS
// =============================================================================

export class ScenarioAgent {
  /**
   * Simulate a spending change scenario
   */
  async simulateScenario(userId: string, input: ScenarioInput): Promise<ScenarioResult> {
    const spendingData = await this.getUserSpendingData(userId);
    
    let projectedSpending = spendingData.totalMonthly;
    let monthlySavings = 0;
    let impactDescription = '';
    let feasibility: 'easy' | 'moderate' | 'challenging' = 'moderate';
    const tips: string[] = [];

    switch (input.type) {
      case 'reduce_category':
        const result = this.simulateCategoryReduction(
          spendingData,
          input.category!,
          input.amount!
        );
        projectedSpending = result.projectedSpending;
        monthlySavings = result.savings;
        impactDescription = result.description;
        feasibility = result.feasibility;
        tips.push(...result.tips);
        break;

      case 'reduce_percentage':
        const percentResult = this.simulatePercentageReduction(
          spendingData,
          input.category,
          input.percentage!
        );
        projectedSpending = percentResult.projectedSpending;
        monthlySavings = percentResult.savings;
        impactDescription = percentResult.description;
        feasibility = percentResult.feasibility;
        tips.push(...percentResult.tips);
        break;

      case 'set_budget':
        const budgetResult = this.simulateBudgetLimit(
          spendingData,
          input.category!,
          input.amount!
        );
        projectedSpending = budgetResult.projectedSpending;
        monthlySavings = budgetResult.savings;
        impactDescription = budgetResult.description;
        feasibility = budgetResult.feasibility;
        tips.push(...budgetResult.tips);
        break;

      case 'cancel_subscription':
        monthlySavings = input.amount || 0;
        projectedSpending = spendingData.totalMonthly - monthlySavings;
        impactDescription = `Canceling this subscription saves ₹${monthlySavings.toLocaleString()} per month`;
        feasibility = 'easy';
        tips.push('Review if you can find a cheaper alternative');
        tips.push('Consider if you really use this service');
        break;

      case 'add_savings':
        monthlySavings = input.amount || 0;
        projectedSpending = spendingData.totalMonthly; // Spending stays same
        impactDescription = `Adding ₹${monthlySavings.toLocaleString()} to monthly savings`;
        feasibility = monthlySavings <= spendingData.totalMonthly * 0.1 ? 'easy' : 
                      monthlySavings <= spendingData.totalMonthly * 0.2 ? 'moderate' : 'challenging';
        tips.push('Set up automatic transfers to savings');
        tips.push('Track progress weekly');
        break;
    }

    // Calculate before/after comparison
    const after = this.calculateAfterScenario(spendingData.byCategory, input);

    return {
      scenario: input,
      currentSpending: Math.round(spendingData.totalMonthly),
      projectedSpending: Math.round(projectedSpending),
      monthlySavings: Math.round(monthlySavings),
      yearlySavings: Math.round(monthlySavings * 12),
      impactDescription,
      feasibility,
      tips,
      comparison: {
        before: spendingData.byCategory,
        after,
      },
    };
  }

  /**
   * Calculate how long to reach a savings goal with current vs modified spending
   */
  async simulateSavingsGoal(
    userId: string,
    targetAmount: number,
    targetMonths?: number
  ): Promise<SavingsGoalScenario> {
    const spendingData = await this.getUserSpendingData(userId);
    const currentMonthlySavings = spendingData.estimatedIncome - spendingData.totalMonthly;

    // Calculate months to reach goal with current savings
    const monthsWithCurrentSavings = currentMonthlySavings > 0
      ? Math.ceil(targetAmount / currentMonthlySavings)
      : Infinity;

    // If target months specified, calculate required savings
    const requiredMonthlySavings = targetMonths
      ? Math.ceil(targetAmount / targetMonths)
      : currentMonthlySavings;

    const monthsToGoal = targetMonths || monthsWithCurrentSavings;
    
    const targetDate = new Date();
    targetDate.setMonth(targetDate.getMonth() + monthsToGoal);

    // Calculate adjustments needed
    const adjustmentsNeeded = this.calculateRequiredAdjustments(
      spendingData,
      requiredMonthlySavings - currentMonthlySavings
    );

    // Determine feasibility
    let feasibility: 'achievable' | 'challenging' | 'difficult' = 'achievable';
    const savingsGap = requiredMonthlySavings - currentMonthlySavings;
    
    if (savingsGap > spendingData.totalMonthly * 0.3) {
      feasibility = 'difficult';
    } else if (savingsGap > spendingData.totalMonthly * 0.15) {
      feasibility = 'challenging';
    }

    const summary = this.generateSavingsGoalSummary(
      targetAmount,
      currentMonthlySavings,
      requiredMonthlySavings,
      monthsToGoal,
      feasibility
    );

    return {
      targetAmount,
      currentMonthlySavings: Math.max(0, Math.round(currentMonthlySavings)),
      requiredMonthlySavings: Math.round(requiredMonthlySavings),
      monthsToGoal,
      targetDate,
      adjustmentsNeeded,
      feasibility,
      summary,
    };
  }

  /**
   * Compare multiple scenarios
   */
  async compareScenarios(
    userId: string,
    scenarios: ScenarioInput[]
  ): Promise<MultiScenarioComparison> {
    const results: ScenarioResult[] = [];

    for (const scenario of scenarios) {
      const result = await this.simulateScenario(userId, scenario);
      results.push(result);
    }

    // Find best scenario (highest savings)
    const bestScenario = results.reduce((best, current) =>
      current.monthlySavings > best.monthlySavings ? current : best
    );

    // Calculate combined potential savings
    const combinedSavings = results.reduce((sum, r) => sum + r.monthlySavings, 0);

    // Generate recommendation
    let recommendation = '';
    if (results.length === 1) {
      recommendation = `This scenario would save you ₹${bestScenario.monthlySavings.toLocaleString()} monthly.`;
    } else {
      recommendation = `The best option is "${bestScenario.scenario.description || bestScenario.scenario.type}" ` +
        `saving ₹${bestScenario.monthlySavings.toLocaleString()} monthly. ` +
        `Combining all scenarios could save up to ₹${combinedSavings.toLocaleString()} monthly.`;
    }

    return {
      scenarios: results,
      bestScenario,
      combinedSavings,
      recommendation,
    };
  }

  /**
   * Get what-if analysis as natural language
   */
  async explainScenario(userId: string, input: ScenarioInput): Promise<string> {
    const result = await this.simulateScenario(userId, input);

    let explanation = `## What-If Analysis\n\n`;
    explanation += `### Scenario: ${input.description || input.type}\n\n`;
    explanation += `${result.impactDescription}\n\n`;

    explanation += `### Financial Impact\n`;
    explanation += `- **Current Monthly Spending**: ₹${result.currentSpending.toLocaleString()}\n`;
    explanation += `- **Projected Monthly Spending**: ₹${result.projectedSpending.toLocaleString()}\n`;
    explanation += `- **Monthly Savings**: ₹${result.monthlySavings.toLocaleString()}\n`;
    explanation += `- **Yearly Savings**: ₹${result.yearlySavings.toLocaleString()}\n\n`;

    const feasibilityIcon = result.feasibility === 'easy' ? '🟢' :
                           result.feasibility === 'moderate' ? '🟡' : '🔴';
    explanation += `### Feasibility: ${feasibilityIcon} ${result.feasibility.charAt(0).toUpperCase() + result.feasibility.slice(1)}\n\n`;

    if (result.tips.length > 0) {
      explanation += `### Tips to Succeed\n`;
      for (const tip of result.tips) {
        explanation += `- ${tip}\n`;
      }
    }

    return explanation;
  }

  // =============================================================================
  // PRIVATE HELPER METHODS
  // =============================================================================

  /**
   * Get user spending data for scenario analysis
   * OPTIMIZED: Parallelized income and expense queries
   */
  private async getUserSpendingData(userId: string): Promise<{
    totalMonthly: number;
    estimatedIncome: number;
    byCategory: CategorySpending[];
  }> {
    const now = new Date();
    const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 1);
    const monthsAnalyzed = 3;

    // OPTIMIZATION: Run expense and income queries in parallel
    const [expenses, income] = await Promise.all([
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
      // Get income
      prisma.transaction.aggregate({
        where: {
          userId,
          type: 'income',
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

    // Calculate monthly averages
    let totalMonthly = 0;
    const byCategory: CategorySpending[] = [];

    for (const exp of expenses) {
      const monthlyAmount = (exp._sum.amount?.toNumber() || 0) / monthsAnalyzed;
      totalMonthly += monthlyAmount;
      byCategory.push({
        category: categoryMap.get(exp.categoryId) || 'Unknown',
        amount: Math.round(monthlyAmount),
        percentage: 0, // Will be calculated after
      });
    }

    // Calculate percentages
    for (const cat of byCategory) {
      cat.percentage = totalMonthly > 0 ? Math.round((cat.amount / totalMonthly) * 100) : 0;
    }

    // Sort by amount
    byCategory.sort((a, b) => b.amount - a.amount);

    let estimatedIncome = (income._sum.amount?.toNumber() || 0) / monthsAnalyzed;
    
    // If no income data, estimate based on expenses (assume 70% of income is spent)
    if (estimatedIncome === 0 && totalMonthly > 0) {
      estimatedIncome = totalMonthly / 0.7;
    }

    return {
      totalMonthly,
      estimatedIncome,
      byCategory,
    };
  }

  private simulateCategoryReduction(
    spendingData: { totalMonthly: number; byCategory: CategorySpending[] },
    category: string,
    reductionAmount: number
  ): {
    projectedSpending: number;
    savings: number;
    description: string;
    feasibility: 'easy' | 'moderate' | 'challenging';
    tips: string[];
  } {
    const categoryData = spendingData.byCategory.find(
      c => c.category.toLowerCase().includes(category.toLowerCase())
    );

    if (!categoryData) {
      return {
        projectedSpending: spendingData.totalMonthly,
        savings: 0,
        description: `Category "${category}" not found in your spending`,
        feasibility: 'challenging',
        tips: ['Check the category name and try again'],
      };
    }

    const actualReduction = Math.min(reductionAmount, categoryData.amount);
    const reductionPercentage = (actualReduction / categoryData.amount) * 100;

    let feasibility: 'easy' | 'moderate' | 'challenging' = 'moderate';
    const tips: string[] = [];

    if (reductionPercentage <= 10) {
      feasibility = 'easy';
      tips.push('Small reductions are usually sustainable');
      tips.push('Track daily spending in this category');
    } else if (reductionPercentage <= 25) {
      feasibility = 'moderate';
      tips.push('Look for alternatives or substitutes');
      tips.push('Set a weekly budget for this category');
    } else {
      feasibility = 'challenging';
      tips.push('This is a significant reduction - start gradually');
      tips.push('Identify specific items to cut');
      tips.push('Consider if this category has any essentials');
    }

    return {
      projectedSpending: spendingData.totalMonthly - actualReduction,
      savings: actualReduction,
      description: `Reducing ${categoryData.category} by ₹${actualReduction.toLocaleString()} (${reductionPercentage.toFixed(0)}% reduction)`,
      feasibility,
      tips,
    };
  }

  private simulatePercentageReduction(
    spendingData: { totalMonthly: number; byCategory: CategorySpending[] },
    category: string | undefined,
    percentage: number
  ): {
    projectedSpending: number;
    savings: number;
    description: string;
    feasibility: 'easy' | 'moderate' | 'challenging';
    tips: string[];
  } {
    let targetAmount: number;
    let description: string;

    if (category) {
      const categoryData = spendingData.byCategory.find(
        c => c.category.toLowerCase().includes(category.toLowerCase())
      );
      if (!categoryData) {
        return {
          projectedSpending: spendingData.totalMonthly,
          savings: 0,
          description: `Category "${category}" not found`,
          feasibility: 'challenging',
          tips: ['Check the category name'],
        };
      }
      targetAmount = categoryData.amount;
      description = `Reducing ${categoryData.category} by ${percentage}%`;
    } else {
      targetAmount = spendingData.totalMonthly;
      description = `Reducing overall spending by ${percentage}%`;
    }

    const savings = (targetAmount * percentage) / 100;
    
    let feasibility: 'easy' | 'moderate' | 'challenging';
    const tips: string[] = [];

    if (percentage <= 10) {
      feasibility = 'easy';
      tips.push('A 10% reduction is very achievable');
    } else if (percentage <= 20) {
      feasibility = 'moderate';
      tips.push('Focus on the biggest expense areas first');
    } else {
      feasibility = 'challenging';
      tips.push('Start with smaller reductions and increase gradually');
      tips.push('This level of reduction requires lifestyle changes');
    }

    return {
      projectedSpending: spendingData.totalMonthly - savings,
      savings,
      description,
      feasibility,
      tips,
    };
  }

  private simulateBudgetLimit(
    spendingData: { totalMonthly: number; byCategory: CategorySpending[] },
    category: string,
    budgetAmount: number
  ): {
    projectedSpending: number;
    savings: number;
    description: string;
    feasibility: 'easy' | 'moderate' | 'challenging';
    tips: string[];
  } {
    const categoryData = spendingData.byCategory.find(
      c => c.category.toLowerCase().includes(category.toLowerCase())
    );

    if (!categoryData) {
      return {
        projectedSpending: spendingData.totalMonthly,
        savings: 0,
        description: `Category "${category}" not found`,
        feasibility: 'challenging',
        tips: ['Check the category name'],
      };
    }

    const savings = Math.max(0, categoryData.amount - budgetAmount);
    const reductionPercentage = (savings / categoryData.amount) * 100;

    let feasibility: 'easy' | 'moderate' | 'challenging';
    const tips: string[] = [];

    if (reductionPercentage === 0) {
      feasibility = 'easy';
      tips.push('Your budget is higher than current spending - no changes needed');
    } else if (reductionPercentage <= 20) {
      feasibility = 'moderate';
      tips.push('Track your spending daily to stay within budget');
    } else {
      feasibility = 'challenging';
      tips.push('This budget is significantly lower than current spending');
      tips.push('Consider a gradual reduction plan');
    }

    return {
      projectedSpending: spendingData.totalMonthly - savings,
      savings,
      description: `Setting ${categoryData.category} budget to ₹${budgetAmount.toLocaleString()} (currently ₹${categoryData.amount.toLocaleString()})`,
      feasibility,
      tips,
    };
  }

  private calculateAfterScenario(
    before: CategorySpending[],
    input: ScenarioInput
  ): CategorySpending[] {
    const after = before.map(cat => ({ ...cat }));
    
    if (input.category && (input.type === 'reduce_category' || input.type === 'set_budget' || input.type === 'reduce_percentage')) {
      const categoryIndex = after.findIndex(
        c => c.category.toLowerCase().includes(input.category!.toLowerCase())
      );
      
      if (categoryIndex !== -1) {
        if (input.type === 'reduce_category' && input.amount) {
          after[categoryIndex].amount = Math.max(0, after[categoryIndex].amount - input.amount);
        } else if (input.type === 'set_budget' && input.amount) {
          after[categoryIndex].amount = Math.min(after[categoryIndex].amount, input.amount);
        } else if (input.type === 'reduce_percentage' && input.percentage) {
          after[categoryIndex].amount = after[categoryIndex].amount * (1 - input.percentage / 100);
        }
      }
    } else if (input.type === 'reduce_percentage' && input.percentage && !input.category) {
      // Reduce all categories proportionally
      for (const cat of after) {
        cat.amount = cat.amount * (1 - input.percentage / 100);
      }
    }

    // Recalculate percentages
    const newTotal = after.reduce((sum, cat) => sum + cat.amount, 0);
    for (const cat of after) {
      cat.percentage = newTotal > 0 ? Math.round((cat.amount / newTotal) * 100) : 0;
      cat.amount = Math.round(cat.amount);
    }

    return after;
  }

  private calculateRequiredAdjustments(
    spendingData: { byCategory: CategorySpending[] },
    additionalSavingsNeeded: number
  ): SpendingAdjustment[] {
    if (additionalSavingsNeeded <= 0) {
      return [];
    }

    const adjustments: SpendingAdjustment[] = [];
    let remainingSavings = additionalSavingsNeeded;

    // Prioritize non-essential categories
    const nonEssentialCategories = ['Entertainment', 'Shopping', 'Dining', 'Food & Dining'];
    const sortedCategories = [...spendingData.byCategory].sort((a, b) => {
      const aIsNonEssential = nonEssentialCategories.some(ne => 
        a.category.toLowerCase().includes(ne.toLowerCase())
      );
      const bIsNonEssential = nonEssentialCategories.some(ne => 
        b.category.toLowerCase().includes(ne.toLowerCase())
      );
      if (aIsNonEssential && !bIsNonEssential) return -1;
      if (!aIsNonEssential && bIsNonEssential) return 1;
      return b.amount - a.amount;
    });

    for (const cat of sortedCategories) {
      if (remainingSavings <= 0) break;

      // Suggest 15-25% reduction per category
      const maxReduction = cat.amount * 0.25;
      const suggestedReduction = Math.min(remainingSavings, maxReduction);

      if (suggestedReduction > 100) { // Only if meaningful
        adjustments.push({
          category: cat.category,
          currentAmount: cat.amount,
          suggestedAmount: Math.round(cat.amount - suggestedReduction),
          reduction: Math.round(suggestedReduction),
          reductionPercentage: Math.round((suggestedReduction / cat.amount) * 100),
        });
        remainingSavings -= suggestedReduction;
      }
    }

    return adjustments;
  }

  private generateSavingsGoalSummary(
    targetAmount: number,
    currentMonthlySavings: number,
    requiredMonthlySavings: number,
    monthsToGoal: number,
    feasibility: string
  ): string {
    const years = Math.floor(monthsToGoal / 12);
    const months = monthsToGoal % 12;
    const timeString = years > 0 
      ? `${years} year${years > 1 ? 's' : ''} and ${months} month${months !== 1 ? 's' : ''}`
      : `${months} month${months !== 1 ? 's' : ''}`;

    if (currentMonthlySavings >= requiredMonthlySavings) {
      return `With your current savings rate of ₹${currentMonthlySavings.toLocaleString()}/month, ` +
        `you can reach ₹${targetAmount.toLocaleString()} in ${timeString}. You're on track!`;
    } else {
      const gap = requiredMonthlySavings - currentMonthlySavings;
      return `To reach ₹${targetAmount.toLocaleString()} in ${timeString}, ` +
        `you need to save ₹${requiredMonthlySavings.toLocaleString()}/month. ` +
        `That's ₹${gap.toLocaleString()} more than your current rate. ` +
        `This is ${feasibility}.`;
    }
  }
}

// =============================================================================
// SINGLETON EXPORT
// =============================================================================

export const scenarioAgent = new ScenarioAgent();
