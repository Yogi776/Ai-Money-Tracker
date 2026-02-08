import { prisma } from '../../config/database.js';
import { logger } from '../../utils/logger.js';
import { AppError } from '../../utils/errors.js';

// Maximum number of streak restores allowed per month
const MAX_MONTHLY_RESTORES = 5;

// Milestone definitions for Snapchat-like streak display
const MILESTONES = [
  { days: 7, name: 'Week Warrior', icon: '🔥', special: false },
  { days: 30, name: 'Monthly Master', icon: '🏆', special: false },
  { days: 100, name: 'Century', icon: '💯', special: true },
  { days: 365, name: 'Year Master', icon: '🎖️', special: true },
  { days: 500, name: 'Legend', icon: '⭐', special: true },
  { days: 1000, name: 'Ultimate', icon: '👑', special: true },
];

// Helper to get milestone for a streak count
function getMilestone(streakDays: number) {
  // Find the highest milestone achieved
  const achieved = MILESTONES.filter((m) => streakDays >= m.days);
  if (achieved.length === 0) return null;
  
  const current = achieved[achieved.length - 1];
  const next = MILESTONES.find((m) => m.days > streakDays);
  
  return {
    current,
    next,
    daysToNext: next ? next.days - streakDays : null,
  };
}

// Helper to calculate minutes until streak expires (end of the calendar day)
// Returns total minutes remaining so the frontend can display hours + minutes
function calculateMinutesUntilExpiry(lastActivityDate: Date | null): number {
  if (!lastActivityDate) return 0;
  
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const lastActivity = new Date(lastActivityDate);
  lastActivity.setHours(0, 0, 0, 0);
  
  // If already logged today, streak is safe until end of tomorrow
  if (lastActivity.getTime() === today.getTime()) {
    const endOfTomorrow = new Date(today);
    endOfTomorrow.setDate(endOfTomorrow.getDate() + 2);
    endOfTomorrow.setHours(0, 0, 0, 0);
    return Math.max(0, Math.floor((endOfTomorrow.getTime() - now.getTime()) / (1000 * 60)));
  }
  
  // If last activity was yesterday, streak expires at end of today
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  
  if (lastActivity.getTime() === yesterday.getTime()) {
    const endOfToday = new Date(today);
    endOfToday.setDate(endOfToday.getDate() + 1);
    endOfToday.setHours(0, 0, 0, 0);
    return Math.max(0, Math.floor((endOfToday.getTime() - now.getTime()) / (1000 * 60)));
  }
  
  // Streak already expired
  return 0;
}

// Helper to check if streak can be restored (within 24 hours and monthly limit not reached)
function canRestoreStreak(streak: { 
  streakLostAt: Date | null; 
  previousStreak: number; 
  monthlyRestoresUsed: number;
}): boolean {
  if (!streak.streakLostAt || streak.previousStreak <= 0) return false;
  
  // Check monthly limit
  if (streak.monthlyRestoresUsed >= MAX_MONTHLY_RESTORES) return false;
  
  const now = new Date();
  const lostAt = new Date(streak.streakLostAt);
  const hoursSinceLost = (now.getTime() - lostAt.getTime()) / (1000 * 60 * 60);
  
  return hoursSinceLost <= 24;
}

// Badge definitions
const BADGE_DEFINITIONS = [
  {
    code: 'first_transaction',
    name: 'First Step',
    description: 'Record your first transaction',
    icon: '🎉',
    requirement: { type: 'transactions', value: 1 },
  },
  {
    code: 'streak_3',
    name: 'Getting Started',
    description: 'Maintain a 3-day streak',
    icon: '🔥',
    requirement: { type: 'streak', value: 3 },
  },
  {
    code: 'streak_7',
    name: 'Week Warrior',
    description: 'Maintain a 7-day streak',
    icon: '⚡',
    requirement: { type: 'streak', value: 7 },
  },
  {
    code: 'streak_30',
    name: 'Monthly Master',
    description: 'Maintain a 30-day streak',
    icon: '🏆',
    requirement: { type: 'streak', value: 30 },
  },
  {
    code: 'transactions_10',
    name: 'Tracker',
    description: 'Record 10 transactions',
    icon: '📊',
    requirement: { type: 'transactions', value: 10 },
  },
  {
    code: 'transactions_50',
    name: 'Dedicated',
    description: 'Record 50 transactions',
    icon: '📈',
    requirement: { type: 'transactions', value: 50 },
  },
  {
    code: 'transactions_100',
    name: 'Century Club',
    description: 'Record 100 transactions',
    icon: '💯',
    requirement: { type: 'transactions', value: 100 },
  },
  {
    code: 'budget_created',
    name: 'Budget Beginner',
    description: 'Create your first budget',
    icon: '💰',
    requirement: { type: 'budgets', value: 1 },
  },
];

export const gamificationService = {
  // Seed badges into database
  async seedBadges() {
    for (const badge of BADGE_DEFINITIONS) {
      await prisma.badge.upsert({
        where: { code: badge.code },
        update: {
          name: badge.name,
          description: badge.description,
          icon: badge.icon,
          requirement: badge.requirement,
        },
        create: {
          code: badge.code,
          name: badge.name,
          description: badge.description,
          icon: badge.icon,
          requirement: badge.requirement,
        },
      });
    }
    logger.info('Badges seeded successfully');
  },

  // Get or create user streak
  async getUserStreak(userId: string) {
    let streak = await prisma.userStreak.findUnique({
      where: { userId },
    });

    if (!streak) {
      streak = await prisma.userStreak.create({
        data: { userId },
      });
    }

    return streak;
  },

  // Update streak when user adds a transaction
  async updateStreak(userId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let streak = await this.getUserStreak(userId);
    const lastActivity = streak.lastActivityDate ? new Date(streak.lastActivityDate) : null;

    // Check if freeze was used for yesterday
    const freezeUsedAt = streak.streakFreezeUsedAt ? new Date(streak.streakFreezeUsedAt) : null;
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const freezeCoversYesterday = freezeUsedAt && freezeUsedAt.getTime() === yesterday.getTime();

    if (lastActivity) {
      lastActivity.setHours(0, 0, 0, 0);
      const diffDays = Math.floor((today.getTime() - lastActivity.getTime()) / (1000 * 60 * 60 * 24));

      if (diffDays === 0) {
        // Same day, just increment transactions
        streak = await prisma.userStreak.update({
          where: { userId },
          data: {
            totalTransactions: { increment: 1 },
            // Clear restore data since streak is active
            streakLostAt: null,
            previousStreak: 0,
          },
        });
      } else if (diffDays === 1 || (diffDays === 2 && freezeCoversYesterday)) {
        // Next day (or day after freeze), increment streak
        const newStreak = streak.currentStreak + 1;
        streak = await prisma.userStreak.update({
          where: { userId },
          data: {
            currentStreak: newStreak,
            longestStreak: Math.max(newStreak, streak.longestStreak),
            lastActivityDate: today,
            totalTransactions: { increment: 1 },
            streakLostAt: null,
            previousStreak: 0,
          },
        });
      } else {
        // Streak broken - save previous streak for potential restore
        streak = await prisma.userStreak.update({
          where: { userId },
          data: {
            previousStreak: streak.currentStreak,
            streakLostAt: new Date(),
            currentStreak: 1,
            lastActivityDate: today,
            totalTransactions: { increment: 1 },
          },
        });
        logger.info(`User ${userId} lost streak of ${streak.previousStreak} days`);
      }
    } else {
      // First activity
      streak = await prisma.userStreak.update({
        where: { userId },
        data: {
          currentStreak: 1,
          longestStreak: 1,
          lastActivityDate: today,
          totalTransactions: { increment: 1 },
        },
      });
    }

    // Check for new badges
    await this.checkAndAwardBadges(userId);

    return streak;
  },

  // Check and award badges
  // OPTIMIZED: Parallelize all queries using Promise.all
  async checkAndAwardBadges(userId: string) {
    // Run all queries in parallel for better performance
    const [streak, badges, userBadges, budgetCount] = await Promise.all([
      this.getUserStreak(userId),
      prisma.badge.findMany(),
      prisma.userBadge.findMany({
        where: { userId },
        select: { badgeId: true },
      }),
      prisma.categoryBudget.count({
        where: { userId },
      }),
    ]);
    const earnedBadgeIds = new Set(userBadges.map((ub) => ub.badgeId));

    const newBadges: string[] = [];

    for (const badge of badges) {
      if (earnedBadgeIds.has(badge.id)) continue;

      const req = badge.requirement as { type: string; value: number };
      let earned = false;

      switch (req.type) {
        case 'streak':
          earned = streak.currentStreak >= req.value || streak.longestStreak >= req.value;
          break;
        case 'transactions':
          earned = streak.totalTransactions >= req.value;
          break;
        case 'budgets':
          earned = budgetCount >= req.value;
          break;
      }

      if (earned) {
        await prisma.userBadge.create({
          data: { userId, badgeId: badge.id },
        });
        newBadges.push(badge.name);
      }
    }

    if (newBadges.length > 0) {
      logger.info(`User ${userId} earned badges: ${newBadges.join(', ')}`);
    }

    return newBadges;
  },

  // Get user's earned badges
  async getUserBadges(userId: string) {
    const userBadges = await prisma.userBadge.findMany({
      where: { userId },
      include: { badge: true },
      orderBy: { earnedAt: 'desc' },
    });
    return userBadges;
  },

  // Get all available badges
  async getAllBadges() {
    return prisma.badge.findMany({
      orderBy: { createdAt: 'asc' },
    });
  },

  // Get gamification stats for dashboard
  // OPTIMIZED: Parallelize all queries using Promise.all
  async getStats(userId: string) {
    const [streak, userBadges, allBadges] = await Promise.all([
      this.getUserStreak(userId),
      this.getUserBadges(userId),
      this.getAllBadges(),
    ]);

    return {
      streak,
      earnedBadges: userBadges,
      totalBadges: allBadges.length,
      earnedCount: userBadges.length,
    };
  },

  // Get full streak status with expiry warning and milestones
  // OPTIMIZED: Parallelize freeze/restore checks (saves ~200ms)
  async getStreakStatus(userId: string) {
    // Check and reset weekly freeze + monthly restores in parallel
    await Promise.all([
      this.checkAndResetWeeklyFreeze(userId),
      this.checkAndResetMonthlyRestores(userId),
    ]);
    
    // Get streak data after potential resets
    const updatedStreak = await this.getUserStreak(userId);
    
    const minutesUntilExpiry = calculateMinutesUntilExpiry(updatedStreak.lastActivityDate);
    const hoursUntilExpiry = Math.floor(minutesUntilExpiry / 60);
    const isExpiring = minutesUntilExpiry > 0 && hoursUntilExpiry < 24;
    const hasExpired = minutesUntilExpiry === 0 && updatedStreak.currentStreak > 0;
    const milestone = getMilestone(updatedStreak.currentStreak);
    const canRestore = canRestoreStreak(updatedStreak);
    const monthlyRestoresRemaining = MAX_MONTHLY_RESTORES - updatedStreak.monthlyRestoresUsed;
    
    return {
      ...updatedStreak,
      hoursUntilExpiry,
      minutesUntilExpiry: minutesUntilExpiry % 60,
      isExpiring,
      hasExpired,
      milestone,
      canRestore,
      canUseFreeze: updatedStreak.streakFreezeAvailable > 0 && updatedStreak.currentStreak > 0,
      allMilestones: MILESTONES,
      monthlyRestoresRemaining,
      maxMonthlyRestores: MAX_MONTHLY_RESTORES,
    };
  },

  // Use streak freeze to protect streak for one day
  async useStreakFreeze(userId: string) {
    const streak = await this.getUserStreak(userId);
    
    if (streak.streakFreezeAvailable <= 0) {
      throw AppError.badRequest('No streak freeze available. You get 1 free freeze per week.');
    }
    
    if (streak.currentStreak === 0) {
      throw AppError.badRequest('No active streak to protect.');
    }
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Check if freeze was already used today
    if (streak.streakFreezeUsedAt) {
      const freezeDate = new Date(streak.streakFreezeUsedAt);
      freezeDate.setHours(0, 0, 0, 0);
      if (freezeDate.getTime() === today.getTime()) {
        throw AppError.badRequest('Streak freeze already used today.');
      }
    }
    
    const updatedStreak = await prisma.userStreak.update({
      where: { userId },
      data: {
        streakFreezeAvailable: { decrement: 1 },
        streakFreezeUsedAt: today,
      },
    });
    
    logger.info(`User ${userId} used streak freeze. ${updatedStreak.streakFreezeAvailable} remaining.`);
    
    return {
      success: true,
      message: 'Streak freeze activated! Your streak is protected for today.',
      freezesRemaining: updatedStreak.streakFreezeAvailable,
    };
  },

  // Restore a lost streak (within 24 hours, max 5 per month)
  async restoreStreak(userId: string) {
    // Check and reset monthly restores first
    await this.checkAndResetMonthlyRestores(userId);
    
    const streak = await this.getUserStreak(userId);
    
    // Check if restore is allowed (within 24 hours and monthly limit not reached)
    if (!streak.streakLostAt || streak.previousStreak <= 0) {
      throw AppError.badRequest('No streak to restore.');
    }
    
    const now = new Date();
    const lostAt = new Date(streak.streakLostAt);
    const hoursSinceLost = (now.getTime() - lostAt.getTime()) / (1000 * 60 * 60);
    
    if (hoursSinceLost > 24) {
      throw AppError.badRequest('Streak cannot be restored. Must be within 24 hours of losing it.');
    }
    
    if (streak.monthlyRestoresUsed >= MAX_MONTHLY_RESTORES) {
      throw AppError.badRequest(`Monthly restore limit reached. You can restore up to ${MAX_MONTHLY_RESTORES} times per month.`);
    }
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const restoredStreak = await prisma.userStreak.update({
      where: { userId },
      data: {
        currentStreak: streak.previousStreak,
        longestStreak: Math.max(streak.previousStreak, streak.longestStreak),
        lastActivityDate: today,
        previousStreak: 0,
        streakLostAt: null,
        restoredCount: { increment: 1 },
        monthlyRestoresUsed: { increment: 1 },
      },
    });
    
    const restoresRemaining = MAX_MONTHLY_RESTORES - restoredStreak.monthlyRestoresUsed;
    logger.info(`User ${userId} restored streak to ${restoredStreak.currentStreak} days. ${restoresRemaining} restores remaining this month.`);
    
    return {
      success: true,
      message: `Streak restored to ${restoredStreak.currentStreak} days!`,
      streak: restoredStreak,
      monthlyRestoresRemaining: restoresRemaining,
    };
  },

  // Check and reset weekly freeze (called on getStreakStatus)
  async checkAndResetWeeklyFreeze(userId: string) {
    const streak = await prisma.userStreak.findUnique({
      where: { userId },
    });
    
    if (!streak) return;
    
    const now = new Date();
    const lastReset = streak.lastFreezeResetAt ? new Date(streak.lastFreezeResetAt) : null;
    
    // Reset freeze once per week (every Monday)
    const shouldReset = !lastReset || (now.getTime() - lastReset.getTime()) >= 7 * 24 * 60 * 60 * 1000;
    
    if (shouldReset && streak.streakFreezeAvailable < 1) {
      await prisma.userStreak.update({
        where: { userId },
        data: {
          streakFreezeAvailable: 1,
          lastFreezeResetAt: now,
        },
      });
      logger.info(`User ${userId} weekly freeze reset.`);
    } else if (shouldReset && !lastReset) {
      // Just update the reset timestamp if no prior reset
      await prisma.userStreak.update({
        where: { userId },
        data: {
          lastFreezeResetAt: now,
        },
      });
    }
  },

  // Check and reset monthly restores (called on getStreakStatus and restoreStreak)
  async checkAndResetMonthlyRestores(userId: string) {
    const streak = await prisma.userStreak.findUnique({
      where: { userId },
    });
    
    if (!streak) return;
    
    const now = new Date();
    const currentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastReset = streak.monthlyRestoreResetAt ? new Date(streak.monthlyRestoreResetAt) : null;
    
    // Check if we're in a new month
    const shouldReset = !lastReset || lastReset.getTime() < currentMonth.getTime();
    
    if (shouldReset) {
      await prisma.userStreak.update({
        where: { userId },
        data: {
          monthlyRestoresUsed: 0,
          monthlyRestoreResetAt: currentMonth,
        },
      });
      logger.info(`User ${userId} monthly restores reset for ${currentMonth.toISOString().slice(0, 7)}.`);
    }
  },
};
