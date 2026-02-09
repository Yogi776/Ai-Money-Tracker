import { Injectable } from '@nestjs/common';
import { prisma } from '@money-tracker/db';

@Injectable()
export class GamificationRepository {
  async findUserStreak(userId: string) {
    return prisma.userStreak.findUnique({
      where: { userId },
    });
  }

  async createUserStreak(userId: string) {
    return prisma.userStreak.create({
      data: {
        userId,
        currentStreak: 0,
        longestStreak: 0,
        totalTransactions: 0,
      },
    });
  }

  async updateUserStreak(userId: string, data: {
    currentStreak?: number;
    longestStreak?: number;
    lastActivityDate?: Date;
    totalTransactions?: number;
    streakFreezeAvailable?: number;
    streakFreezeUsedAt?: Date;
    lastFreezeResetAt?: Date;
    streakLostAt?: Date;
    previousStreak?: number;
    restoredCount?: number;
    monthlyRestoresUsed?: number;
    monthlyRestoreResetAt?: Date;
  }) {
    return prisma.userStreak.update({
      where: { userId },
      data,
    });
  }

  async upsertUserStreak(userId: string, data: {
    currentStreak?: number;
    longestStreak?: number;
    lastActivityDate?: Date;
    totalTransactions?: number;
  }) {
    return prisma.userStreak.upsert({
      where: { userId },
      create: {
        userId,
        currentStreak: data.currentStreak ?? 0,
        longestStreak: data.longestStreak ?? 0,
        lastActivityDate: data.lastActivityDate,
        totalTransactions: data.totalTransactions ?? 0,
      },
      update: data,
    });
  }

  async findAllBadges() {
    return prisma.badge.findMany({
      orderBy: { createdAt: 'asc' },
    });
  }

  async findUserBadges(userId: string) {
    return prisma.userBadge.findMany({
      where: { userId },
      include: {
        badge: true,
      },
      orderBy: { earnedAt: 'desc' },
    });
  }

  async createUserBadge(userId: string, badgeId: string) {
    return prisma.userBadge.create({
      data: {
        userId,
        badgeId,
      },
      include: {
        badge: true,
      },
    });
  }
}
