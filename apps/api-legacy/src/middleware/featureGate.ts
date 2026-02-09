import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/database.js';
import { AppError } from '../utils/errors.js';

type Tier = 'free' | 'pro' | 'premium';

const TIER_HIERARCHY: Record<Tier, number> = {
  free: 0,
  pro: 1,
  premium: 2,
};

/**
 * Feature gating middleware factory.
 * Usage: router.get('/some-route', requireTier('pro'), handler)
 */
export function requireTier(minimumTier: Tier) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        return next(AppError.unauthorized('Authentication required'));
      }

      const userPlan = await prisma.userPlan.findUnique({
        where: { userId },
      });

      const currentTier = (userPlan?.tier || 'free') as Tier;

      // Check if plan has expired
      if (userPlan?.expiresAt && new Date(userPlan.expiresAt) < new Date()) {
        // Plan expired, treat as free
        if (TIER_HIERARCHY['free'] < TIER_HIERARCHY[minimumTier]) {
          return next(AppError.forbidden(
            `This feature requires a ${minimumTier} plan. Your plan has expired. Please upgrade to continue using this feature.`
          ));
        }
        return next();
      }

      if (TIER_HIERARCHY[currentTier] < TIER_HIERARCHY[minimumTier]) {
        return next(AppError.forbidden(
          `This feature requires a ${minimumTier} plan. You are currently on the ${currentTier} plan. Upgrade to unlock this feature.`
        ));
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Limits based on user tier
 */
export const TIER_LIMITS = {
  free: {
    aiQueriesPerMonth: 20,
    forecastMonths: 1,
    activeChallenges: 1,
    familyMembers: 0,
    agents: ['data_analyst', 'finance_assistant', 'cost_saving', 'advisor'],
  },
  pro: {
    aiQueriesPerMonth: 200,
    forecastMonths: 6,
    activeChallenges: 5,
    familyMembers: 0,
    agents: 'all',
  },
  premium: {
    aiQueriesPerMonth: Infinity,
    forecastMonths: 12,
    activeChallenges: Infinity,
    familyMembers: 4,
    agents: 'all',
  },
} as const;

/**
 * Get user's current tier
 */
export async function getUserTier(userId: string): Promise<Tier> {
  const plan = await prisma.userPlan.findUnique({ where: { userId } });
  if (!plan) return 'free';
  if (plan.expiresAt && new Date(plan.expiresAt) < new Date()) return 'free';
  return plan.tier as Tier;
}
