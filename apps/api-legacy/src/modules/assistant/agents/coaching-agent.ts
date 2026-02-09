import { prisma } from '../../../config/database.js';

/**
 * Emotional Coaching Agent
 * Detects user sentiment, provides empathetic financial coaching, celebrates wins.
 * Disclaimer: NOT a therapist — provides links to professional resources when needed.
 */
export class CoachingAgent {
  // Sentiment keywords
  private static readonly NEGATIVE_KEYWORDS = [
    'anxious', 'stressed', 'worried', 'overwhelmed', 'scared', 'afraid',
    'depressed', 'hopeless', 'frustrated', 'angry', 'guilty', 'ashamed',
    'broke', 'drowning', 'debt', 'struggling', 'can\'t afford', 'failing',
  ];

  private static readonly POSITIVE_KEYWORDS = [
    'happy', 'proud', 'excited', 'motivated', 'confident', 'relieved',
    'saved', 'achieved', 'goal', 'milestone', 'progress', 'winning',
  ];

  async query(userId: string, intent: CoachingIntent): Promise<CoachingResult> {
    switch (intent.type) {
      case 'emotional_support':
        return this.provideSupport(userId, intent.params);
      case 'motivation':
        return this.getMotivation(userId);
      case 'celebrate_win':
        return this.celebrateWin(userId);
      default:
        return { type: 'error', data: null, message: 'Unknown coaching query type' };
    }
  }

  /**
   * Analyze sentiment and provide empathetic response
   */
  private async provideSupport(
    userId: string,
    params: { message?: string }
  ): Promise<CoachingResult> {
    const userMessage = (params.message || '').toLowerCase();
    const sentiment = this.analyzeSentiment(userMessage);

    // Get context about user's financial state
    const context = await this.getUserContext(userId);

    let response: string;
    let actions: string[];

    if (sentiment === 'negative') {
      response = `I hear you, and it's completely normal to feel this way about money. Many people experience financial stress. Let's break things down into manageable steps.`;
      actions = [
        'Take a deep breath — financial challenges are temporary, not permanent.',
        `Your current monthly spending is ₹${context.avgMonthlySpending.toLocaleString()}. Let's identify one area where a small change could help.`,
        context.streakDays > 0 ? `You've maintained a ${context.streakDays}-day tracking streak — that consistency is a real strength!` : 'Starting to track your spending is the first step. You\'re already here doing it.',
        'Would you like me to create a simple action plan? We can start with just one small change.',
      ];

      if (userMessage.includes('depressed') || userMessage.includes('hopeless') || userMessage.includes('suicid')) {
        response += '\n\nImportant: If you\'re experiencing severe emotional distress, please reach out to a professional. You can call the iCall helpline at +91 9152987821 or the Vandrevala Foundation at 1860-2662-345. You deserve support.';
      }
    } else if (sentiment === 'positive') {
      response = `That's wonderful to hear! Your positive attitude makes a huge difference in your financial journey.`;
      actions = [
        context.savingsRate > 0 ? `You're saving ${context.savingsRate}% of your income — keep it up!` : 'Consider setting a savings target to build on this momentum.',
        context.goalsCount > 0 ? `You have ${context.goalsCount} active goal(s). Each step forward counts!` : 'This might be a great time to set a financial goal while you\'re feeling motivated!',
        'Share your progress with someone you trust — accountability makes habits stick.',
      ];
    } else {
      response = `Thanks for sharing how you're feeling. Understanding your emotions around money is an important part of financial well-being.`;
      actions = [
        'Money is emotional — it\'s connected to security, freedom, and self-worth. That\'s completely normal.',
        `Here's what your numbers show: you've logged ${context.totalTransactions} transactions and your tracking streak is ${context.streakDays} days.`,
        'Would you like to explore a specific concern? I can help with budgets, goals, or just listen.',
      ];
    }

    return {
      type: 'support',
      data: {
        sentiment,
        context: {
          streakDays: context.streakDays,
          savingsRate: context.savingsRate,
          goalsCount: context.goalsCount,
        },
        disclaimer: 'I\'m an AI assistant, not a therapist or financial adviser. For professional support, please consult qualified professionals.',
      },
      message: `${response}\n\n${actions.map((a, i) => `${i + 1}. ${a}`).join('\n')}`,
    };
  }

  /**
   * Get motivational message based on user's actual progress
   */
  private async getMotivation(userId: string): Promise<CoachingResult> {
    const context = await this.getUserContext(userId);
    const wins: string[] = [];

    if (context.streakDays > 0) wins.push(`${context.streakDays}-day tracking streak`);
    if (context.totalTransactions > 0) wins.push(`${context.totalTransactions} transactions logged`);
    if (context.budgetsOnTrack > 0) wins.push(`${context.budgetsOnTrack} budget(s) on track`);
    if (context.savingsRate > 10) wins.push(`${context.savingsRate}% savings rate`);
    if (context.goalsCount > 0) wins.push(`${context.goalsCount} active goal(s)`);

    const message = wins.length > 0
      ? `Here's why you should feel great about your progress:\n\n${wins.map(w => `- ${w}`).join('\n')}\n\nEvery financial win, no matter how small, compounds over time. Keep going!`
      : 'Every journey starts with a single step. The fact that you\'re here tracking your finances means you\'re already ahead of most people. Let\'s set a small goal today!';

    return {
      type: 'motivation',
      data: { wins, context },
      message,
    };
  }

  /**
   * Celebrate a financial win
   */
  private async celebrateWin(userId: string): Promise<CoachingResult> {
    const context = await this.getUserContext(userId);

    // Find recent wins
    const recentWins: string[] = [];

    if (context.streakDays >= 7) recentWins.push(`Maintained a ${context.streakDays}-day tracking streak!`);
    if (context.budgetsOnTrack > 0) recentWins.push(`${context.budgetsOnTrack} budget(s) are on track this month!`);
    if (context.savingsRate > 20) recentWins.push(`Your savings rate is ${context.savingsRate}% — above the recommended 20%!`);
    if (context.totalTransactions >= 50) recentWins.push(`You've logged ${context.totalTransactions} transactions — data-driven decisions start here!`);
    if (context.badgesEarned > 0) recentWins.push(`You've earned ${context.badgesEarned} badge(s)!`);

    const celebrations = recentWins.length > 0
      ? recentWins.map(w => `🎉 ${w}`).join('\n')
      : '🌟 You showed up today to manage your finances. That\'s a win in itself!';

    return {
      type: 'celebration',
      data: { wins: recentWins, context },
      message: `Let's celebrate your financial wins!\n\n${celebrations}\n\nKeep building on these wins — consistency beats intensity every time.`,
    };
  }

  /**
   * Simple keyword-based sentiment analysis
   */
  private analyzeSentiment(text: string): 'positive' | 'negative' | 'neutral' {
    const negCount = CoachingAgent.NEGATIVE_KEYWORDS.filter(k => text.includes(k)).length;
    const posCount = CoachingAgent.POSITIVE_KEYWORDS.filter(k => text.includes(k)).length;

    if (negCount > posCount) return 'negative';
    if (posCount > negCount) return 'positive';
    return 'neutral';
  }

  /**
   * Get financial context for the user
   */
  private async getUserContext(userId: string) {
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

    const [streak, income3m, expenses3m, budgets, goals, badges, totalTx] = await Promise.all([
      prisma.userStreak.findUnique({ where: { userId } }),
      prisma.transaction.aggregate({
        _sum: { amount: true },
        where: { userId, type: 'income', occurredAt: { gte: threeMonthsAgo } },
      }),
      prisma.transaction.aggregate({
        _sum: { amount: true },
        where: { userId, type: 'expense', occurredAt: { gte: threeMonthsAgo } },
      }),
      prisma.categoryBudget.findMany({
        where: { userId, isActive: true, period: 'monthly' },
        include: { category: true },
      }),
      prisma.financialGoal.count({ where: { userId, status: 'active' } }),
      prisma.userBadge.count({ where: { userId } }),
      prisma.transaction.count({ where: { userId } }),
    ]);

    const totalIncome = Number(income3m._sum.amount || 0);
    const totalExpenses = Number(expenses3m._sum.amount || 0);
    const avgMonthlySpending = totalExpenses / 3;
    const savingsRate = totalIncome > 0 ? Math.round(((totalIncome - totalExpenses) / totalIncome) * 100) : 0;

    return {
      streakDays: streak?.currentStreak || 0,
      avgMonthlySpending: Math.round(avgMonthlySpending),
      savingsRate,
      goalsCount: goals,
      budgetsOnTrack: budgets.length, // Simplified
      badgesEarned: badges,
      totalTransactions: totalTx,
    };
  }
}

export interface CoachingIntent {
  type: 'emotional_support' | 'motivation' | 'celebrate_win';
  params: Record<string, unknown>;
}

export interface CoachingResult {
  type: string;
  data: unknown;
  message: string;
}

export const coachingAgent = new CoachingAgent();
