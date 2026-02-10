import { Injectable } from '@nestjs/common';
import { prisma, Prisma } from '@money-tracker/db';
import { CreateTransactionDto, UpdateTransactionDto, TransactionFilter, Pagination } from '@money-tracker/contracts';

@Injectable()
export class TransactionsRepository {
  async findAll(
    userId: string,
    filters: TransactionFilter,
    pagination: Pagination,
  ) {
    const where: Prisma.TransactionWhereInput = {
      userId,
    };

    if (filters.type) {
      where.type = filters.type;
    }

    if (filters.categoryId) {
      where.categoryId = filters.categoryId;
    }

    if (filters.merchant) {
      where.merchant = {
        contains: filters.merchant,
        mode: 'insensitive',
      };
    }

    if (filters.startDate || filters.endDate) {
      where.occurredAt = {};
      if (filters.startDate) {
        where.occurredAt.gte = new Date(filters.startDate);
      }
      if (filters.endDate) {
        where.occurredAt.lte = new Date(filters.endDate);
      }
    }

    if (filters.minAmount !== undefined || filters.maxAmount !== undefined) {
      where.amount = {};
      if (filters.minAmount !== undefined) {
        where.amount.gte = filters.minAmount;
      }
      if (filters.maxAmount !== undefined) {
        where.amount.lte = filters.maxAmount;
      }
    }

    if (filters.paymentMethod) {
      where.paymentMethod = filters.paymentMethod;
    }

    if (filters.transactionMode) {
      where.transactionMode = filters.transactionMode;
    }

    if (filters.tags && filters.tags.length > 0) {
      where.tags = {
        hasSome: filters.tags,
      };
    }

    // Parse sort - default to id for cursor pagination
    const [sortField, sortOrder] = pagination.sort.split(':');
    const orderBy: Prisma.TransactionOrderByWithRelationInput[] = [
      { [sortField]: sortOrder as 'asc' | 'desc' },
      { id: 'asc' }, // Secondary sort for consistent cursor pagination
    ];

    // Cursor pagination - Prisma requires cursor on unique field (id)
    const take = pagination.limit + 1; // Take one extra to check if there's more
    const cursor = pagination.cursor
      ? { id: pagination.cursor }
      : undefined;

    const transactions = await prisma.transaction.findMany({
      where,
      orderBy,
      take,
      cursor,
      include: {
        category: true,
        recurringRule: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    const hasMore = transactions.length > pagination.limit;
    const data = hasMore ? transactions.slice(0, -1) : transactions;
    const nextCursor = hasMore && data.length > 0 ? data[data.length - 1].id : null;

    return {
      data,
      pagination: {
        cursor: nextCursor,
        hasMore,
      },
    };
  }

  async findOne(userId: string, id: string) {
    return prisma.transaction.findFirst({
      where: {
        id,
        userId,
      },
      include: {
        category: true,
        recurringRule: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });
  }

  async create(userId: string, data: CreateTransactionDto) {
    return prisma.transaction.create({
      data: {
        userId,
        type: data.type,
        amount: data.amount,
        currency: data.currency || 'INR',
        categoryId: data.categoryId,
        merchant: data.merchant,
        occurredAt: new Date(data.occurredAt),
        notes: data.notes,
        paymentMethod: data.paymentMethod,
        transactionMode: data.transactionMode,
        platform: data.platform,
        tags: data.tags || [],
      },
      include: {
        category: true,
      },
    });
  }

  async update(userId: string, id: string, data: UpdateTransactionDto) {
    const updateData: Prisma.TransactionUpdateInput = {};

    if (data.type !== undefined) updateData.type = data.type;
    if (data.amount !== undefined) updateData.amount = data.amount;
    if (data.currency !== undefined) updateData.currency = data.currency;
    if (data.categoryId !== undefined) updateData.category = { connect: { id: data.categoryId } };
    if (data.merchant !== undefined) updateData.merchant = data.merchant;
    if (data.occurredAt !== undefined) updateData.occurredAt = new Date(data.occurredAt);
    if (data.notes !== undefined) updateData.notes = data.notes;
    if (data.paymentMethod !== undefined) updateData.paymentMethod = data.paymentMethod;
    if (data.transactionMode !== undefined) updateData.transactionMode = data.transactionMode;
    if (data.platform !== undefined) updateData.platform = data.platform;
    if (data.tags !== undefined) updateData.tags = data.tags;

    return prisma.transaction.update({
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
    return prisma.transaction.delete({
      where: {
        id,
        userId,
      },
    });
  }
}
