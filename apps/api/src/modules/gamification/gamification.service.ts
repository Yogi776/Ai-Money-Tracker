import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { GamificationRepository } from './gamification.repository.js';

@Injectable()
export class GamificationService {
  constructor(private readonly repository: GamificationRepository) {}

  async getStreak(userId: string) {
    let streak = await this.repository.findUserStreak(userId);
    if (!streak) {
      streak = await this.repository.createUserStreak(userId);
    }
    return streak;
  }

  async getBadges(userId: string) {
    const userBadges = await this.repository.findUserBadges(userId);
    const allBadges = await this.repository.findAllBadges();

    return {
      earned: userBadges,
      available: allBadges.filter(
        (badge) => !userBadges.some((ub) => ub.badgeId === badge.id),
      ),
    };
  }

  async useStreakFreeze(userId: string) {
    const streak = await this.getStreak(userId);

    if (streak.streakFreezeAvailable <= 0) {
      throw new BadRequestException('No streak freeze available');
    }

    // Check if freeze was already used this week
    const now = new Date();
    const lastFreezeReset = streak.lastFreezeResetAt;
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    if (lastFreezeReset && lastFreezeReset > oneWeekAgo) {
      throw new BadRequestException('Streak freeze already used this week');
    }

    return this.repository.updateUserStreak(userId, {
      streakFreezeAvailable: streak.streakFreezeAvailable - 1,
      streakFreezeUsedAt: now,
      lastFreezeResetAt: now,
    });
  }

  async restoreStreak(userId: string) {
    const streak = await this.getStreak(userId);

    if (!streak.streakLostAt) {
      throw new BadRequestException('No lost streak to restore');
    }

    // Check if within 24 hours
    const now = new Date();
    const hoursSinceLoss =
      (now.getTime() - streak.streakLostAt.getTime()) / (1000 * 60 * 60);

    if (hoursSinceLoss > 24) {
      throw new BadRequestException('Restore window expired (24 hours)');
    }

    // Check monthly restore limit
    const monthlyReset = streak.monthlyRestoreResetAt;
    const isNewMonth = !monthlyReset || monthlyReset.getMonth() !== now.getMonth();

    if (isNewMonth) {
      // Reset monthly count
      return this.repository.updateUserStreak(userId, {
        currentStreak: streak.previousStreak,
        streakLostAt: undefined,
        restoredCount: streak.restoredCount + 1,
        monthlyRestoresUsed: 1,
        monthlyRestoreResetAt: now,
      });
    }

    if (streak.monthlyRestoresUsed >= 5) {
      throw new BadRequestException('Monthly restore limit reached (5 per month)');
    }

    return this.repository.updateUserStreak(userId, {
      currentStreak: streak.previousStreak,
      streakLostAt: undefined,
      restoredCount: streak.restoredCount + 1,
      monthlyRestoresUsed: streak.monthlyRestoresUsed + 1,
    });
  }
}
