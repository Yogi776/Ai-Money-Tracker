import { Injectable } from '@nestjs/common';
import { prisma, Prisma } from '@money-tracker/db';

@Injectable()
export class AnalyticsRepository {
  async getSummary(userId: string, startDate: Date, endDate: Date) {
    const [income, expenses] = await Promise.all([
      prisma.transaction.aggregate({
        where: {
          userId,
          type: 'income',
          occurredAt: {
            gte: startDate,
            lte: endDate,
          },
        },
        _sum: {
          amount: true,
        },
      }),
      prisma.transaction.aggregate({
        where: {
          userId,
          type: 'expense',
          occurredAt: {
            gte: startDate,
            lte: endDate,
          },
        },
        _sum: {
          amount: true,
        },
      }),
    ]);

    const incomeTotal = Number(income._sum.amount || 0);
    const expenseTotal = Number(expenses._sum.amount || 0);
    const net = incomeTotal - expenseTotal;

    return {
      income: incomeTotal,
      expenses: expenseTotal,
      net,
      period: {
        start: startDate,
        end: endDate,
      },
    };
  }

  async getTrends(userId: string, startDate: Date, endDate: Date) {
    // Group by month
    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        occurredAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      select: {
        type: true,
        amount: true,
        occurredAt: true,
      },
    });

    // Group by month
    const monthlyData: Record<string, { income: number; expenses: number }> = {};

    transactions.forEach((tx) => {
      const monthKey = `${tx.occurredAt.getFullYear()}-${String(tx.occurredAt.getMonth() + 1).padStart(2, '0')}`;
      if (!monthlyData[monthKey]) {
        monthlyData[monthKey] = { income: 0, expenses: 0 };
      }
      const amount = Number(tx.amount);
      if (tx.type === 'income') {
        monthlyData[monthKey].income += amount;
      } else {
        monthlyData[monthKey].expenses += amount;
      }
    });

    return Object.entries(monthlyData)
      .map(([month, data]) => ({
        month,
        income: data.income,
        expenses: data.expenses,
        net: data.income - data.expenses,
      }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }

  async getCategoryBreakdown(userId: string, startDate: Date, endDate: Date) {
    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        type: 'expense',
        occurredAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      include: {
        category: true,
      },
    });

    const categoryMap: Record<string, { categoryId: string; categoryName: string; amount: number }> = {};

    transactions.forEach((tx) => {
      const categoryId = tx.categoryId;
      if (!categoryMap[categoryId]) {
        categoryMap[categoryId] = {
          categoryId,
          categoryName: tx.category.name,
          amount: 0,
        };
      }
      categoryMap[categoryId].amount += Number(tx.amount);
    });

    const breakdown = Object.values(categoryMap).sort((a, b) => b.amount - a.amount);
    const total = breakdown.reduce((sum, item) => sum + item.amount, 0);

    return breakdown.map((item) => ({
      ...item,
      percentage: total > 0 ? (item.amount / total) * 100 : 0,
    }));
  }

  async getTopMerchants(userId: string, startDate: Date, endDate: Date, limit: number = 10) {
    const transactions = await prisma.transaction.groupBy({
      by: ['merchant'],
      where: {
        userId,
        type: 'expense',
        merchant: {
          not: null,
        },
        occurredAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      _sum: {
        amount: true,
      },
      _count: {
        id: true,
      },
      orderBy: {
        _sum: {
          amount: 'desc',
        },
      },
      take: limit,
    });

    return transactions
      .filter((t) => t.merchant)
      .map((t) => ({
        merchant: t.merchant!,
        totalAmount: Number(t._sum.amount || 0),
        transactionCount: t._count.id,
      }));
  }
}
