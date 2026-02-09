import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { AppError } from '../../utils/errors.js';
import {
  CreateRecurringInput,
  UpdateRecurringInput,
  RecurringResponse,
  RunDueResponse,
} from './recurring.schema.js';

const MAX_GENERATE_PER_RUN = 100;

export class RecurringService {
  // Get all recurring rules for user
  async getAll(userId: string, isActive?: boolean): Promise<RecurringResponse[]> {
    const where: Prisma.RecurringRuleWhereInput = { userId };
    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    const rules = await prisma.recurringRule.findMany({
      where,
      include: {
        category: {
          select: { id: true, name: true, type: true },
        },
      },
      orderBy: { nextRunAt: 'asc' },
    });

    return rules.map(this.toResponse);
  }

  // Get single recurring rule
  async getById(userId: string, id: string): Promise<RecurringResponse> {
    const rule = await prisma.recurringRule.findFirst({
      where: { id, userId },
      include: {
        category: {
          select: { id: true, name: true, type: true },
        },
      },
    });

    if (!rule) {
      throw AppError.notFound('Recurring rule');
    }

    return this.toResponse(rule);
  }

  // Create recurring rule
  async create(userId: string, input: CreateRecurringInput): Promise<RecurringResponse> {
    // Verify category
    const category = await prisma.category.findFirst({
      where: { id: input.categoryId, userId },
    });

    if (!category) {
      throw AppError.badRequest('Invalid category');
    }

    if (category.type !== input.type) {
      throw AppError.badRequest(`Category type (${category.type}) does not match rule type (${input.type})`);
    }

    const startDate = new Date(input.startDate);
    const nextRunAt = this.calculateNextRun(
      startDate,
      input.frequency,
      input.interval,
      input.dayOfMonth,
      input.dayOfWeek
    );

    const rule = await prisma.recurringRule.create({
      data: {
        userId,
        name: input.name,
        type: input.type,
        amount: input.amount,
        currency: input.currency || 'INR',
        categoryId: input.categoryId,
        merchant: input.merchant || null,
        notes: input.notes || null,
        tags: input.tags || [],
        frequency: input.frequency,
        interval: input.interval,
        dayOfMonth: input.dayOfMonth || null,
        dayOfWeek: input.dayOfWeek ?? null,
        startDate,
        endDate: input.endDate ? new Date(input.endDate) : null,
        nextRunAt,
        isActive: true,
      },
      include: {
        category: {
          select: { id: true, name: true, type: true },
        },
      },
    });

    return this.toResponse(rule);
  }

  // Update recurring rule
  async update(userId: string, id: string, input: UpdateRecurringInput): Promise<RecurringResponse> {
    const existing = await prisma.recurringRule.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      throw AppError.notFound('Recurring rule');
    }

    // If category is changing, verify it
    if (input.categoryId && input.categoryId !== existing.categoryId) {
      const category = await prisma.category.findFirst({
        where: { id: input.categoryId, userId },
      });

      if (!category) {
        throw AppError.badRequest('Invalid category');
      }

      const newType = input.type || existing.type;
      if (category.type !== newType) {
        throw AppError.badRequest(`Category type (${category.type}) does not match rule type (${newType})`);
      }
    }

    // Recalculate nextRunAt if scheduling params change
    let nextRunAt = existing.nextRunAt;
    if (input.frequency || input.interval || input.dayOfMonth !== undefined || input.dayOfWeek !== undefined || input.startDate) {
      const startDate = input.startDate ? new Date(input.startDate) : existing.startDate;
      nextRunAt = this.calculateNextRun(
        startDate,
        input.frequency || existing.frequency,
        input.interval || existing.interval,
        input.dayOfMonth ?? existing.dayOfMonth ?? undefined,
        input.dayOfWeek ?? existing.dayOfWeek ?? undefined
      );
    }

    const rule = await prisma.recurringRule.update({
      where: { id },
      data: {
        name: input.name,
        type: input.type,
        amount: input.amount,
        currency: input.currency,
        categoryId: input.categoryId,
        merchant: input.merchant,
        notes: input.notes,
        tags: input.tags,
        frequency: input.frequency,
        interval: input.interval,
        dayOfMonth: input.dayOfMonth,
        dayOfWeek: input.dayOfWeek,
        startDate: input.startDate ? new Date(input.startDate) : undefined,
        endDate: input.endDate ? new Date(input.endDate) : input.endDate === null ? null : undefined,
        nextRunAt,
      },
      include: {
        category: {
          select: { id: true, name: true, type: true },
        },
      },
    });

    return this.toResponse(rule);
  }

  // Delete recurring rule
  async delete(userId: string, id: string): Promise<void> {
    const existing = await prisma.recurringRule.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      throw AppError.notFound('Recurring rule');
    }

    await prisma.recurringRule.delete({
      where: { id },
    });
  }

  // Pause recurring rule
  async pause(userId: string, id: string): Promise<RecurringResponse> {
    const existing = await prisma.recurringRule.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      throw AppError.notFound('Recurring rule');
    }

    const rule = await prisma.recurringRule.update({
      where: { id },
      data: { isActive: false },
      include: {
        category: {
          select: { id: true, name: true, type: true },
        },
      },
    });

    return this.toResponse(rule);
  }

  // Resume recurring rule
  async resume(userId: string, id: string): Promise<RecurringResponse> {
    const existing = await prisma.recurringRule.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      throw AppError.notFound('Recurring rule');
    }

    // Recalculate next run from now
    const nextRunAt = this.calculateNextRun(
      new Date(),
      existing.frequency,
      existing.interval,
      existing.dayOfMonth ?? undefined,
      existing.dayOfWeek ?? undefined
    );

    const rule = await prisma.recurringRule.update({
      where: { id },
      data: { isActive: true, nextRunAt },
      include: {
        category: {
          select: { id: true, name: true, type: true },
        },
      },
    });

    return this.toResponse(rule);
  }

  // Run due recurring rules and generate transactions
  async runDue(userId: string): Promise<RunDueResponse> {
    const now = new Date();
    
    // Get all due active rules
    const dueRules = await prisma.recurringRule.findMany({
      where: {
        userId,
        isActive: true,
        nextRunAt: { lte: now },
        OR: [
          { endDate: null },
          { endDate: { gte: now } },
        ],
      },
      include: {
        category: {
          select: { id: true, name: true, type: true },
        },
      },
      take: MAX_GENERATE_PER_RUN,
    });

    if (dueRules.length === 0) {
      return { generated: 0, skipped: 0, transactions: [] };
    }

    // Use transaction to ensure atomicity
    const result = await prisma.$transaction(async (tx) => {
      const transactionsToCreate: {
        userId: string;
        type: 'expense' | 'income';
        amount: Prisma.Decimal;
        currency: string;
        occurredAt: Date;
        categoryId: string;
        merchant: string | null;
        notes: string | null;
        tags: string[];
        recurringRuleId: string;
      }[] = [];
      
      const ruleUpdates: { id: string; nextRunAt: Date }[] = [];
      const generatedInfo: { amount: number; categoryName: string }[] = [];
      let skipped = 0;

      for (const rule of dueRules) {
        // Generate transactions for each due occurrence (up to limit)
        let occurrences = 0;
        let currentRunAt = rule.nextRunAt;

        while (currentRunAt <= now && occurrences < 10) {
          if (transactionsToCreate.length >= MAX_GENERATE_PER_RUN) {
            skipped++;
            break;
          }

          // Queue transaction for batch insert
          transactionsToCreate.push({
            userId,
            type: rule.type,
            amount: rule.amount,
            currency: rule.currency,
            occurredAt: currentRunAt,
            categoryId: rule.categoryId,
            merchant: rule.merchant,
            notes: rule.notes ? `[Auto] ${rule.notes}` : `[Auto] ${rule.name}`,
            tags: rule.tags,
            recurringRuleId: rule.id,
          });

          generatedInfo.push({
            amount: rule.amount.toNumber(),
            categoryName: rule.category?.name || 'Unknown',
          });

          // Calculate next occurrence
          currentRunAt = this.calculateNextRun(
            currentRunAt,
            rule.frequency,
            rule.interval,
            rule.dayOfMonth ?? undefined,
            rule.dayOfWeek ?? undefined
          );
          occurrences++;
        }

        // Queue rule update
        ruleUpdates.push({ id: rule.id, nextRunAt: currentRunAt });
      }

      // Batch create all transactions
      if (transactionsToCreate.length > 0) {
        await tx.transaction.createMany({ data: transactionsToCreate });
      }

      // OPTIMIZED: Batch update all rules using raw SQL instead of N individual updates
      // SECURITY FIX: Use Prisma.sql with Prisma.join for parameterized batch updates
      if (ruleUpdates.length > 0) {
        const valueFragments = ruleUpdates.map(u =>
          Prisma.sql`(${u.id}::uuid, ${u.nextRunAt.toISOString()}::timestamptz)`
        );

        await tx.$executeRaw(Prisma.sql`
          UPDATE recurring_rules AS r
          SET 
            next_run_at = v.next_run_at,
            last_run_at = ${now.toISOString()}::timestamptz,
            updated_at = NOW()
          FROM (VALUES ${Prisma.join(valueFragments)}) AS v(id, next_run_at)
          WHERE r.id = v.id
        `);
      }

      // Fetch created transactions to get their IDs
      const createdTransactions = await tx.transaction.findMany({
        where: {
          userId,
          recurringRuleId: { in: dueRules.map(r => r.id) },
          createdAt: { gte: new Date(now.getTime() - 1000) }, // Within last second
        },
        select: { id: true },
        orderBy: { createdAt: 'asc' },
      });

      return {
        generated: transactionsToCreate.length,
        skipped,
        transactions: createdTransactions.map((t, i) => ({
          id: t.id,
          amount: generatedInfo[i]?.amount || 0,
          categoryName: generatedInfo[i]?.categoryName || 'Unknown',
        })),
      };
    });

    return result;
  }

  // Calculate next run date
  private calculateNextRun(
    from: Date,
    frequency: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly',
    interval: number,
    dayOfMonth?: number,
    dayOfWeek?: number
  ): Date {
    const next = new Date(from);

    switch (frequency) {
      case 'daily':
        next.setDate(next.getDate() + interval);
        break;

      case 'weekly':
        next.setDate(next.getDate() + interval * 7);
        if (dayOfWeek !== undefined) {
          const currentDay = next.getDay();
          const daysUntil = (dayOfWeek - currentDay + 7) % 7;
          next.setDate(next.getDate() + daysUntil);
        }
        break;

      case 'monthly':
        next.setMonth(next.getMonth() + interval);
        if (dayOfMonth) {
          const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
          next.setDate(Math.min(dayOfMonth, lastDay));
        }
        break;

      case 'quarterly':
        next.setMonth(next.getMonth() + interval * 3);
        if (dayOfMonth) {
          const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
          next.setDate(Math.min(dayOfMonth, lastDay));
        }
        break;

      case 'yearly':
        next.setFullYear(next.getFullYear() + interval);
        if (dayOfMonth) {
          const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
          next.setDate(Math.min(dayOfMonth, lastDay));
        }
        break;
    }

    return next;
  }

  private toResponse(rule: {
    id: string;
    name: string;
    type: 'expense' | 'income';
    amount: Prisma.Decimal;
    currency: string;
    categoryId: string;
    category?: { id: string; name: string; type: 'expense' | 'income' } | null;
    merchant: string | null;
    notes: string | null;
    tags: string[];
    frequency: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
    interval: number;
    dayOfMonth: number | null;
    dayOfWeek: number | null;
    startDate: Date;
    endDate: Date | null;
    nextRunAt: Date;
    lastRunAt: Date | null;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): RecurringResponse {
    return {
      id: rule.id,
      name: rule.name,
      type: rule.type,
      amount: rule.amount.toNumber(),
      currency: rule.currency,
      categoryId: rule.categoryId,
      category: rule.category || undefined,
      merchant: rule.merchant,
      notes: rule.notes,
      tags: rule.tags,
      frequency: rule.frequency,
      interval: rule.interval,
      dayOfMonth: rule.dayOfMonth,
      dayOfWeek: rule.dayOfWeek,
      startDate: rule.startDate,
      endDate: rule.endDate,
      nextRunAt: rule.nextRunAt,
      lastRunAt: rule.lastRunAt,
      isActive: rule.isActive,
      createdAt: rule.createdAt,
      updatedAt: rule.updatedAt,
    };
  }
}

export const recurringService = new RecurringService();
