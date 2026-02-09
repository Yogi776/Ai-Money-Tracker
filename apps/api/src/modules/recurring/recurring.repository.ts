import { Injectable } from '@nestjs/common';
import { prisma } from '@money-tracker/db';
import { CreateRecurringRuleDto, UpdateRecurringRuleDto } from '@money-tracker/contracts';

@Injectable()
export class RecurringRepository {
  async findAll(userId: string) {
    return prisma.recurringRule.findMany({
      where: { userId },
      include: {
        category: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(userId: string, id: string) {
    return prisma.recurringRule.findFirst({
      where: {
        id,
        userId,
      },
      include: {
        category: true,
      },
    });
  }

  async create(userId: string, data: CreateRecurringRuleDto) {
    return prisma.recurringRule.create({
      data: {
        userId,
        name: data.name,
        type: data.type,
        amount: data.amount,
        currency: data.currency || 'INR',
        categoryId: data.categoryId,
        merchant: data.merchant,
        notes: data.notes,
        tags: data.tags || [],
        frequency: data.frequency,
        interval: data.interval || 1,
        dayOfMonth: data.dayOfMonth,
        dayOfWeek: data.dayOfWeek,
        startDate: new Date(data.startDate),
        endDate: data.endDate ? new Date(data.endDate) : null,
        nextRunAt: new Date(data.startDate), // Will be calculated properly by scheduler
      },
      include: {
        category: true,
      },
    });
  }

  async update(userId: string, id: string, data: UpdateRecurringRuleDto) {
    const updateData: any = {};

    if (data.name !== undefined) updateData.name = data.name;
    if (data.type !== undefined) updateData.type = data.type;
    if (data.amount !== undefined) updateData.amount = data.amount;
    if (data.currency !== undefined) updateData.currency = data.currency;
    if (data.categoryId !== undefined) updateData.categoryId = data.categoryId;
    if (data.merchant !== undefined) updateData.merchant = data.merchant;
    if (data.notes !== undefined) updateData.notes = data.notes;
    if (data.tags !== undefined) updateData.tags = data.tags;
    if (data.frequency !== undefined) updateData.frequency = data.frequency;
    if (data.interval !== undefined) updateData.interval = data.interval;
    if (data.dayOfMonth !== undefined) updateData.dayOfMonth = data.dayOfMonth;
    if (data.dayOfWeek !== undefined) updateData.dayOfWeek = data.dayOfWeek;
    if (data.startDate !== undefined) updateData.startDate = new Date(data.startDate);
    if (data.endDate !== undefined) updateData.endDate = data.endDate ? new Date(data.endDate) : null;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;

    return prisma.recurringRule.update({
      where: {
        id,
        userId,
      },
      data: updateData,
      include: {
        category: true,
      },
    });
  }

  async remove(userId: string, id: string) {
    return prisma.recurringRule.delete({
      where: {
        id,
        userId,
      },
    });
  }
}
