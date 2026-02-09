import { Injectable } from '@nestjs/common';
import { prisma, Prisma } from '@money-tracker/db';

@Injectable()
export class ChallengesRepository {
  async findAll(userId: string) {
    return prisma.challenge.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(userId: string, id: string) {
    return prisma.challenge.findFirst({
      where: {
        id,
        userId,
      },
    });
  }

  async create(data: {
    userId: string;
    type: string;
    title: string;
    description?: string;
    targetAmount?: number;
    categoryId?: string;
    startDate: Date;
    endDate: Date;
    status?: string;
    progress?: number;
  }) {
    return prisma.challenge.create({
      data: {
        userId: data.userId,
        type: data.type,
        title: data.title,
        description: data.description,
        targetAmount: data.targetAmount,
        categoryId: data.categoryId,
        startDate: data.startDate,
        endDate: data.endDate,
        status: data.status || 'active',
        progress: data.progress || 0,
      },
    });
  }

  async update(
    userId: string,
    id: string,
    data: {
      title?: string;
      description?: string;
      targetAmount?: number;
      categoryId?: string;
      startDate?: Date;
      endDate?: Date;
      status?: string;
      progress?: number;
    },
  ) {
    return prisma.challenge.updateMany({
      where: {
        id,
        userId,
      },
      data,
    });
  }
}
