/**
 * BudgetCoach Agent (Multi-Agent Version)
 * Helps users with budget planning, spending analysis, and financial limits
 * Implements two-way communication with AdminOrchestrator
 */

import { logger } from '../../../utils/logger.js';
import {
  MessageEnvelope,
  MessageContext,
  TaskRequestPayload,
  TaskResponsePayload,
  GeneratedQuestion,
  ClarificationNeed,
  createMessageEnvelope,
  createClarificationRequest,
} from './message-envelope.schema.js';
import { messageBus } from './message-bus.js';

// =============================================================================
// TYPES
// =============================================================================

interface Transaction {
  id: string;
  amount: number;
  description: string;
  merchant?: string;
  date: string | Date;
  category?: string;
  type: 'credit' | 'debit';
}

interface BudgetCategory {
  name: string;
  recommended: number;
  actual: number;
  limit?: number;
  status: 'under' | 'on_track' | 'over';
  percentage: number;
}

interface BudgetPlan {
  income: number;
  needs: { amount: number; percentage: number; categories: BudgetCategory[] };
  wants: { amount: number; percentage: number; categories: BudgetCategory[] };
  savings: { amount: number; percentage: number };
  totalBudget: number;
  surplus: number;
}

interface SpendingAnalysis {
  totalSpending: number;
  byCategory: Record<string, number>;
  trends: { category: string; trend: 'increasing' | 'stable' | 'decreasing'; change: number }[];
  overspendingAreas: string[];
  underutilizedAreas: string[];
}

// =============================================================================
// BUDGET CONFIGURATION
// =============================================================================

const BUDGET_RULES = {
  // 50/30/20 Rule
  needs: 0.50,
  wants: 0.30,
  savings: 0.20,
};

const CATEGORY_CLASSIFICATION: Record<string, 'needs' | 'wants'> = {
  'Rent': 'needs',
  'Utilities': 'needs',
  'Groceries': 'needs',
  'Healthcare': 'needs',
  'Insurance': 'needs',
  'Education': 'needs',
  'Transportation': 'needs',
  'EMI': 'needs',
  'Entertainment': 'wants',
  'Dining Out': 'wants',
  'Shopping': 'wants',
  'Travel': 'wants',
  'Subscriptions': 'wants',
  'Personal Care': 'wants',
  'Gifts': 'wants',
};

const INDIAN_BENCHMARKS: Record<string, { min: number; max: number; avg: number }> = {
  'Rent': { min: 0.20, max: 0.35, avg: 0.28 },
  'Groceries': { min: 0.10, max: 0.20, avg: 0.15 },
  'Transportation': { min: 0.05, max: 0.15, avg: 0.10 },
  'Utilities': { min: 0.03, max: 0.08, avg: 0.05 },
  'Entertainment': { min: 0.05, max: 0.15, avg: 0.08 },
  'Dining Out': { min: 0.05, max: 0.12, avg: 0.07 },
  'Shopping': { min: 0.05, max: 0.15, avg: 0.08 },
  'Healthcare': { min: 0.02, max: 0.08, avg: 0.04 },
};

// =============================================================================
// BUDGET COACH CLASS
// =============================================================================

export class BudgetCoachAgent {
  constructor() {
    messageBus.subscribe('budget_coach', this.handleMessage.bind(this));
  }

  async handleMessage(message: MessageEnvelope): Promise<MessageEnvelope | null> {
    logger.debug(`BudgetCoach received message: ${message.messageType}`);

    if (message.messageType === 'request') {
      return this.handleTaskRequest(message);
    }

    if (message.messageType === 'revision') {
      return this.handleRevisionRequest(message);
    }

    return null;
  }

  // ---------------------------------------------------------------------------
  // TASK HANDLING
  // ---------------------------------------------------------------------------

  private async handleTaskRequest(message: MessageEnvelope): Promise<MessageEnvelope> {
    const payload = message.payload as TaskRequestPayload;
    const taskType = payload.taskType;
    const inputData = payload.inputData || {};

    switch (taskType) {
      case 'create_budget':
        return this.handleCreateBudget(message, inputData);
      case 'analyze_spending':
        return this.handleAnalyzeSpending(message, inputData);
      case 'suggest_limits':
        return this.handleSuggestLimits(message, inputData);
      case 'analyze_query':
      default:
        return this.handleGeneralQuery(message, inputData);
    }
  }

  private async handleCreateBudget(
    message: MessageEnvelope,
    inputData: Record<string, unknown>
  ): Promise<MessageEnvelope> {
    const income = inputData.monthly_income as number | undefined;
    const fixedExpenses = inputData.fixed_expenses as Record<string, number> | undefined;

    // Check for required data
    if (!income) {
      return this.requestMissingData(message.context, ['monthly_income'], 'Need income to create budget plan');
    }

    // Create budget plan
    const budgetPlan = this.createBudgetPlan(income, fixedExpenses || {});
    
    // Generate user questions
    const userQuestions = this.generateBudgetQuestions(budgetPlan, message.constraints.language);

    const responsePayload: TaskResponsePayload = {
      taskType: 'create_budget',
      success: true,
      results: {
        budgetPlan,
        summary: this.generateBudgetSummary(budgetPlan),
        recommendations: this.generateBudgetRecommendations(budgetPlan),
      },
      confidence: 85,
      suggestedUserQuestions: userQuestions,
      needsClarification: false,
    };

    return createMessageEnvelope(
      'budget_coach',
      'admin_orchestrator',
      'response',
      responsePayload,
      message.context,
      message.constraints
    );
  }

  private async handleAnalyzeSpending(
    message: MessageEnvelope,
    inputData: Record<string, unknown>
  ): Promise<MessageEnvelope> {
    const transactions = inputData.transactions as Transaction[] | undefined;
    const income = inputData.monthly_income as number | undefined;

    if (!transactions || transactions.length === 0) {
      return this.requestMissingData(message.context, ['transactions'], 'Need transaction history to analyze spending');
    }

    // Analyze spending
    const analysis = this.analyzeSpending(transactions, income || 0);
    
    // Generate questions based on analysis
    const userQuestions = this.generateSpendingQuestions(analysis, message.constraints.language);

    const responsePayload: TaskResponsePayload = {
      taskType: 'analyze_spending',
      success: true,
      results: {
        analysis,
        summary: this.generateSpendingSummary(analysis),
        recommendations: this.generateSpendingRecommendations(analysis),
      },
      confidence: 80,
      suggestedUserQuestions: userQuestions,
      needsClarification: false,
    };

    return createMessageEnvelope(
      'budget_coach',
      'admin_orchestrator',
      'response',
      responsePayload,
      message.context,
      message.constraints
    );
  }

  private async handleSuggestLimits(
    message: MessageEnvelope,
    inputData: Record<string, unknown>
  ): Promise<MessageEnvelope> {
    const income = inputData.monthly_income as number | undefined;
    const currentSpending = inputData.current_spending as Record<string, number> | undefined;

    if (!income) {
      return this.requestMissingData(message.context, ['monthly_income'], 'Need income to suggest spending limits');
    }

    // Generate suggested limits
    const limits = this.suggestSpendingLimits(income, currentSpending || {});

    const responsePayload: TaskResponsePayload = {
      taskType: 'suggest_limits',
      success: true,
      results: {
        suggestedLimits: limits,
        summary: `Based on your income of ₹${income.toLocaleString('en-IN')}, here are suggested spending limits.`,
        recommendations: this.generateLimitRecommendations(limits),
      },
      confidence: 75,
      suggestedUserQuestions: [],
      needsClarification: false,
    };

    return createMessageEnvelope(
      'budget_coach',
      'admin_orchestrator',
      'response',
      responsePayload,
      message.context,
      message.constraints
    );
  }

  private async handleGeneralQuery(
    message: MessageEnvelope,
    inputData: Record<string, unknown>
  ): Promise<MessageEnvelope> {
    // For general queries, determine what information we need
    const income = inputData.monthly_income as number | undefined;
    const transactions = inputData.transactions as Transaction[] | undefined;
    const userMessage = inputData.userMessage as string || '';

    // Check what data we have and what we need
    const missingFields: string[] = [];
    
    if (!income && (userMessage.includes('budget') || userMessage.includes('save') || userMessage.includes('plan'))) {
      missingFields.push('monthly_income');
    }
    
    if (!transactions && (userMessage.includes('spending') || userMessage.includes('expense') || userMessage.includes('where'))) {
      missingFields.push('transactions');
    }

    if (missingFields.length > 0) {
      return this.requestMissingData(message.context, missingFields, 'Need more information to help you');
    }

    // If we have the data, provide general budget guidance
    let summary = 'Here are some budgeting tips based on the 50/30/20 rule:\n';
    summary += '• 50% for Needs (rent, bills, groceries)\n';
    summary += '• 30% for Wants (entertainment, dining out)\n';
    summary += '• 20% for Savings (emergency fund, investments)';

    const responsePayload: TaskResponsePayload = {
      taskType: 'general_guidance',
      success: true,
      results: {
        summary,
        recommendations: [
          'Start by tracking your expenses for a month',
          'Set up automatic transfers to savings',
          'Review subscriptions for unused services',
        ],
      },
      confidence: 70,
      suggestedUserQuestions: this.generateGeneralQuestions(message.constraints.language),
      needsClarification: false,
    };

    return createMessageEnvelope(
      'budget_coach',
      'admin_orchestrator',
      'response',
      responsePayload,
      message.context,
      message.constraints
    );
  }

  private handleRevisionRequest(message: MessageEnvelope): MessageEnvelope {
    // Handle revision requests from Admin
    return createMessageEnvelope(
      'budget_coach',
      'admin_orchestrator',
      'response',
      {
        taskType: 'revision_acknowledgment',
        success: true,
        results: { acknowledged: true },
        confidence: 100,
        needsClarification: false,
      },
      message.context,
      message.constraints
    );
  }

  // ---------------------------------------------------------------------------
  // BUDGET CREATION
  // ---------------------------------------------------------------------------

  private createBudgetPlan(income: number, fixedExpenses: Record<string, number>): BudgetPlan {
    const needsTotal = income * BUDGET_RULES.needs;
    const wantsTotal = income * BUDGET_RULES.wants;
    const savingsTotal = income * BUDGET_RULES.savings;

    // Calculate fixed needs
    let allocatedNeeds = 0;
    const needsCategories: BudgetCategory[] = [];
    
    for (const [category, amount] of Object.entries(fixedExpenses)) {
      if (CATEGORY_CLASSIFICATION[category] === 'needs') {
        allocatedNeeds += amount;
        needsCategories.push({
          name: category,
          recommended: this.calculateRecommended(category, income),
          actual: amount,
          status: this.determineStatus(amount, this.calculateRecommended(category, income)),
          percentage: (amount / income) * 100,
        });
      }
    }

    // Add remaining needs categories with recommendations
    for (const [category, classification] of Object.entries(CATEGORY_CLASSIFICATION)) {
      if (classification === 'needs' && !fixedExpenses[category]) {
        const recommended = this.calculateRecommended(category, income);
        needsCategories.push({
          name: category,
          recommended,
          actual: 0,
          status: 'under',
          percentage: 0,
        });
      }
    }

    // Calculate wants
    const wantsCategories: BudgetCategory[] = [];
    let allocatedWants = 0;
    
    for (const [category, amount] of Object.entries(fixedExpenses)) {
      if (CATEGORY_CLASSIFICATION[category] === 'wants') {
        allocatedWants += amount;
        wantsCategories.push({
          name: category,
          recommended: this.calculateRecommended(category, income),
          actual: amount,
          status: this.determineStatus(amount, this.calculateRecommended(category, income)),
          percentage: (amount / income) * 100,
        });
      }
    }

    const surplus = income - allocatedNeeds - allocatedWants - savingsTotal;

    return {
      income,
      needs: {
        amount: needsTotal,
        percentage: BUDGET_RULES.needs * 100,
        categories: needsCategories,
      },
      wants: {
        amount: wantsTotal,
        percentage: BUDGET_RULES.wants * 100,
        categories: wantsCategories,
      },
      savings: {
        amount: savingsTotal,
        percentage: BUDGET_RULES.savings * 100,
      },
      totalBudget: income,
      surplus,
    };
  }

  private calculateRecommended(category: string, income: number): number {
    const benchmark = INDIAN_BENCHMARKS[category];
    if (benchmark) {
      return income * benchmark.avg;
    }
    return 0;
  }

  private determineStatus(actual: number, recommended: number): 'under' | 'on_track' | 'over' {
    if (actual === 0) return 'under';
    const ratio = actual / recommended;
    if (ratio < 0.8) return 'under';
    if (ratio > 1.2) return 'over';
    return 'on_track';
  }

  // ---------------------------------------------------------------------------
  // SPENDING ANALYSIS
  // ---------------------------------------------------------------------------

  private analyzeSpending(transactions: Transaction[], income: number): SpendingAnalysis {
    // Calculate totals by category
    const byCategory: Record<string, number> = {};
    let totalSpending = 0;

    for (const txn of transactions) {
      if (txn.type === 'debit' || txn.amount < 0) {
        const amount = Math.abs(txn.amount);
        const category = txn.category || 'Other';
        byCategory[category] = (byCategory[category] || 0) + amount;
        totalSpending += amount;
      }
    }

    // Calculate trends (simplified - compare first half to second half)
    const trends = this.calculateTrends(transactions);

    // Identify overspending areas
    const overspendingAreas: string[] = [];
    const underutilizedAreas: string[] = [];

    if (income > 0) {
      for (const [category, amount] of Object.entries(byCategory)) {
        const benchmark = INDIAN_BENCHMARKS[category];
        if (benchmark) {
          const percentage = amount / income;
          if (percentage > benchmark.max) {
            overspendingAreas.push(category);
          } else if (percentage < benchmark.min) {
            underutilizedAreas.push(category);
          }
        }
      }
    }

    return {
      totalSpending,
      byCategory,
      trends,
      overspendingAreas,
      underutilizedAreas,
    };
  }

  private calculateTrends(transactions: Transaction[]): SpendingAnalysis['trends'] {
    // Sort by date
    const sorted = [...transactions].sort((a, b) => 
      new Date(a.date).getTime() - new Date(b.date).getTime()
    );

    const midpoint = Math.floor(sorted.length / 2);
    const firstHalf = sorted.slice(0, midpoint);
    const secondHalf = sorted.slice(midpoint);

    const firstHalfByCategory: Record<string, number> = {};
    const secondHalfByCategory: Record<string, number> = {};

    for (const txn of firstHalf) {
      const category = txn.category || 'Other';
      const amount = Math.abs(txn.amount);
      firstHalfByCategory[category] = (firstHalfByCategory[category] || 0) + amount;
    }

    for (const txn of secondHalf) {
      const category = txn.category || 'Other';
      const amount = Math.abs(txn.amount);
      secondHalfByCategory[category] = (secondHalfByCategory[category] || 0) + amount;
    }

    const trends: SpendingAnalysis['trends'] = [];
    
    const allCategories = new Set([
      ...Object.keys(firstHalfByCategory),
      ...Object.keys(secondHalfByCategory),
    ]);

    for (const category of allCategories) {
      const first = firstHalfByCategory[category] || 0;
      const second = secondHalfByCategory[category] || 0;
      const change = first > 0 ? ((second - first) / first) * 100 : 0;

      let trend: 'increasing' | 'stable' | 'decreasing' = 'stable';
      if (change > 10) trend = 'increasing';
      else if (change < -10) trend = 'decreasing';

      trends.push({ category, trend, change: Math.round(change) });
    }

    return trends.filter(t => t.trend !== 'stable');
  }

  private suggestSpendingLimits(
    income: number,
    currentSpending: Record<string, number>
  ): Record<string, { suggested: number; current: number; status: string }> {
    const limits: Record<string, { suggested: number; current: number; status: string }> = {};

    for (const [category, benchmark] of Object.entries(INDIAN_BENCHMARKS)) {
      const suggested = income * benchmark.avg;
      const current = currentSpending[category] || 0;
      const status = current > suggested * 1.2 ? 'over' : (current < suggested * 0.8 ? 'under' : 'on_track');

      limits[category] = { suggested, current, status };
    }

    return limits;
  }

  // ---------------------------------------------------------------------------
  // QUESTIONS GENERATION
  // ---------------------------------------------------------------------------

  private generateBudgetQuestions(budget: BudgetPlan, language: string): GeneratedQuestion[] {
    const questions: GeneratedQuestion[] = [];

    // Ask about fixed expenses if not provided
    if (budget.needs.categories.every(c => c.actual === 0)) {
      questions.push({
        questionId: 'q_rent',
        targetField: 'rent_amount',
        text: 'How much do you pay for rent/housing each month?',
        alternatives: ['Har mahine rent kitna dete ho?'],
        rephrases: {
          simple: 'Monthly rent?',
          friendly: 'What\'s your monthly rent or housing cost? 🏠',
          formal: 'Please provide your monthly housing expense.',
        },
        exampleAnswers: ['₹15,000', '15k', 'I own my house'],
      });
    }

    // Ask about savings goal
    questions.push({
      questionId: 'q_savings_goal',
      targetField: 'monthly_savings_target',
      text: `I recommend saving ₹${Math.round(budget.savings.amount).toLocaleString('en-IN')}/month. Does this work for you?`,
      alternatives: [`₹${Math.round(budget.savings.amount).toLocaleString('en-IN')}/month save karna recommend karunga. Theek hai?`],
      rephrases: {
        simple: 'Can you save this much?',
        friendly: `Let's aim for ₹${Math.round(budget.savings.amount).toLocaleString('en-IN')} in savings! Sound good? 💪`,
        formal: 'Please confirm if this savings target is achievable.',
      },
      exampleAnswers: ['Yes', 'Too high', 'I can save more', 'Haan'],
    });

    return questions.slice(0, 2);
  }

  private generateSpendingQuestions(analysis: SpendingAnalysis, language: string): GeneratedQuestion[] {
    const questions: GeneratedQuestion[] = [];

    // Question about overspending
    if (analysis.overspendingAreas.length > 0) {
      const area = analysis.overspendingAreas[0];
      const amount = analysis.byCategory[area];
      
      questions.push({
        questionId: `q_overspend_${area.toLowerCase().replace(/\s+/g, '_')}`,
        targetField: 'spending_reduction',
        text: `Your ${area} spending (₹${Math.round(amount).toLocaleString('en-IN')}) is higher than typical. Want help reducing it?`,
        alternatives: [`${area} pe zyada kharcha ho raha hai. Reduce karne mein help chahiye?`],
        rephrases: {
          simple: `Reduce ${area} spending?`,
          friendly: `Noticed ${area} costs are up! Want some tips to cut back? 💡`,
          formal: `${area} expenditure exceeds recommended levels. Would you like optimization suggestions?`,
        },
        exampleAnswers: ['Yes, help me', 'No, it\'s fine', 'Show me how'],
      });
    }

    // Question about increasing trends
    const increasingTrends = analysis.trends.filter(t => t.trend === 'increasing');
    if (increasingTrends.length > 0) {
      const trend = increasingTrends[0];
      questions.push({
        questionId: `q_trend_${trend.category.toLowerCase().replace(/\s+/g, '_')}`,
        targetField: 'trend_awareness',
        text: `Your ${trend.category} spending increased by ${trend.change}% recently. Is this planned?`,
        alternatives: [`${trend.category} ka kharcha ${trend.change}% badha hai. Ye planned tha?`],
        rephrases: {
          simple: `${trend.category} spending up. OK?`,
          friendly: `Heads up - ${trend.category} costs went up ${trend.change}%! All good? 📊`,
          formal: `${trend.category} expenditure has increased by ${trend.change}%. Please confirm if intentional.`,
        },
        exampleAnswers: ['Yes, planned', 'No, need to check', 'Tell me more'],
      });
    }

    return questions.slice(0, 2);
  }

  private generateGeneralQuestions(language: string): GeneratedQuestion[] {
    return [
      {
        questionId: 'q_income',
        targetField: 'monthly_income',
        text: 'What\'s your monthly take-home salary?',
        alternatives: ['Aapki monthly salary kitni hai?'],
        rephrases: {
          simple: 'Monthly income?',
          friendly: 'What do you take home each month? 💰',
          formal: 'Please specify your monthly net income.',
        },
        exampleAnswers: ['₹50,000', '50k', '50 thousand'],
      },
    ];
  }

  // ---------------------------------------------------------------------------
  // SUMMARIES AND RECOMMENDATIONS
  // ---------------------------------------------------------------------------

  private generateBudgetSummary(budget: BudgetPlan): string {
    return `Based on your income of ₹${budget.income.toLocaleString('en-IN')}/month:\n` +
      `• Needs (50%): ₹${Math.round(budget.needs.amount).toLocaleString('en-IN')}\n` +
      `• Wants (30%): ₹${Math.round(budget.wants.amount).toLocaleString('en-IN')}\n` +
      `• Savings (20%): ₹${Math.round(budget.savings.amount).toLocaleString('en-IN')}`;
  }

  private generateBudgetRecommendations(budget: BudgetPlan): string[] {
    const recommendations: string[] = [];
    
    recommendations.push(`Aim to save at least ₹${Math.round(budget.savings.amount).toLocaleString('en-IN')} every month`);
    recommendations.push('Set up automatic transfers to savings on salary day');
    
    if (budget.surplus < 0) {
      recommendations.push('Your expenses exceed recommendations - look for areas to cut back');
    } else if (budget.surplus > 0) {
      recommendations.push(`You have ₹${Math.round(budget.surplus).toLocaleString('en-IN')} extra - consider increasing savings`);
    }
    
    return recommendations;
  }

  private generateSpendingSummary(analysis: SpendingAnalysis): string {
    const topCategories = Object.entries(analysis.byCategory)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 3)
      .map(([cat, amt]) => `${cat}: ₹${Math.round(amt).toLocaleString('en-IN')}`)
      .join(', ');
    
    return `Total spending: ₹${Math.round(analysis.totalSpending).toLocaleString('en-IN')}\n` +
      `Top categories: ${topCategories}`;
  }

  private generateSpendingRecommendations(analysis: SpendingAnalysis): string[] {
    const recommendations: string[] = [];
    
    if (analysis.overspendingAreas.length > 0) {
      recommendations.push(`Review spending in: ${analysis.overspendingAreas.join(', ')}`);
    }
    
    const increasing = analysis.trends.filter(t => t.trend === 'increasing');
    if (increasing.length > 0) {
      recommendations.push(`Watch rising costs in: ${increasing.map(t => t.category).join(', ')}`);
    }
    
    recommendations.push('Consider setting category-wise spending limits');
    
    return recommendations;
  }

  private generateLimitRecommendations(
    limits: Record<string, { suggested: number; current: number; status: string }>
  ): string[] {
    const recommendations: string[] = [];
    
    const overLimit = Object.entries(limits).filter(([, v]) => v.status === 'over');
    if (overLimit.length > 0) {
      recommendations.push(`Reduce spending in: ${overLimit.map(([k]) => k).join(', ')}`);
    }
    
    return recommendations;
  }

  // ---------------------------------------------------------------------------
  // CLARIFICATION REQUESTS
  // ---------------------------------------------------------------------------

  private requestMissingData(
    context: MessageContext,
    missingFields: string[],
    reason: string
  ): MessageEnvelope {
    const suggestedQuestions: GeneratedQuestion[] = [];

    if (missingFields.includes('monthly_income')) {
      suggestedQuestions.push({
        questionId: 'q_income',
        targetField: 'monthly_income',
        text: 'What\'s your monthly take-home salary?',
        alternatives: ['Aapki monthly salary kitni hai?'],
        rephrases: {
          simple: 'Monthly income?',
          friendly: 'Quick question - what\'s your monthly take-home? 💰',
          formal: 'Please provide your monthly net income.',
        },
        exampleAnswers: ['₹50,000', '50k', '50 thousand', '₹1 lakh'],
      });
    }

    if (missingFields.includes('transactions')) {
      suggestedQuestions.push({
        questionId: 'q_transactions',
        targetField: 'transactions',
        text: 'Can I analyze your recent transactions to understand your spending?',
        alternatives: ['Aapke transactions dekh ke spending samajh sakta hoon. Allow karenge?'],
        rephrases: {
          simple: 'Can I see your transactions?',
          friendly: 'Let me check your transactions to give better advice! 🔍',
          formal: 'Transaction analysis required for spending assessment.',
        },
        exampleAnswers: ['Yes', 'Go ahead', 'Sure'],
      });
    }

    return createClarificationRequest(
      'budget_coach',
      missingFields,
      reason,
      suggestedQuestions,
      context
    );
  }
}

// Singleton instance
export const budgetCoachAgent = new BudgetCoachAgent();
