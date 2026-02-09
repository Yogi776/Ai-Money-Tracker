import { SavingsAnalysis, SavingSuggestion } from './cost-saving.js';

// Cost Optimization Agent - Creates actionable plans
export class CostOptimizationAgent {
  createPlan(savingsAnalysis: SavingsAnalysis): OptimizationPlan {
    const { suggestions, totalMonthlySpend, potentialMonthlySavings } = savingsAnalysis;

    const actionItems: ActionItem[] = [];
    const weeklyGoals: WeeklyGoal[] = [];

    // Convert suggestions to action items
    for (const suggestion of suggestions) {
      actionItems.push(this.suggestionToAction(suggestion));
    }

    // Create weekly goals
    if (potentialMonthlySavings > 0) {
      const weeklyTarget = Math.round(potentialMonthlySavings / 4);
      
      weeklyGoals.push({
        week: 1,
        goal: 'Track all expenses daily',
        target: weeklyTarget,
        tips: ['Use the app to log every expense', 'Review spending at end of each day'],
      });

      weeklyGoals.push({
        week: 2,
        goal: 'Identify and cut unnecessary subscriptions',
        target: weeklyTarget,
        tips: ['Review bank statements for recurring charges', 'Cancel unused services'],
      });

      weeklyGoals.push({
        week: 3,
        goal: 'Implement budget limits',
        target: weeklyTarget,
        tips: ['Set category budgets', 'Use cash for discretionary spending'],
      });

      weeklyGoals.push({
        week: 4,
        goal: 'Review and adjust',
        target: weeklyTarget,
        tips: ['Compare spending to previous month', 'Celebrate wins, adjust what didn\'t work'],
      });
    }

    // Calculate budget recommendation
    const recommendedBudget = Math.round(totalMonthlySpend - potentialMonthlySavings);
    const budgetBreakdown = this.createBudgetBreakdown(totalMonthlySpend, suggestions);

    return {
      currentMonthlySpend: Math.round(totalMonthlySpend),
      targetMonthlySpend: recommendedBudget,
      potentialSavings: potentialMonthlySavings,
      savingsRate: totalMonthlySpend > 0 ? Math.round((potentialMonthlySavings / totalMonthlySpend) * 100) : 0,
      actionItems,
      weeklyGoals,
      budgetBreakdown,
      summary: this.generateSummary(totalMonthlySpend, potentialMonthlySavings, actionItems.length),
    };
  }

  private suggestionToAction(suggestion: SavingSuggestion): ActionItem {
    const priorityMap = { high: 1, medium: 2, low: 3 };
    
    return {
      id: `action-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      title: `Optimize ${suggestion.category} spending`,
      description: suggestion.suggestion,
      category: suggestion.category,
      potentialSavings: suggestion.potentialSavings,
      difficulty: suggestion.priority === 'high' ? 'easy' : suggestion.priority === 'medium' ? 'medium' : 'hard',
      priority: priorityMap[suggestion.priority],
      status: 'pending',
      steps: this.getStepsForSuggestion(suggestion),
    };
  }

  private getStepsForSuggestion(suggestion: SavingSuggestion): string[] {
    switch (suggestion.type) {
      case 'category_reduction':
        return [
          `Review all ${suggestion.category} transactions from last month`,
          'Identify non-essential purchases',
          'Set a monthly budget limit',
          'Find cheaper alternatives',
        ];
      case 'consolidation':
        return [
          'List all recurring small purchases',
          'Identify which can be consolidated',
          'Look for subscription alternatives',
          'Cancel or consolidate duplicates',
        ];
      case 'lifestyle':
        return [
          'Track daily spending in this category',
          'Set a weekly limit',
          'Find free or low-cost alternatives',
          'Plan ahead for special occasions',
        ];
      default:
        return [
          'Review spending patterns',
          'Set clear limits',
          'Track progress weekly',
        ];
    }
  }

  private createBudgetBreakdown(
    totalSpend: number,
    _suggestions: SavingSuggestion[]
  ): BudgetCategory[] {
    const defaultCategories = [
      { name: 'Essentials', percentage: 50 },
      { name: 'Wants', percentage: 30 },
      { name: 'Savings', percentage: 20 },
    ];

    return defaultCategories.map(cat => ({
      category: cat.name,
      recommended: Math.round(totalSpend * (cat.percentage / 100)),
      percentage: cat.percentage,
    }));
  }

  private generateSummary(totalSpend: number, savings: number, actionCount: number): string {
    if (savings === 0) {
      return 'Your spending is well-optimized. Focus on maintaining your current habits.';
    }

    const percentage = Math.round((savings / totalSpend) * 100);
    return `By implementing ${actionCount} optimization${actionCount > 1 ? 's' : ''}, you could save approximately ₹${savings.toLocaleString()}/month (${percentage}% of current spending). Start with the highest priority items for maximum impact.`;
  }
}

export interface ActionItem {
  id: string;
  title: string;
  description: string;
  category: string;
  potentialSavings: number;
  difficulty: 'easy' | 'medium' | 'hard';
  priority: number;
  status: 'pending' | 'in_progress' | 'completed';
  steps: string[];
}

export interface WeeklyGoal {
  week: number;
  goal: string;
  target: number;
  tips: string[];
}

export interface BudgetCategory {
  category: string;
  recommended: number;
  percentage: number;
}

export interface OptimizationPlan {
  currentMonthlySpend: number;
  targetMonthlySpend: number;
  potentialSavings: number;
  savingsRate: number;
  actionItems: ActionItem[];
  weeklyGoals: WeeklyGoal[];
  budgetBreakdown: BudgetCategory[];
  summary: string;
}

export const costOptimizationAgent = new CostOptimizationAgent();
