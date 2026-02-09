import { Injectable, NotFoundException } from '@nestjs/common';
import { BudgetsRepository } from './budgets.repository.js';
import { CreateBudgetDto, UpdateBudgetDto } from '@money-tracker/contracts';

@Injectable()
export class BudgetsService {
  constructor(private readonly repository: BudgetsRepository) {}

  async findAll(userId: string) {
    return this.repository.findAll(userId);
  }

  async findOne(userId: string, id: string) {
    const budget = await this.repository.findOne(userId, id);
    if (!budget) {
      throw new NotFoundException(`Budget with ID ${id} not found`);
    }
    return budget;
  }

  async create(userId: string, data: CreateBudgetDto) {
    return this.repository.create(userId, data);
  }

  async update(userId: string, id: string, data: UpdateBudgetDto) {
    await this.findOne(userId, id); // Ensure exists
    return this.repository.update(userId, id, data);
  }

  async remove(userId: string, id: string) {
    await this.findOne(userId, id); // Ensure exists
    return this.repository.remove(userId, id);
  }

  async getStatus(userId: string, id: string) {
    const budget = await this.findOne(userId, id);

    // Calculate period start/end based on budget period
    const now = new Date();
    let periodStart: Date;
    let periodEnd: Date = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    switch (budget.period) {
      case 'weekly': {
        const dayOfWeek = now.getDay();
        const diff = now.getDate() - dayOfWeek;
        periodStart = new Date(now.getFullYear(), now.getMonth(), diff);
        periodEnd = new Date(now.getFullYear(), now.getMonth(), diff + 6);
        break;
      }
      case 'monthly': {
        periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
        periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        break;
      }
      case 'quarterly': {
        const quarter = Math.floor(now.getMonth() / 3);
        periodStart = new Date(now.getFullYear(), quarter * 3, 1);
        periodEnd = new Date(now.getFullYear(), (quarter + 1) * 3, 0);
        break;
      }
      case 'yearly': {
        periodStart = new Date(now.getFullYear(), 0, 1);
        periodEnd = new Date(now.getFullYear(), 11, 31);
        break;
      }
    }

    const spending = await this.repository.getSpendingForPeriod(
      userId,
      budget.categoryId,
      periodStart,
      periodEnd,
    );

    const spendingAmount = Number(spending);
    const limit = Number(budget.amountLimit);
    const percentage = limit > 0 ? (spendingAmount / limit) * 100 : 0;
    const remaining = limit - spendingAmount;
    const isOverBudget = spendingAmount > limit;

    return {
      budget,
      period: {
        start: periodStart,
        end: periodEnd,
      },
      spending: spendingAmount,
      limit,
      remaining,
      percentage: Math.round(percentage * 100) / 100,
      isOverBudget,
    };
  }
}
