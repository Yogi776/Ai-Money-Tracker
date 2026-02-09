import { Injectable } from '@nestjs/common';
import { prisma, Prisma } from '@money-tracker/db';

export interface SearchFilters {
  type?: 'expense' | 'income';
  categoryId?: string;
  startDate?: Date;
  endDate?: Date;
  minAmount?: number;
  maxAmount?: number;
  merchant?: string;
  tags?: string[];
}

@Injectable()
export class SearchRepository {
  async search(userId: string, query: string, filters: SearchFilters = {}) {
    const where: Prisma.TransactionWhereInput = {
      userId,
    };

    // Full-text search on query string
    if (query) {
      where.OR = [
        { merchant: { contains: query, mode: 'insensitive' } },
        { notes: { contains: query, mode: 'insensitive' } },
        { tags: { has: query } },
      ];
    }

    // Apply filters
    if (filters.type) {
      where.type = filters.type;
    }

    if (filters.categoryId) {
      where.categoryId = filters.categoryId;
    }

    if (filters.startDate || filters.endDate) {
      where.occurredAt = {};
      if (filters.startDate) {
        where.occurredAt.gte = filters.startDate;
      }
      if (filters.endDate) {
        where.occurredAt.lte = filters.endDate;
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

    if (filters.merchant) {
      where.merchant = { contains: filters.merchant, mode: 'insensitive' };
    }

    if (filters.tags && filters.tags.length > 0) {
      where.tags = { hasSome: filters.tags };
    }

    return prisma.transaction.findMany({
      where,
      include: {
        category: true,
      },
      orderBy: { occurredAt: 'desc' },
      take: 100, // Limit results
    });
  }
}
