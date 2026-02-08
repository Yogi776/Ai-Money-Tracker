import { prisma } from '../../config/database.js';
import { logger } from '../../utils/logger.js';
import { notificationTriggers } from '../notifications/notifications.triggers.js';

export interface CreateDebtInput {
  name: string;
  type: string;
  principalAmount: number;
  currentBalance: number;
  interestRate: number;
  minimumPayment: number;
  dueDate?: number;
  startDate: string;
  endDate?: string;
}

export interface UpdateDebtInput {
  name?: string;
  currentBalance?: number;
  interestRate?: number;
  minimumPayment?: number;
  dueDate?: number;
  endDate?: string;
  isActive?: boolean;
}

export interface PayoffSimulation {
  strategy: 'snowball' | 'avalanche' | 'minimum';
  months: number;
  totalPaid: number;
  totalInterest: number;
  debtFreeDate: string;
  monthlyBreakdown: Array<{
    month: number;
    debtName: string;
    payment: number;
    principal: number;
    interest: number;
    remainingBalance: number;
  }>;
}

export const debtService = {
  async getAll(userId: string) {
    return prisma.debtAccount.findMany({
      where: { userId },
      orderBy: [{ isActive: 'desc' }, { interestRate: 'desc' }],
    });
  },

  async getById(userId: string, id: string) {
    return prisma.debtAccount.findFirst({
      where: { id, userId },
    });
  },

  async create(userId: string, input: CreateDebtInput) {
    return prisma.debtAccount.create({
      data: {
        userId,
        name: input.name,
        type: input.type,
        principalAmount: input.principalAmount,
        currentBalance: input.currentBalance,
        interestRate: input.interestRate,
        minimumPayment: input.minimumPayment,
        dueDate: input.dueDate,
        startDate: new Date(input.startDate),
        endDate: input.endDate ? new Date(input.endDate) : undefined,
      },
    });
  },

  async update(userId: string, id: string, input: UpdateDebtInput) {
    return prisma.debtAccount.updateMany({
      where: { id, userId },
      data: {
        ...input,
        endDate: input.endDate ? new Date(input.endDate) : undefined,
      },
    });
  },

  async delete(userId: string, id: string) {
    return prisma.debtAccount.deleteMany({
      where: { id, userId },
    });
  },

  /**
   * Get debt overview with totals
   */
  async getOverview(userId: string) {
    const debts = await prisma.debtAccount.findMany({
      where: { userId, isActive: true },
    });

    const totalBalance = debts.reduce((sum, d) => sum + Number(d.currentBalance), 0);
    const totalMinPayment = debts.reduce((sum, d) => sum + Number(d.minimumPayment), 0);
    const weightedRate = debts.length > 0
      ? debts.reduce((sum, d) => sum + Number(d.interestRate) * Number(d.currentBalance), 0) / totalBalance
      : 0;

    return {
      debts,
      summary: {
        totalDebts: debts.length,
        totalBalance: Math.round(totalBalance * 100) / 100,
        totalMinPayment: Math.round(totalMinPayment * 100) / 100,
        weightedAverageRate: Math.round(weightedRate * 100) / 100,
      },
    };
  },

  /**
   * Simulate debt payoff with snowball, avalanche, or minimum-only strategy
   */
  simulatePayoff(debts: Array<{
    name: string;
    currentBalance: number;
    interestRate: number;
    minimumPayment: number;
  }>, extraMonthly: number = 0, strategy: 'snowball' | 'avalanche' | 'minimum' = 'avalanche'): PayoffSimulation {
    // Clone debts to avoid mutation
    const activeDebts = debts.map(d => ({
      name: d.name,
      balance: d.currentBalance,
      rate: d.interestRate / 100 / 12, // Monthly rate
      minPayment: d.minimumPayment,
    }));

    // Sort based on strategy
    if (strategy === 'snowball') {
      activeDebts.sort((a, b) => a.balance - b.balance);
    } else if (strategy === 'avalanche') {
      activeDebts.sort((a, b) => b.rate - a.rate);
    }

    const breakdown: PayoffSimulation['monthlyBreakdown'] = [];
    let month = 0;
    let totalPaid = 0;
    let totalInterest = 0;
    const maxMonths = 360; // 30 years max

    while (activeDebts.some(d => d.balance > 0.01) && month < maxMonths) {
      month++;
      let extraLeft = extraMonthly;

      for (const debt of activeDebts) {
        if (debt.balance <= 0) continue;

        const interest = debt.balance * debt.rate;
        const payment = Math.min(debt.balance + interest, debt.minPayment);
        const principal = payment - interest;

        debt.balance = Math.max(0, debt.balance - principal);
        totalPaid += payment;
        totalInterest += interest;

        breakdown.push({
          month,
          debtName: debt.name,
          payment: Math.round(payment * 100) / 100,
          principal: Math.round(principal * 100) / 100,
          interest: Math.round(interest * 100) / 100,
          remainingBalance: Math.round(debt.balance * 100) / 100,
        });
      }

      // Apply extra payment to target debt (first non-zero balance in sorted order)
      if (extraLeft > 0) {
        for (const debt of activeDebts) {
          if (debt.balance <= 0) continue;
          const extraPayment = Math.min(extraLeft, debt.balance);
          debt.balance -= extraPayment;
          totalPaid += extraPayment;
          extraLeft -= extraPayment;
          if (extraLeft <= 0) break;
        }
      }
    }

    const debtFreeDate = new Date();
    debtFreeDate.setMonth(debtFreeDate.getMonth() + month);

    return {
      strategy,
      months: month,
      totalPaid: Math.round(totalPaid * 100) / 100,
      totalInterest: Math.round(totalInterest * 100) / 100,
      debtFreeDate: debtFreeDate.toISOString().split('T')[0],
      monthlyBreakdown: breakdown,
    };
  },

  /**
   * Record a payment toward a debt — reduces the balance and optionally creates a linked expense transaction.
   */
  async recordPayment(userId: string, debtId: string, amount: number, date?: string) {
    const debt = await prisma.debtAccount.findFirst({
      where: { id: debtId, userId },
    });
    if (!debt) throw new Error('Debt not found');

    const currentBalance = Number(debt.currentBalance);
    const paymentAmount = Math.min(amount, currentBalance);
    const newBalance = Math.round((currentBalance - paymentAmount) * 100) / 100;
    const isFullyPaid = newBalance <= 0;

    // Update the debt balance
    await prisma.debtAccount.update({
      where: { id: debtId },
      data: {
        currentBalance: newBalance,
        ...(isFullyPaid && {
          isActive: false,
          endDate: new Date(),
        }),
      },
    });

    // Try to create a linked expense transaction under a "Debt Payment" category
    try {
      // Find or create the "Debt Payment" category for this user
      let category = await prisma.category.findFirst({
        where: { userId, name: 'Debt Payment' },
      });
      if (!category) {
        category = await prisma.category.create({
          data: { userId, name: 'Debt Payment', type: 'expense' },
        });
      }

      await prisma.transaction.create({
        data: {
          userId,
          type: 'expense',
          amount: paymentAmount,
          currency: 'INR',
          occurredAt: date ? new Date(date) : new Date(),
          categoryId: category.id,
          notes: `Debt payment: ${debt.name}`,
        },
      });
    } catch (err) {
      logger.warn({ err, debtId }, 'Could not create linked transaction for debt payment');
    }

    const updatedDebt = await prisma.debtAccount.findFirst({ where: { id: debtId } });
    return { debt: updatedDebt, paymentAmount, isFullyPaid };
  },

  /**
   * Check for debts with due dates 3 days from now and send reminder notifications.
   */
  async checkDebtDueReminders() {
    const today = new Date();
    const reminderDay = new Date(today);
    reminderDay.setDate(reminderDay.getDate() + 3);
    const dayOfMonth = reminderDay.getDate();

    const debts = await prisma.debtAccount.findMany({
      where: {
        isActive: true,
        dueDate: dayOfMonth,
      },
    });

    for (const debt of debts) {
      try {
        await notificationTriggers.debtDueReminder(debt.userId, {
          debtId: debt.id,
          name: debt.name,
          amount: Number(debt.minimumPayment),
          dueDate: dayOfMonth,
        });
      } catch (err) {
        logger.error({ err, debtId: debt.id }, 'Failed to send debt due reminder');
      }
    }

    return { checked: debts.length };
  },
};
