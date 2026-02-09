import { Injectable, NotFoundException } from '@nestjs/common';
import { UsersRepository } from './users.repository.js';

@Injectable()
export class UsersService {
  constructor(private readonly repository: UsersRepository) {}

  async getProfile(userId: string) {
    const profile = await this.repository.findFinancialProfile(userId);
    if (!profile) {
      // Return default empty profile if not found
      return {
        monthlyIncome: null,
        savingsGoal: null,
        emergencyFundTarget: null,
        preferredBudgetRule: null,
        riskTolerance: null,
        spendingPatterns: null,
        preferences: null,
        privacyMode: false,
      };
    }
    return profile;
  }

  async updateProfile(userId: string, data: {
    monthlyIncome?: number;
    savingsGoal?: number;
    emergencyFundTarget?: number;
    preferredBudgetRule?: string;
    riskTolerance?: string;
    spendingPatterns?: any;
    preferences?: any;
    privacyMode?: boolean;
  }) {
    return this.repository.createFinancialProfile(userId, data);
  }

  async getOnboarding(userId: string) {
    const progress = await this.repository.findOnboardingProgress(userId);
    if (!progress) {
      // Return default onboarding progress if not found
      return {
        currentDay: 1,
        completedSteps: [],
      };
    }
    return progress;
  }

  async updateOnboarding(userId: string, data: {
    currentDay?: number;
    completedSteps?: any;
  }) {
    return this.repository.createOnboardingProgress(userId, data);
  }
}
