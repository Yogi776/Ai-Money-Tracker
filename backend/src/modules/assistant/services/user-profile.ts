/**
 * User Profile Service
 * Manages user financial profiles, preferences, and personalized suggestions
 */

import { prisma } from '../../../config/database.js';

// =============================================================================
// INTERFACES
// =============================================================================

export interface UserProfile {
  id: string;
  userId: string;
  monthlyIncome?: number;
  savingsGoal?: number;
  emergencyFundTarget?: number;
  preferredBudgetRule?: string;
  riskTolerance?: 'low' | 'medium' | 'high';
  spendingPatterns?: SpendingPatterns;
  preferences?: UserPreferences;
}

export interface SpendingPatterns {
  averageMonthly: number;
  topCategories: string[];
  savingsRate: number;
  volatility: 'stable' | 'moderate' | 'variable';
  payDays?: number[];
  highSpendingDays?: number[];
  seasonalPatterns?: Record<string, number>;
}

export interface UserPreferences {
  currency: string;
  responseDetail: 'concise' | 'detailed' | 'comprehensive';
  notificationFrequency: 'daily' | 'weekly' | 'monthly';
  focusAreas: string[];
}

export interface PersonalizedSuggestion {
  type: 'action' | 'insight' | 'alert' | 'tip';
  priority: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  actionable: boolean;
  relevanceScore: number;
  category?: string;
}

// =============================================================================
// USER PROFILE SERVICE CLASS
// =============================================================================

export class UserProfileService {
  /**
   * Get or create user profile
   */
  async getOrCreateProfile(userId: string): Promise<UserProfile> {
    // Try to get existing profile
    const existing = await prisma.userFinancialProfile.findUnique({
      where: { userId },
    });

    if (existing) {
      return this.toUserProfile(existing);
    }

    // Analyze user data to create initial profile
    const analyzedProfile = await this.analyzeUserData(userId);
    
    // Create profile in database
    const created = await prisma.userFinancialProfile.create({
      data: {
        userId,
        monthlyIncome: analyzedProfile.monthlyIncome,
        spendingPatterns: analyzedProfile.spendingPatterns as object,
        preferences: {
          currency: 'INR',
          responseDetail: 'detailed',
          notificationFrequency: 'weekly',
          focusAreas: ['savings', 'spending'],
        },
      },
    });

    return this.toUserProfile(created);
  }

  /**
   * Update user profile
   */
  async updateProfile(userId: string, updates: Partial<UserProfile>): Promise<UserProfile> {
    const updated = await prisma.userFinancialProfile.upsert({
      where: { userId },
      create: {
        userId,
        monthlyIncome: updates.monthlyIncome,
        savingsGoal: updates.savingsGoal,
        emergencyFundTarget: updates.emergencyFundTarget,
        preferredBudgetRule: updates.preferredBudgetRule,
        riskTolerance: updates.riskTolerance,
        spendingPatterns: updates.spendingPatterns as object,
        preferences: updates.preferences as object,
      },
      update: {
        ...(updates.monthlyIncome !== undefined && { monthlyIncome: updates.monthlyIncome }),
        ...(updates.savingsGoal !== undefined && { savingsGoal: updates.savingsGoal }),
        ...(updates.emergencyFundTarget !== undefined && { emergencyFundTarget: updates.emergencyFundTarget }),
        ...(updates.preferredBudgetRule !== undefined && { preferredBudgetRule: updates.preferredBudgetRule }),
        ...(updates.riskTolerance !== undefined && { riskTolerance: updates.riskTolerance }),
        ...(updates.spendingPatterns !== undefined && { spendingPatterns: updates.spendingPatterns as object }),
        ...(updates.preferences !== undefined && { preferences: updates.preferences as object }),
      },
    });

    return this.toUserProfile(updated);
  }

  /**
   * Generate personalized suggestions based on user profile
   */
  async getPersonalizedSuggestions(userId: string): Promise<PersonalizedSuggestion[]> {
    const profile = await this.getOrCreateProfile(userId);
    const suggestions: PersonalizedSuggestion[] = [];

    // Analyze patterns and generate suggestions
    if (profile.spendingPatterns) {
      const patterns = profile.spendingPatterns;

      // Savings rate suggestions
      if (patterns.savingsRate < 10) {
        suggestions.push({
          type: 'alert',
          priority: 'high',
          title: 'Low Savings Rate',
          description: `Your savings rate is ${patterns.savingsRate.toFixed(1)}%. Aim for at least 20%.`,
          actionable: true,
          relevanceScore: 95,
        });
      } else if (patterns.savingsRate >= 20) {
        suggestions.push({
          type: 'insight',
          priority: 'low',
          title: 'Great Savings Rate',
          description: `Your savings rate of ${patterns.savingsRate.toFixed(1)}% is excellent! Consider investing.`,
          actionable: false,
          relevanceScore: 70,
        });
      }

      // Volatility suggestions
      if (patterns.volatility === 'variable') {
        suggestions.push({
          type: 'tip',
          priority: 'medium',
          title: 'Spending Fluctuations',
          description: 'Your spending varies significantly. Try setting weekly budgets for better control.',
          actionable: true,
          relevanceScore: 80,
        });
      }

      // Top category suggestions
      for (const category of patterns.topCategories.slice(0, 2)) {
        suggestions.push({
          type: 'action',
          priority: 'medium',
          title: `Review ${category} Spending`,
          description: `${category} is one of your highest spending categories. Look for savings opportunities.`,
          actionable: true,
          relevanceScore: 75,
          category,
        });
      }
    }

    // Goal-based suggestions
    if (profile.savingsGoal && profile.savingsGoal > 0) {
      suggestions.push({
        type: 'insight',
        priority: 'medium',
        title: 'Track Your Goal',
        description: `You have a savings goal of ₹${profile.savingsGoal.toLocaleString()}. Check your progress!`,
        actionable: true,
        relevanceScore: 85,
      });
    } else {
      suggestions.push({
        type: 'tip',
        priority: 'low',
        title: 'Set a Savings Goal',
        description: 'Setting specific savings goals can help you save 30% more effectively.',
        actionable: true,
        relevanceScore: 60,
      });
    }

    // Emergency fund suggestions
    if (!profile.emergencyFundTarget) {
      suggestions.push({
        type: 'action',
        priority: 'high',
        title: 'Emergency Fund',
        description: 'Build an emergency fund covering 6 months of expenses for financial security.',
        actionable: true,
        relevanceScore: 90,
      });
    }

    // Sort by relevance
    return suggestions.sort((a, b) => b.relevanceScore - a.relevanceScore);
  }

  /**
   * Get contextual suggestions based on query
   */
  async getContextualSuggestions(userId: string, queryType: string): Promise<string[]> {
    const profile = await this.getOrCreateProfile(userId);
    const suggestions: string[] = [];

    // Add suggestions based on query type and user profile
    switch (queryType) {
      case 'spending':
        if (profile.spendingPatterns?.topCategories?.length) {
          suggestions.push(`How does my ${profile.spendingPatterns.topCategories[0]} spending compare?`);
        }
        suggestions.push('What if I reduce my top category by 15%?');
        break;

      case 'savings':
        if (profile.savingsGoal) {
          suggestions.push('Am I on track for my savings goal?');
        }
        suggestions.push('How long to save ₹100,000?');
        break;

      case 'forecast':
        suggestions.push('Can I afford a major purchase next month?');
        suggestions.push('What\'s my financial health score?');
        break;

      case 'goals':
        suggestions.push('Create a new savings goal');
        suggestions.push('What should my emergency fund be?');
        break;

      default:
        suggestions.push('Show my financial health');
        suggestions.push('How does my spending compare?');
        suggestions.push('Forecast next 3 months');
    }

    return suggestions.slice(0, 3);
  }

  /**
   * Learn from user interactions
   */
  async recordInteraction(
    userId: string,
    queryType: string,
    _wasHelpful?: boolean
  ): Promise<void> {
    // Update profile with interaction data (for future ML improvements)
    const profile = await this.getOrCreateProfile(userId);
    const preferences = profile.preferences || {
      currency: 'INR',
      responseDetail: 'detailed',
      notificationFrequency: 'weekly',
      focusAreas: [],
    };

    // Track focus areas based on interactions
    if (!preferences.focusAreas.includes(queryType)) {
      preferences.focusAreas.push(queryType);
      // Keep only top 5 most recent
      if (preferences.focusAreas.length > 5) {
        preferences.focusAreas.shift();
      }
    }

    await this.updateProfile(userId, { preferences });
  }

  // =============================================================================
  // PRIVATE HELPER METHODS
  // =============================================================================

  private async analyzeUserData(userId: string): Promise<{
    monthlyIncome?: number;
    spendingPatterns: SpendingPatterns;
  }> {
    const now = new Date();
    const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 1);
    const monthsAnalyzed = 3;

    // Get income
    const income = await prisma.transaction.aggregate({
      where: {
        userId,
        type: 'income',
        occurredAt: { gte: threeMonthsAgo },
      },
      _sum: { amount: true },
    });

    // Get expenses by category
    const expensesByCategory = await prisma.transaction.groupBy({
      by: ['categoryId'],
      where: {
        userId,
        type: 'expense',
        occurredAt: { gte: threeMonthsAgo },
      },
      _sum: { amount: true },
      orderBy: { _sum: { amount: 'desc' } },
    });

    // Get category names
    const categoryIds = expensesByCategory.map(e => e.categoryId);
    const categories = await prisma.category.findMany({
      where: { id: { in: categoryIds } },
      select: { id: true, name: true },
    });
    const categoryMap = new Map(categories.map(c => [c.id, c.name]));

    // Calculate totals
    const totalIncome = income._sum.amount?.toNumber() || 0;
    const monthlyIncome = totalIncome / monthsAnalyzed;

    let totalExpenses = 0;
    const topCategories: string[] = [];

    for (const exp of expensesByCategory.slice(0, 5)) {
      totalExpenses += exp._sum.amount?.toNumber() || 0;
      const name = categoryMap.get(exp.categoryId);
      if (name) topCategories.push(name);
    }

    const averageMonthly = totalExpenses / monthsAnalyzed;
    const savingsRate = monthlyIncome > 0 
      ? ((monthlyIncome - averageMonthly) / monthlyIncome) * 100 
      : 0;

    // Calculate volatility
    const monthlyTotals = await this.getMonthlyTotals(userId, threeMonthsAgo);
    const volatility = this.calculateVolatility(monthlyTotals, averageMonthly);

    return {
      monthlyIncome: monthlyIncome > 0 ? monthlyIncome : undefined,
      spendingPatterns: {
        averageMonthly,
        topCategories,
        savingsRate: Math.max(0, savingsRate),
        volatility,
      },
    };
  }

  private async getMonthlyTotals(userId: string, since: Date): Promise<number[]> {
    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        type: 'expense',
        occurredAt: { gte: since },
      },
      select: { amount: true, occurredAt: true },
    });

    const monthlyTotals = new Map<string, number>();

    for (const tx of transactions) {
      const monthKey = `${tx.occurredAt.getFullYear()}-${tx.occurredAt.getMonth()}`;
      monthlyTotals.set(monthKey, (monthlyTotals.get(monthKey) || 0) + tx.amount.toNumber());
    }

    return Array.from(monthlyTotals.values());
  }

  private calculateVolatility(values: number[], average: number): 'stable' | 'moderate' | 'variable' {
    if (values.length < 2 || average === 0) return 'stable';

    const variance = values.reduce((sum, val) => sum + Math.pow(val - average, 2), 0) / values.length;
    const stdDev = Math.sqrt(variance);
    const cv = stdDev / average; // Coefficient of variation

    if (cv < 0.1) return 'stable';
    if (cv < 0.25) return 'moderate';
    return 'variable';
  }

  private toUserProfile(dbProfile: {
    id: string;
    userId: string;
    monthlyIncome: { toNumber(): number } | null;
    savingsGoal: { toNumber(): number } | null;
    emergencyFundTarget: { toNumber(): number } | null;
    preferredBudgetRule: string | null;
    riskTolerance: string | null;
    spendingPatterns: unknown;
    preferences: unknown;
  }): UserProfile {
    return {
      id: dbProfile.id,
      userId: dbProfile.userId,
      monthlyIncome: dbProfile.monthlyIncome?.toNumber(),
      savingsGoal: dbProfile.savingsGoal?.toNumber(),
      emergencyFundTarget: dbProfile.emergencyFundTarget?.toNumber(),
      preferredBudgetRule: dbProfile.preferredBudgetRule || undefined,
      riskTolerance: (dbProfile.riskTolerance as 'low' | 'medium' | 'high') || undefined,
      spendingPatterns: dbProfile.spendingPatterns as SpendingPatterns | undefined,
      preferences: dbProfile.preferences as UserPreferences | undefined,
    };
  }
}

// =============================================================================
// SINGLETON EXPORT
// =============================================================================

export const userProfileService = new UserProfileService();
