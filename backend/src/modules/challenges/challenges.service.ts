import { prisma } from '../../config/database.js';
import { notificationTriggers } from '../notifications/notifications.triggers.js';

export interface CreateChallengeInput {
  type: string;
  title: string;
  description?: string;
  targetAmount?: number;
  categoryId?: string;
  startDate: string;
  endDate: string;
}

export const challengesService = {
  async getAll(userId: string, status?: string) {
    const where: { userId: string; status?: string } = { userId };
    if (status) where.status = status;

    return prisma.challenge.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  },

  async getById(userId: string, id: string) {
    return prisma.challenge.findFirst({
      where: { id, userId },
    });
  },

  async create(userId: string, input: CreateChallengeInput) {
    return prisma.challenge.create({
      data: {
        userId,
        type: input.type,
        title: input.title,
        description: input.description,
        targetAmount: input.targetAmount,
        categoryId: input.categoryId,
        startDate: new Date(input.startDate),
        endDate: new Date(input.endDate),
      },
    });
  },

  async cancel(userId: string, id: string) {
    return prisma.challenge.updateMany({
      where: { id, userId, status: 'active' },
      data: { status: 'cancelled' },
    });
  },

  /**
   * Evaluate all active challenges for a user.
   * Called on transaction creation or periodically.
   */
  async evaluateChallenges(userId: string) {
    const activeChallenges = await prisma.challenge.findMany({
      where: { userId, status: 'active' },
    });

    const now = new Date();
    const results: Array<{ id: string; status: string; progress: number }> = [];

    for (const challenge of activeChallenges) {
      const start = new Date(challenge.startDate);
      const end = new Date(challenge.endDate);

      // Check if challenge has expired
      if (now > end) {
        const finalProgress = Number(challenge.progress);
        const newStatus = finalProgress >= 100 ? 'completed' : 'failed';

        await prisma.challenge.update({
          where: { id: challenge.id },
          data: { status: newStatus, progress: finalProgress },
        });

        notificationTriggers.challengeUpdate(userId, {
          challengeId: challenge.id,
          title: challenge.title,
          status: newStatus,
          progress: finalProgress,
        });

        results.push({ id: challenge.id, status: newStatus, progress: finalProgress });
        continue;
      }

      // Calculate progress based on type
      let progress = 0;
      if (challenge.type === 'no_spend' && challenge.categoryId) {
        // Count days with no spending in category during challenge period
        const spending = await prisma.transaction.count({
          where: {
            userId,
            categoryId: challenge.categoryId,
            type: 'expense',
            occurredAt: { gte: start, lte: now < end ? now : end },
          },
        });
        const totalDays = Math.ceil((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
        const daysPassed = Math.ceil((now.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
        progress = spending === 0 ? Math.min(100, Math.round((daysPassed / totalDays) * 100)) : Math.max(0, Math.round(((daysPassed - spending) / totalDays) * 100));
      } else if (challenge.type === 'reduce_category' && challenge.categoryId && challenge.targetAmount) {
        // Check spending in category vs target
        const result = await prisma.transaction.aggregate({
          _sum: { amount: true },
          where: {
            userId,
            categoryId: challenge.categoryId,
            type: 'expense',
            occurredAt: { gte: start, lte: now < end ? now : end },
          },
        });
        const spent = Number(result._sum.amount || 0);
        const target = Number(challenge.targetAmount);
        progress = spent <= target ? 100 : Math.max(0, Math.round((1 - (spent - target) / target) * 100));
      } else if (challenge.type === 'savings_boost' && challenge.targetAmount) {
        // Check savings (income - expenses) during challenge period
        const [income, expenses] = await Promise.all([
          prisma.transaction.aggregate({
            _sum: { amount: true },
            where: { userId, type: 'income', occurredAt: { gte: start, lte: now < end ? now : end } },
          }),
          prisma.transaction.aggregate({
            _sum: { amount: true },
            where: { userId, type: 'expense', occurredAt: { gte: start, lte: now < end ? now : end } },
          }),
        ]);
        const savings = Number(income._sum.amount || 0) - Number(expenses._sum.amount || 0);
        const target = Number(challenge.targetAmount);
        progress = Math.min(100, Math.max(0, Math.round((savings / target) * 100)));
      }

      // Update progress
      await prisma.challenge.update({
        where: { id: challenge.id },
        data: { progress },
      });

      // Check if newly completed
      if (progress >= 100 && Number(challenge.progress) < 100) {
        await prisma.challenge.update({
          where: { id: challenge.id },
          data: { status: 'completed', progress: 100 },
        });
        notificationTriggers.challengeUpdate(userId, {
          challengeId: challenge.id,
          title: challenge.title,
          status: 'completed',
          progress: 100,
        });
      }

      results.push({ id: challenge.id, status: 'active', progress });
    }

    return results;
  },

  /**
   * Get suggested challenges based on spending patterns
   */
  async getSuggestions(userId: string) {
    // Get top spending categories from last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const topCategories = await prisma.transaction.groupBy({
      by: ['categoryId'],
      where: { userId, type: 'expense', occurredAt: { gte: thirtyDaysAgo } },
      _sum: { amount: true },
      orderBy: { _sum: { amount: 'desc' } },
      take: 3,
    });

    const categories = await prisma.category.findMany({
      where: { id: { in: topCategories.map(c => c.categoryId) } },
    });

    return topCategories.map((tc) => {
      const cat = categories.find(c => c.id === tc.categoryId);
      const monthlySpend = Number(tc._sum.amount || 0);
      return {
        type: 'reduce_category',
        title: `Reduce ${cat?.name || 'spending'} by 20%`,
        description: `You spent ₹${monthlySpend.toLocaleString()} on ${cat?.name} last month. Try spending 20% less.`,
        categoryId: tc.categoryId,
        targetAmount: Math.round(monthlySpend * 0.8),
        suggestedDays: 30,
      };
    });
  },
};
