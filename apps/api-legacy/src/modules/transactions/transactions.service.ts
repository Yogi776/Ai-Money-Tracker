import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { AppError } from '../../utils/errors.js';
import { gamificationService } from '../gamification/gamification.service.js';
import { notificationTriggers } from '../notifications/notifications.triggers.js';
import { microSavingsService } from '../micro-savings/micro-savings.service.js';
import {
  CreateTransactionInput,
  UpdateTransactionInput,
  TransactionQuery,
  TransactionResponse,
  PaginatedTransactions,
} from './transactions.schema.js';

export class TransactionsService {
  // Get all transactions with pagination and filters
  async getAll(userId: string, query: TransactionQuery): Promise<PaginatedTransactions> {
    const { page, limit, from, to, type, categoryId, q, minAmount, maxAmount } = query;
    const skip = (page - 1) * limit;

    // Build where clause
    const where: Prisma.TransactionWhereInput = { userId };

    if (from || to) {
      where.occurredAt = {};
      if (from) where.occurredAt.gte = new Date(from);
      if (to) where.occurredAt.lte = new Date(to);
    }

    if (type) where.type = type;
    if (categoryId) where.categoryId = categoryId;

    if (minAmount || maxAmount) {
      where.amount = {};
      if (minAmount) where.amount.gte = minAmount;
      if (maxAmount) where.amount.lte = maxAmount;
    }

    // Full-text search on merchant, notes, tags
    if (q) {
      where.OR = [
        { merchant: { contains: q, mode: 'insensitive' } },
        { notes: { contains: q, mode: 'insensitive' } },
        { tags: { has: q } },
      ];
    }

    // Get total count
    const total = await prisma.transaction.count({ where });

    // Get transactions
    const transactions = await prisma.transaction.findMany({
      where,
      include: {
        category: {
          select: { id: true, name: true, type: true },
        },
      },
      orderBy: { occurredAt: 'desc' },
      skip,
      take: limit,
    });

    return {
      transactions: transactions.map(this.toResponse),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // Get single transaction
  async getById(userId: string, id: string): Promise<TransactionResponse> {
    const transaction = await prisma.transaction.findFirst({
      where: { id, userId },
      include: {
        category: {
          select: { id: true, name: true, type: true },
        },
      },
    });

    if (!transaction) {
      throw AppError.notFound('Transaction');
    }

    return this.toResponse(transaction);
  }

  // Create transaction
  async create(userId: string, input: CreateTransactionInput): Promise<TransactionResponse> {
    // Verify category exists and belongs to user
    const category = await prisma.category.findFirst({
      where: { id: input.categoryId, userId },
    });

    if (!category) {
      throw AppError.badRequest('Invalid category');
    }

    // Verify category type matches transaction type
    if (category.type !== input.type) {
      throw AppError.badRequest(`Category type (${category.type}) does not match transaction type (${input.type})`);
    }

    const transaction = await prisma.transaction.create({
      data: {
        userId,
        type: input.type,
        amount: input.amount,
        currency: input.currency || 'INR',
        occurredAt: new Date(input.occurredAt),
        categoryId: input.categoryId,
        merchant: input.merchant || null,
        notes: input.notes || null,
        paymentMethod: input.paymentMethod || null,
        transactionMode: input.transactionMode || null,
        platform: input.platform || null,
        tags: input.tags || [],
      },
      include: {
        category: {
          select: { id: true, name: true, type: true },
        },
      },
    });

    // Update user's streak for gamification
    gamificationService.updateStreak(userId).catch(() => {
      // Don't fail the transaction if streak update fails
    });

    // Fire-and-forget: Check budget thresholds and create alerts
    if (input.type === 'expense') {
      this.checkBudgetThresholds(userId, input.categoryId, category.name).catch(() => {});
    }

    // Fire-and-forget: Apply micro-savings rules
    microSavingsService.calculateAndApply(userId, Number(input.amount)).catch(() => {});

    return this.toResponse(transaction);
  }

  // Update transaction
  async update(userId: string, id: string, input: UpdateTransactionInput): Promise<TransactionResponse> {
    // Check if transaction exists and belongs to user
    const existing = await prisma.transaction.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      throw AppError.notFound('Transaction');
    }

    // If categoryId is changing, verify new category
    if (input.categoryId && input.categoryId !== existing.categoryId) {
      const category = await prisma.category.findFirst({
        where: { id: input.categoryId, userId },
      });

      if (!category) {
        throw AppError.badRequest('Invalid category');
      }

      // Check type compatibility
      const newType = input.type || existing.type;
      if (category.type !== newType) {
        throw AppError.badRequest(`Category type (${category.type}) does not match transaction type (${newType})`);
      }
    }

    const transaction = await prisma.transaction.update({
      where: { id },
      data: {
        type: input.type,
        amount: input.amount,
        currency: input.currency,
        occurredAt: input.occurredAt ? new Date(input.occurredAt) : undefined,
        categoryId: input.categoryId,
        merchant: input.merchant,
        notes: input.notes,
        paymentMethod: input.paymentMethod,
        transactionMode: input.transactionMode,
        platform: input.platform,
        tags: input.tags,
      },
      include: {
        category: {
          select: { id: true, name: true, type: true },
        },
      },
    });

    return this.toResponse(transaction);
  }

  /**
   * Delete transaction
   * OPTIMIZED: Uses deleteMany with userId filter instead of findFirst + delete
   * Reduces queries from 2 to 1
   */
  async delete(userId: string, id: string): Promise<void> {
    const result = await prisma.transaction.deleteMany({
      where: { id, userId },
    });

    if (result.count === 0) {
      throw AppError.notFound('Transaction');
    }
  }

  private toResponse(transaction: {
    id: string;
    type: 'expense' | 'income';
    amount: Prisma.Decimal;
    currency: string;
    occurredAt: Date;
    categoryId: string;
    category?: { id: string; name: string; type: 'expense' | 'income' } | null;
    merchant: string | null;
    notes: string | null;
    paymentMethod: string | null;
    transactionMode: 'online' | 'offline' | null;
    platform: string | null;
    tags: string[];
    createdAt: Date;
    updatedAt: Date;
  }): TransactionResponse {
    return {
      id: transaction.id,
      type: transaction.type,
      amount: transaction.amount.toNumber(),
      currency: transaction.currency,
      occurredAt: transaction.occurredAt,
      categoryId: transaction.categoryId,
      category: transaction.category || undefined,
      merchant: transaction.merchant,
      notes: transaction.notes,
      paymentMethod: transaction.paymentMethod,
      transactionMode: transaction.transactionMode,
      platform: transaction.platform,
      tags: transaction.tags,
      createdAt: transaction.createdAt,
      updatedAt: transaction.updatedAt,
    };
  }
  /**
   * Check budget thresholds after a new expense and trigger notifications if exceeded.
   */
  private async checkBudgetThresholds(userId: string, categoryId: string, categoryName: string) {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // Find active monthly budget for this category
    const budget = await prisma.categoryBudget.findFirst({
      where: {
        userId,
        categoryId,
        period: 'monthly',
        isActive: true,
      },
    });

    if (!budget) return;

    // Sum all expenses this month for this category
    const result = await prisma.transaction.aggregate({
      where: {
        userId,
        categoryId,
        type: 'expense',
        occurredAt: { gte: startOfMonth },
      },
      _sum: { amount: true },
    });

    const spent = Number(result._sum.amount || 0);
    const limit = Number(budget.amountLimit);
    const percentage = Math.round((spent / limit) * 100);
    const alertThreshold = budget.alertAt || 80;

    if (percentage >= alertThreshold) {
      await notificationTriggers.budgetThresholdAlert(userId, {
        categoryName,
        budgetId: budget.id,
        spent,
        limit,
        percentage,
      });
    }
  }
}

export const transactionsService = new TransactionsService();
