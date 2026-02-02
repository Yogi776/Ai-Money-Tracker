/**
 * Recurring Rules Forecast Integration
 * Integrates recurring transactions into forecast predictions
 */

import { prisma } from '../../config/database.js';

// =============================================================================
// INTERFACES
// =============================================================================

export interface RecurringExpense {
  ruleId: string;
  name: string;
  amount: number;
  categoryId: string;
  categoryName: string;
  frequency: string;
  occurrences: number; // How many times it will occur in the period
  totalAmount: number;
  confidence: number; // Always high for recurring
  dueDate?: Date;
}

export interface RecurringForecast {
  knownRecurring: number; // Total from recurring rules
  variableEstimate: number; // Estimated variable spending
  totalPredicted: number;
  recurringExpenses: RecurringExpense[];
  recurringPercentage: number; // What % of total is recurring
}

// =============================================================================
// RECURRING FORECAST SERVICE
// =============================================================================

export class RecurringForecastService {
  /**
   * Get all recurring expenses expected in a given month
   */
  async getUpcomingRecurring(
    userId: string,
    targetMonth: Date
  ): Promise<RecurringExpense[]> {
    const monthStart = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), 1);
    const monthEnd = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0, 23, 59, 59);

    // Get all active recurring rules
    const rules = await prisma.recurringRule.findMany({
      where: {
        userId,
        isActive: true,
        type: 'expense',
        OR: [
          { endDate: null },
          { endDate: { gte: monthStart } },
        ],
      },
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });

    const recurringExpenses: RecurringExpense[] = [];

    for (const rule of rules) {
      // Calculate how many times this rule will trigger in the month
      const occurrences = this.calculateOccurrencesInMonth(
        rule.nextRunAt,
        monthStart,
        monthEnd,
        rule.frequency,
        rule.interval
      );

      if (occurrences > 0) {
        recurringExpenses.push({
          ruleId: rule.id,
          name: rule.name,
          amount: rule.amount.toNumber(),
          categoryId: rule.categoryId,
          categoryName: rule.category?.name || 'Unknown',
          frequency: rule.frequency,
          occurrences,
          totalAmount: rule.amount.toNumber() * occurrences,
          confidence: 0.95, // High confidence for recurring
          dueDate: rule.nextRunAt,
        });
      }
    }

    // Sort by total amount descending
    recurringExpenses.sort((a, b) => b.totalAmount - a.totalAmount);

    return recurringExpenses;
  }

  /**
   * Get forecast that separates recurring from variable spending
   */
  async getForecastWithRecurring(
    userId: string,
    targetMonth: Date,
    historicalVariableAverage: number
  ): Promise<RecurringForecast> {
    const recurringExpenses = await this.getUpcomingRecurring(userId, targetMonth);
    
    const knownRecurring = recurringExpenses.reduce(
      (sum, exp) => sum + exp.totalAmount,
      0
    );

    // Variable estimate is the historical average minus what we expect from recurring
    // But at minimum it should be 0
    const variableEstimate = Math.max(0, historicalVariableAverage);
    
    const totalPredicted = knownRecurring + variableEstimate;
    const recurringPercentage = totalPredicted > 0 
      ? (knownRecurring / totalPredicted) * 100 
      : 0;

    return {
      knownRecurring: Math.round(knownRecurring * 100) / 100,
      variableEstimate: Math.round(variableEstimate * 100) / 100,
      totalPredicted: Math.round(totalPredicted * 100) / 100,
      recurringExpenses,
      recurringPercentage: Math.round(recurringPercentage * 100) / 100,
    };
  }

  /**
   * Get recurring expenses by category for the target month
   */
  async getRecurringByCategory(
    userId: string,
    targetMonth: Date
  ): Promise<Map<string, { categoryName: string; total: number; items: RecurringExpense[] }>> {
    const recurringExpenses = await this.getUpcomingRecurring(userId, targetMonth);
    
    const byCategory = new Map<string, { categoryName: string; total: number; items: RecurringExpense[] }>();

    for (const expense of recurringExpenses) {
      if (!byCategory.has(expense.categoryId)) {
        byCategory.set(expense.categoryId, {
          categoryName: expense.categoryName,
          total: 0,
          items: [],
        });
      }
      
      const category = byCategory.get(expense.categoryId)!;
      category.total += expense.totalAmount;
      category.items.push(expense);
    }

    return byCategory;
  }

  /**
   * Calculate historical variable (non-recurring) spending
   */
  async getHistoricalVariableSpending(
    userId: string,
    months: number = 3
  ): Promise<{
    average: number;
    monthlyData: { month: string; total: number; recurring: number; variable: number }[];
  }> {
    const now = new Date();
    const startDate = new Date(now.getFullYear(), now.getMonth() - months, 1);

    // Get all transactions in period
    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        type: 'expense',
        occurredAt: {
          gte: startDate,
          lt: now,
        },
      },
      select: {
        amount: true,
        occurredAt: true,
        recurringRuleId: true,
      },
    });

    // Group by month
    const monthlyData = new Map<string, { total: number; recurring: number }>();

    for (const tx of transactions) {
      const monthKey = tx.occurredAt.toISOString().slice(0, 7);
      
      if (!monthlyData.has(monthKey)) {
        monthlyData.set(monthKey, { total: 0, recurring: 0 });
      }
      
      const data = monthlyData.get(monthKey)!;
      const amount = tx.amount.toNumber();
      data.total += amount;
      
      if (tx.recurringRuleId) {
        data.recurring += amount;
      }
    }

    // Calculate results
    const results: { month: string; total: number; recurring: number; variable: number }[] = [];
    let totalVariable = 0;

    for (const [month, data] of monthlyData) {
      const variable = data.total - data.recurring;
      totalVariable += variable;
      results.push({
        month,
        total: Math.round(data.total * 100) / 100,
        recurring: Math.round(data.recurring * 100) / 100,
        variable: Math.round(variable * 100) / 100,
      });
    }

    results.sort((a, b) => a.month.localeCompare(b.month));
    const average = results.length > 0 ? totalVariable / results.length : 0;

    return {
      average: Math.round(average * 100) / 100,
      monthlyData: results,
    };
  }

  /**
   * Get summary of recurring vs variable spending patterns
   */
  async getSpendingPatternAnalysis(userId: string): Promise<{
    recurringTotal: number;
    variableTotal: number;
    recurringPercentage: number;
    topRecurring: RecurringExpense[];
    insight: string;
  }> {
    const now = new Date();
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    
    const recurring = await this.getUpcomingRecurring(userId, nextMonth);
    const variable = await this.getHistoricalVariableSpending(userId, 3);
    
    const recurringTotal = recurring.reduce((sum, r) => sum + r.totalAmount, 0);
    const variableTotal = variable.average;
    const total = recurringTotal + variableTotal;
    const recurringPercentage = total > 0 ? (recurringTotal / total) * 100 : 0;

    let insight = '';
    if (recurringPercentage > 70) {
      insight = 'Your spending is heavily dominated by recurring expenses. Focus on reviewing subscriptions and fixed costs for savings opportunities.';
    } else if (recurringPercentage > 40) {
      insight = 'You have a balanced mix of recurring and variable expenses. Both areas offer potential for optimization.';
    } else {
      insight = 'Most of your spending is variable. Creating a budget and tracking daily expenses could help manage this better.';
    }

    return {
      recurringTotal: Math.round(recurringTotal * 100) / 100,
      variableTotal: Math.round(variableTotal * 100) / 100,
      recurringPercentage: Math.round(recurringPercentage * 100) / 100,
      topRecurring: recurring.slice(0, 5),
      insight,
    };
  }

  /**
   * Calculate occurrences of a recurring rule within a month
   */
  private calculateOccurrencesInMonth(
    nextRunAt: Date,
    monthStart: Date,
    monthEnd: Date,
    frequency: string,
    interval: number
  ): number {
    let count = 0;
    let current = new Date(nextRunAt);

    // If next run is after the month, check if we need to look back
    if (current > monthEnd) {
      return 0;
    }

    // If next run is before month start, fast forward
    while (current < monthStart) {
      current = this.advanceDate(current, frequency, interval);
      if (current > monthEnd) return 0;
    }

    // Count occurrences within the month
    while (current <= monthEnd && count < 31) { // Max 31 for daily
      count++;
      current = this.advanceDate(current, frequency, interval);
    }

    return count;
  }

  /**
   * Advance date by frequency and interval
   */
  private advanceDate(date: Date, frequency: string, interval: number): Date {
    const next = new Date(date);
    
    switch (frequency) {
      case 'daily':
        next.setDate(next.getDate() + interval);
        break;
      case 'weekly':
        next.setDate(next.getDate() + interval * 7);
        break;
      case 'monthly':
        next.setMonth(next.getMonth() + interval);
        break;
      case 'quarterly':
        next.setMonth(next.getMonth() + interval * 3);
        break;
      case 'yearly':
        next.setFullYear(next.getFullYear() + interval);
        break;
    }
    
    return next;
  }
}

export const recurringForecastService = new RecurringForecastService();
