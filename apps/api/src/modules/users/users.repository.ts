import { Injectable } from '@nestjs/common';
import { prisma } from '@money-tracker/db';

@Injectable()
export class UsersRepository {
  async findFinancialProfile(userId: string) {
    return prisma.userFinancialProfile.findUnique({
      where: { userId },
    });
  }

  async createFinancialProfile(userId: string, data: {
    monthlyIncome?: number;
    savingsGoal?: number;
    emergencyFundTarget?: number;
    preferredBudgetRule?: string;
    riskTolerance?: string;
    spendingPatterns?: any;
    preferences?: any;
    privacyMode?: boolean;
  }) {
    return prisma.userFinancialProfile.upsert({
      where: { userId },
      create: {
        userId,
        ...data,
      },
      update: data,
    });
  }

  async findOnboardingProgress(userId: string) {
    return prisma.onboardingProgress.findUnique({
      where: { userId },
    });
  }

  async createOnboardingProgress(userId: string, data: {
    currentDay?: number;
    completedSteps?: any;
  }) {
    return prisma.onboardingProgress.upsert({
      where: { userId },
      create: {
        userId,
        ...data,
      },
      update: data,
    });
  }
}
