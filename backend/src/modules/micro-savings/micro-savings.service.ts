import { prisma } from '../../config/database.js';
import { notificationTriggers } from '../notifications/notifications.triggers.js';

export interface CreateMicroSavingsInput {
  type: 'round_up' | 'percentage' | 'fixed';
  roundTo?: number;
  percentage?: number;
  fixedAmount?: number;
  goalId?: string;
}

export const microSavingsService = {
  async getAll(userId: string) {
    return prisma.microSavingsRule.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  },

  async create(userId: string, input: CreateMicroSavingsInput) {
    return prisma.microSavingsRule.create({
      data: {
        userId,
        type: input.type,
        roundTo: input.roundTo,
        percentage: input.percentage,
        fixedAmount: input.fixedAmount,
        goalId: input.goalId,
      },
    });
  },

  async toggle(userId: string, id: string) {
    const rule = await prisma.microSavingsRule.findFirst({
      where: { id, userId },
    });
    if (!rule) return null;

    return prisma.microSavingsRule.update({
      where: { id },
      data: { isActive: !rule.isActive },
    });
  },

  async delete(userId: string, id: string) {
    return prisma.microSavingsRule.deleteMany({
      where: { id, userId },
    });
  },

  /**
   * Calculate micro-savings amount for a transaction.
   * Called after transaction creation.
   */
  async calculateAndApply(userId: string, transactionAmount: number) {
    const rules = await prisma.microSavingsRule.findMany({
      where: { userId, isActive: true },
    });

    let totalSaved = 0;

    for (const rule of rules) {
      let savings = 0;

      if (rule.type === 'round_up' && rule.roundTo) {
        const roundTo = rule.roundTo;
        const remainder = transactionAmount % roundTo;
        if (remainder > 0) {
          savings = roundTo - remainder;
        }
      } else if (rule.type === 'percentage' && rule.percentage) {
        savings = transactionAmount * (Number(rule.percentage) / 100);
      } else if (rule.type === 'fixed' && rule.fixedAmount) {
        savings = Number(rule.fixedAmount);
      }

      if (savings > 0) {
        savings = Math.round(savings * 100) / 100;
        totalSaved += savings;

        // Update rule total
        await prisma.microSavingsRule.update({
          where: { id: rule.id },
          data: { totalSaved: { increment: savings } },
        });

        // If linked to a goal, update goal progress and check milestones
        if (rule.goalId) {
          await prisma.financialGoal.updateMany({
            where: { id: rule.goalId, userId },
            data: { currentAmount: { increment: savings } },
          });

          // Check for milestone notifications
          const goal = await prisma.financialGoal.findFirst({
            where: { id: rule.goalId, userId },
          });
          if (goal) {
            const currentAmount = Number(goal.currentAmount);
            const targetAmount = Number(goal.targetAmount);
            const prevAmount = currentAmount - savings;
            const percentage = (currentAmount / targetAmount) * 100;
            const prevPercentage = (prevAmount / targetAmount) * 100;

            // Check each milestone threshold
            for (const milestone of [25, 50, 75, 100]) {
              if (percentage >= milestone && prevPercentage < milestone) {
                notificationTriggers.goalMilestone(userId, {
                  goalId: goal.id,
                  goalName: goal.name,
                  milestone,
                  currentAmount,
                  targetAmount,
                }).catch(() => {});
                break; // Only notify for the highest milestone crossed
              }
            }
          }
        }
      }
    }

    return { totalSaved, rulesApplied: rules.length };
  },

  /**
   * Get total savings across all rules
   */
  async getTotalSaved(userId: string) {
    const result = await prisma.microSavingsRule.aggregate({
      where: { userId },
      _sum: { totalSaved: true },
    });
    return Number(result._sum.totalSaved || 0);
  },
};
