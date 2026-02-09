import { prisma } from '../../config/database.js';

export interface OnboardingStep {
  id: string;
  day: number;
  title: string;
  description: string;
  action: string; // Route or action identifier
  category: 'setup' | 'learn' | 'engage' | 'expand';
}

// 30-day onboarding journey steps
export const ONBOARDING_STEPS: OnboardingStep[] = [
  // Week 1 - Foundations
  { id: 'add_first_transaction', day: 1, title: 'Add Your First Transaction', description: 'Log your first expense or income to get started.', action: '/transactions', category: 'setup' },
  { id: 'set_first_budget', day: 2, title: 'Create Your First Budget', description: 'Set a monthly budget for your top spending category.', action: '/budgets', category: 'setup' },
  { id: 'explore_dashboard', day: 3, title: 'Explore Your Dashboard', description: 'Check out your spending overview, trends, and insights.', action: '/dashboard', category: 'learn' },
  { id: 'set_first_goal', day: 4, title: 'Set a Financial Goal', description: 'Create a savings goal — emergency fund, vacation, or anything!', action: '/assistant', category: 'setup' },
  { id: 'try_ai_assistant', day: 5, title: 'Ask the AI Assistant', description: 'Ask "How much did I spend this month?" to see AI in action.', action: '/assistant', category: 'learn' },
  { id: 'add_recurring', day: 6, title: 'Add a Recurring Transaction', description: 'Set up your regular bills for automatic tracking.', action: '/recurring', category: 'setup' },
  { id: 'first_weekly_review', day: 7, title: 'Complete Your First Weekly Review', description: 'Review your first week of spending and celebrate progress.', action: '/dashboard', category: 'learn' },

  // Week 2 - Personalization & Education
  { id: 'check_forecast', day: 8, title: 'Check Your Spending Forecast', description: 'See what your AI predicts for next month.', action: '/assistant', category: 'learn' },
  { id: 'learn_budgeting', day: 9, title: 'Learn the 50/30/20 Rule', description: 'Take a quick lesson on popular budgeting strategies.', action: '/learn', category: 'learn' },
  { id: 'review_subscriptions', day: 10, title: 'Review Your Subscriptions', description: 'Ask the AI to detect and analyze your recurring subscriptions.', action: '/assistant', category: 'engage' },
  { id: 'set_budget_alerts', day: 11, title: 'Customize Budget Alerts', description: 'Set your preferred alert thresholds for each budget.', action: '/budgets', category: 'setup' },
  { id: 'explore_search', day: 12, title: 'Use Smart Search', description: 'Try searching for transactions by merchant or category.', action: '/search', category: 'learn' },
  { id: 'financial_health', day: 13, title: 'Check Your Financial Health', description: 'Ask the AI for your financial health score.', action: '/assistant', category: 'learn' },
  { id: 'second_weekly_review', day: 14, title: 'Week 2 Review', description: 'Review your second week and compare with week 1.', action: '/dashboard', category: 'learn' },

  // Week 3 - Engagement & Micro-Actions
  { id: 'start_challenge', day: 15, title: 'Start Your First Challenge', description: 'Try a 3-day no-spend challenge in a category.', action: '/challenges', category: 'engage' },
  { id: 'try_scenarios', day: 16, title: 'Run a What-If Scenario', description: 'Ask the AI "What if I reduce dining out by 30%?"', action: '/assistant', category: 'engage' },
  { id: 'setup_micro_savings', day: 17, title: 'Enable Micro-Savings', description: 'Set up round-up savings to grow your goal automatically.', action: '/settings', category: 'setup' },
  { id: 'check_benchmarks', day: 18, title: 'Compare to Benchmarks', description: 'See how your spending compares to similar profiles.', action: '/assistant', category: 'learn' },
  { id: 'emotional_checkin', day: 19, title: 'Emotional Check-In', description: 'Tell the AI how you feel about your finances. It listens!', action: '/assistant', category: 'engage' },
  { id: 'explore_debt', day: 20, title: 'Track Your Debts', description: 'If you have loans/EMIs, add them for payoff optimization.', action: '/debt', category: 'setup' },
  { id: 'third_weekly_review', day: 21, title: 'Week 3 Review', description: 'Your habits are forming! Review your third week.', action: '/dashboard', category: 'learn' },

  // Week 4 - Reflection & Expansion
  { id: 'investment_check', day: 22, title: 'Get Investment Suggestions', description: 'Ask the AI for personalized investment allocation ideas.', action: '/assistant', category: 'learn' },
  { id: 'invite_family', day: 23, title: 'Invite Your Family', description: 'Share budgets and goals with your partner or family.', action: '/family', category: 'expand' },
  { id: 'cost_optimization', day: 24, title: 'Get a Cost Optimization Plan', description: 'Ask the AI for a 4-week plan to reduce expenses.', action: '/assistant', category: 'engage' },
  { id: 'complete_quiz', day: 25, title: 'Take a Financial Quiz', description: 'Test your knowledge with a quick financial literacy quiz.', action: '/learn', category: 'learn' },
  { id: 'review_goals', day: 26, title: 'Review Your Goals', description: 'Check your goal progress and adjust if needed.', action: '/assistant', category: 'engage' },
  { id: 'explore_analytics', day: 27, title: 'Deep Dive Analytics', description: 'Explore your category trends and merchant patterns.', action: '/dashboard', category: 'learn' },
  { id: 'monthly_reflection', day: 28, title: 'Monthly Reflection', description: 'Complete your first monthly reflection session.', action: '/dashboard', category: 'learn' },
  { id: 'share_progress', day: 29, title: 'Celebrate Your Progress', description: 'You\'ve come far! Check your streak and badges.', action: '/dashboard', category: 'engage' },
  { id: 'set_next_month', day: 30, title: 'Plan Next Month', description: 'Set new budgets, goals, and challenges for the coming month.', action: '/budgets', category: 'expand' },
];

export const onboardingService = {
  /**
   * Get or create onboarding progress for a user
   */
  async getProgress(userId: string) {
    let progress = await prisma.onboardingProgress.findUnique({
      where: { userId },
    });

    if (!progress) {
      progress = await prisma.onboardingProgress.create({
        data: { userId },
      });
    }

    const completedSteps = (progress.completedSteps as string[]) || [];
    const currentDay = Math.min(
      Math.max(1, Math.ceil((Date.now() - progress.startedAt.getTime()) / (24 * 60 * 60 * 1000)) + 1),
      30
    );

    // Get available steps up to current day
    const availableSteps = ONBOARDING_STEPS.filter(s => s.day <= currentDay);
    const nextStep = availableSteps.find(s => !completedSteps.includes(s.id));

    return {
      currentDay,
      totalDays: 30,
      completedSteps,
      completedCount: completedSteps.length,
      totalSteps: ONBOARDING_STEPS.length,
      progressPercentage: Math.round((completedSteps.length / ONBOARDING_STEPS.length) * 100),
      nextStep: nextStep || null,
      availableSteps: availableSteps.map(s => ({
        ...s,
        completed: completedSteps.includes(s.id),
      })),
      isComplete: completedSteps.length >= ONBOARDING_STEPS.length,
    };
  },

  /**
   * Mark a step as completed
   */
  async completeStep(userId: string, stepId: string) {
    const progress = await prisma.onboardingProgress.findUnique({
      where: { userId },
    });

    if (!progress) {
      throw new Error('Onboarding progress not found');
    }

    const completedSteps = (progress.completedSteps as string[]) || [];
    if (completedSteps.includes(stepId)) {
      return this.getProgress(userId);
    }

    completedSteps.push(stepId);

    await prisma.onboardingProgress.update({
      where: { userId },
      data: { completedSteps },
    });

    return this.getProgress(userId);
  },

  /**
   * Skip onboarding entirely
   */
  async skipOnboarding(userId: string) {
    const allStepIds = ONBOARDING_STEPS.map(s => s.id);
    await prisma.onboardingProgress.upsert({
      where: { userId },
      create: { userId, completedSteps: allStepIds },
      update: { completedSteps: allStepIds },
    });
  },
};
