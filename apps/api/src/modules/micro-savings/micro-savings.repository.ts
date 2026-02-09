import { Injectable } from '@nestjs/common';
import { prisma, Prisma } from '@money-tracker/db';

@Injectable()
export class MicroSavingsRepository {
  async findAll(userId: string) {
    return prisma.microSavingsRule.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(userId: string, id: string) {
    return prisma.microSavingsRule.findFirst({
      where: {
        id,
        userId,
      },
    });
  }

  async create(data: {
    userId: string;
    type: string;
    roundTo?: number;
    percentage?: number;
    fixedAmount?: number;
    goalId?: string;
    isActive?: boolean;
  }) {
    return prisma.microSavingsRule.create({
      data: {
        userId: data.userId,
        type: data.type,
        roundTo: data.roundTo,
        percentage: data.percentage,
        fixedAmount: data.fixedAmount,
        goalId: data.goalId,
        isActive: data.isActive ?? true,
      },
    });
  }

  async update(
    userId: string,
    id: string,
    data: {
      type?: string;
      roundTo?: number;
      percentage?: number;
      fixedAmount?: number;
      goalId?: string;
      isActive?: boolean;
    },
  ) {
    return prisma.microSavingsRule.updateMany({
      where: {
        id,
        userId,
      },
      data,
    });
  }

  async delete(userId: string, id: string) {
    return prisma.microSavingsRule.deleteMany({
      where: {
        id,
        userId,
      },
    });
  }
}
