import { Injectable } from '@nestjs/common';
import { prisma } from '@money-tracker/db';
import { CreateBudgetDto, UpdateBudgetDto } from '@money-tracker/contracts';

@Injectable()
export class BudgetsRepository {
  async findAll(userId: string) {
    return prisma.categoryBudget.findMany({
      where: { userId },
      include: {
        category: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(userId: string, id: string) {
    return prisma.categoryBudget.findFirst({
      where: {
        id,
        userId,
      },
      include: {
        category: true,
      },
    });
  }

  async create(userId: string, data: CreateBudgetDto) {
    return prisma.categoryBudget.create({
      data: {
        userId,
        categoryId: data.categoryId,
        amountLimit: data.amountLimit,
        period: data.period,
        alertAt: data.alertAt || 80,
      },
      include: {
        category: true,
      },
    });
  }

  async update(userId: string, id: string, data: UpdateBudgetDto) {
    return prisma.categoryBudget.update({
      where: {
        id,
        userId,
      },
      data: {
        amountLimit: data.amountLimit,
        period: data.period,
        alertAt: data.alertAt,
        isActive: data.isActive,
      },
      include: {
        category: true,
      },
    });
  }

  async remove(userId: string, id: string) {
    return prisma.categoryBudget.delete({
      where: {
        id,
        userId,
      },
    });
  }

  async getSpendingForPeriod(
    userId: string,
    categoryId: string,
    periodStart: Date,
    periodEnd: Date,
  ) {
    const result = await prisma.transaction.aggregate({
      where: {
        userId,
        categoryId,
        type: 'expense',
        occurredAt: {
          gte: periodStart,
          lte: periodEnd,
        },
      },
      _sum: {
        amount: true,
      },
    });

    return result._sum.amount || 0;
  }
}
