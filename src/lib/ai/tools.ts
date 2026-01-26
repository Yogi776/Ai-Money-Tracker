import { db } from "@/lib/db";
import { formatINR } from "@/lib/utils";
import { Prisma } from "@prisma/client";
import {
  startOfMonth,
  endOfMonth,
  startOfQuarter,
  endOfQuarter,
  startOfYear,
  endOfYear,
  subMonths,
  subDays,
  addMonths,
  format,
  differenceInDays,
  isSameDay,
  parseISO,
} from "date-fns";

export interface ToolResult {
  success: boolean;
  data?: unknown;
  error?: string;
  explanation?: string;
}

// ============================================================================
// CONSTANTS
// ============================================================================

const MAX_RESULTS_LIMIT = 100;
const DEFAULT_MONTHS_TO_ANALYZE = 6;
const MAX_ANOMALY_RESULTS = 10;

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Safely extract error message without exposing sensitive data
 */
function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    // Only return the message, not the stack trace
    return error.message;
  }
  return "An unexpected error occurred";
}

/**
 * Safely divide two numbers, returning 0 if divisor is 0
 */
function safeDivide(numerator: number, denominator: number, defaultValue = 0): number {
  if (denominator === 0 || !Number.isFinite(denominator)) return defaultValue;
  const result = numerator / denominator;
  return Number.isFinite(result) ? result : defaultValue;
}

/**
 * Validate and clamp a limit parameter
 */
function clampLimit(limit: number | undefined, defaultVal: number, max: number = MAX_RESULTS_LIMIT): number {
  if (limit === undefined || limit <= 0) return defaultVal;
  return Math.min(limit, max);
}

function getIndianFiscalYear(date: Date): { start: Date; end: Date; label: string } {
  const year = date.getFullYear();
  const month = date.getMonth();
  
  // FY starts April 1st
  if (month >= 3) { // April onwards
    return {
      start: new Date(year, 3, 1),
      end: new Date(year + 1, 2, 31),
      label: `FY ${year}-${(year + 1).toString().slice(-2)}`,
    };
  } else {
    return {
      start: new Date(year - 1, 3, 1),
      end: new Date(year, 2, 31),
      label: `FY ${year - 1}-${year.toString().slice(-2)}`,
    };
  }
}

function calculateStdDev(amounts: number[]): { mean: number; stdDev: number } {
  if (amounts.length === 0) return { mean: 0, stdDev: 0 };
  const mean = amounts.reduce((a, b) => a + b, 0) / amounts.length;
  const variance = amounts.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / amounts.length;
  return { mean, stdDev: Math.sqrt(variance) };
}

// ============================================================================
// EXISTING TOOLS (Enhanced)
// ============================================================================

/**
 * AI Tool: Get spending summary for a period
 */
export async function getSpendSummary(
  userId: string,
  params: {
    period: "month" | "quarter" | "year" | "custom";
    startDate?: string;
    endDate?: string;
    monthsBack?: number;
  }
): Promise<ToolResult> {
  try {
    let start: Date;
    let end: Date;
    const now = new Date();

    switch (params.period) {
      case "month":
        const monthsBack = params.monthsBack || 0;
        const targetMonth = subMonths(now, monthsBack);
        start = startOfMonth(targetMonth);
        end = endOfMonth(targetMonth);
        break;
      case "quarter":
        start = startOfQuarter(now);
        end = endOfQuarter(now);
        break;
      case "year":
        start = startOfYear(now);
        end = endOfYear(now);
        break;
      case "custom":
        if (!params.startDate || !params.endDate) {
          return { success: false, error: "Custom period requires startDate and endDate" };
        }
        start = new Date(params.startDate);
        end = new Date(params.endDate);
        break;
      default:
        start = startOfMonth(now);
        end = endOfMonth(now);
    }

    const expenses = await db.expense.findMany({
      where: {
        userId,
        date: { gte: start, lte: end },
        deletedAt: null,
      },
      include: { category: true },
    });

    const total = expenses.reduce((sum, exp) => sum + Number(exp.amount), 0);
    const recurring = expenses.filter((e) => e.scheduleId).reduce((sum, exp) => sum + Number(exp.amount), 0);
    const nonRecurring = total - recurring;

    const categoryBreakdown: Record<string, number> = {};
    expenses.forEach((exp) => {
      const catName = exp.category?.name || "Uncategorized";
      categoryBreakdown[catName] = (categoryBreakdown[catName] || 0) + Number(exp.amount);
    });

    const sortedCategories = Object.entries(categoryBreakdown)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10);

    return {
      success: true,
      data: {
        period: {
          start: format(start, "yyyy-MM-dd"),
          end: format(end, "yyyy-MM-dd"),
          label: `${format(start, "MMM d")} - ${format(end, "MMM d, yyyy")}`,
        },
        totalSpend: total,
        transactionCount: expenses.length,
        averageTransaction: safeDivide(total, expenses.length),
        recurring: recurring,
        nonRecurring: nonRecurring,
        topCategories: sortedCategories.map(([name, amount]) => ({
          name,
          total: amount,
          percentage: total > 0 ? Math.round(safeDivide(amount, total) * 100) : 0,
        })),
      },
      explanation: `Analyzed ${expenses.length} transactions from ${format(start, "MMM d")} to ${format(end, "MMM d, yyyy")}. Total: ${formatINR(total)}`,
    };
  } catch (error) {
    return { success: false, error: `Failed to get spend summary: ${getErrorMessage(error)}` };
  }
}

/**
 * AI Tool: Get top categories
 */
export async function getTopCategories(
  userId: string,
  params: {
    limit?: number;
    period?: "month" | "quarter" | "year";
  }
): Promise<ToolResult> {
  try {
    const now = new Date();
    let start: Date;
    let end: Date;

    switch (params.period) {
      case "quarter":
        start = startOfQuarter(now);
        end = endOfQuarter(now);
        break;
      case "year":
        start = startOfYear(now);
        end = endOfYear(now);
        break;
      default:
        start = startOfMonth(now);
        end = endOfMonth(now);
    }

    const expenses = await db.expense.findMany({
      where: {
        userId,
        date: { gte: start, lte: end },
        deletedAt: null,
      },
      include: { category: true },
    });

    const categoryTotals: Record<string, { total: number; count: number }> = {};
    expenses.forEach((exp) => {
      const catName = exp.category?.name || "Uncategorized";
      if (!categoryTotals[catName]) {
        categoryTotals[catName] = { total: 0, count: 0 };
      }
      categoryTotals[catName].total += Number(exp.amount);
      categoryTotals[catName].count += 1;
    });

    const total = Object.values(categoryTotals).reduce((sum, cat) => sum + cat.total, 0);
    const sorted = Object.entries(categoryTotals)
      .sort(([, a], [, b]) => b.total - a.total)
      .slice(0, clampLimit(params.limit, 10));

    return {
      success: true,
      data: {
        categories: sorted.map(([name, data]) => ({
          name,
          total: data.total,
          count: data.count,
          percentage: Math.round(safeDivide(data.total, total) * 100),
        })),
        grandTotal: total,
      },
      explanation: `Top ${sorted.length} spending categories for ${params.period || "this month"}. Total: ${formatINR(total)}`,
    };
  } catch (error) {
    return { success: false, error: `Failed to get top categories: ${getErrorMessage(error)}` };
  }
}

/**
 * AI Tool: Get upcoming recurring expenses
 */
export async function getRecurringUpcoming(
  userId: string,
  params: {
    days?: number;
  }
): Promise<ToolResult> {
  try {
    const now = new Date();
    const futureDate = new Date(now);
    futureDate.setDate(futureDate.getDate() + (params.days || 30));

    const schedules = await db.recurringSchedule.findMany({
      where: {
        userId,
        isActive: true,
        nextRunDate: {
          gte: now,
          lte: futureDate,
        },
      },
      include: { category: true },
      orderBy: { nextRunDate: "asc" },
    });

    const totalUpcoming = schedules.reduce((sum, s) => sum + Number(s.amount), 0);
    
    const upcoming = schedules.map((s) => ({
      name: s.name,
      amount: Number(s.amount),
      nextDate: s.nextRunDate ? s.nextRunDate.toISOString() : null,
      category: s.category?.name || "Uncategorized",
      isEstimate: s.isEstimate,
    }));

    return {
      success: true,
      data: {
        upcoming,
        totalUpcoming: totalUpcoming,
        count: upcoming.length,
        period: `Next ${params.days || 30} days`,
      },
      explanation: `Found ${upcoming.length} upcoming recurring expenses totaling ${formatINR(totalUpcoming)}`,
    };
  } catch (error) {
    return { success: false, error: `Failed to get upcoming recurring: ${getErrorMessage(error)}` };
  }
}

/**
 * AI Tool: Create an expense draft
 */
export async function createExpenseDraft(
  userId: string,
  params: {
    amount: number;
    categoryName?: string;
    merchantName?: string;
    description?: string;
    date?: string;
    paymentMode?: string;
  }
): Promise<ToolResult> {
  try {
    let category = null;
    if (params.categoryName) {
      category = await db.category.findFirst({
        where: {
          OR: [
            { userId, name: { contains: params.categoryName, mode: "insensitive" } },
            { isSystem: true, name: { contains: params.categoryName, mode: "insensitive" } },
          ],
        },
      });
    }

    const draft = {
      amount: params.amount,
      categoryId: category?.id,
      category: category?.name || params.categoryName || "Uncategorized",
      merchantName: params.merchantName,
      description: params.description || `${params.categoryName || "Expense"} - AI suggested`,
      date: params.date || format(new Date(), "yyyy-MM-dd"),
      paymentMode: params.paymentMode || "UPI",
      isDraft: true,
    };

    return {
      success: true,
      data: draft,
      explanation: `I've prepared a draft expense for ${formatINR(params.amount)} in ${draft.category}. Review and confirm to add it.`,
    };
  } catch (error) {
    return { success: false, error: `Failed to create expense draft: ${getErrorMessage(error)}` };
  }
}

/**
 * AI Tool: Create a budget draft
 */
export async function createBudgetDraft(
  userId: string,
  params: {
    totalBudget?: number;
    categoryBudgets?: Array<{ categoryName: string; amount: number }>;
    month?: number;
    year?: number;
  }
): Promise<ToolResult> {
  try {
    const now = new Date();
    const month = params.month || now.getMonth() + 1;
    const year = params.year || now.getFullYear();

    const categoryBudgets = await Promise.all(
      (params.categoryBudgets || []).map(async (cb) => {
        const category = await db.category.findFirst({
          where: {
            OR: [
              { userId, name: { contains: cb.categoryName, mode: "insensitive" } },
              { isSystem: true, name: { contains: cb.categoryName, mode: "insensitive" } },
            ],
          },
        });
        return {
          categoryId: category?.id,
          categoryName: category?.name || cb.categoryName,
          amount: cb.amount,
        };
      })
    );

    const totalBudget = params.totalBudget || categoryBudgets.reduce((sum, cb) => sum + cb.amount, 0);

    return {
      success: true,
      data: {
        month,
        year,
        totalBudget,
        categories: categoryBudgets.map((cb) => ({
          name: cb.categoryName,
          amount: cb.amount,
          percentage: Math.round(safeDivide(cb.amount, totalBudget) * 100),
        })),
        isDraft: true,
      },
      explanation: `I've created a budget plan of ${formatINR(totalBudget)} for ${format(new Date(year, month - 1), "MMMM yyyy")}. Review and apply it.`,
    };
  } catch (error) {
    return { success: false, error: `Failed to create budget draft: ${getErrorMessage(error)}` };
  }
}

/**
 * AI Tool: Detect spending anomalies
 */
export async function detectAnomalies(
  userId: string,
  params: {
    threshold?: number;
  }
): Promise<ToolResult> {
  try {
    const now = new Date();
    const sixMonthsAgo = subMonths(now, 6);
    const threshold = params.threshold || 2;

    const expenses = await db.expense.findMany({
      where: {
        userId,
        date: { gte: sixMonthsAgo },
        deletedAt: null,
      },
      include: { category: true },
    });

    const categoryStats: Record<string, { amounts: number[]; mean: number; stdDev: number }> = {};
    
    expenses.forEach((exp) => {
      const catName = exp.category?.name || "Uncategorized";
      if (!categoryStats[catName]) {
        categoryStats[catName] = { amounts: [], mean: 0, stdDev: 0 };
      }
      categoryStats[catName].amounts.push(Number(exp.amount));
    });

    Object.keys(categoryStats).forEach((cat) => {
      const stats = calculateStdDev(categoryStats[cat].amounts);
      categoryStats[cat].mean = stats.mean;
      categoryStats[cat].stdDev = stats.stdDev;
    });

    const anomalies = expenses
      .filter((exp) => {
        const catName = exp.category?.name || "Uncategorized";
        const stats = categoryStats[catName];
        if (!stats || stats.stdDev === 0) return false;
        const zScore = (Number(exp.amount) - stats.mean) / stats.stdDev;
        return zScore > threshold;
      })
      .map((exp) => {
        const catName = exp.category?.name || "Uncategorized";
        const stats = categoryStats[catName];
        return {
          id: exp.id,
          amount: Number(exp.amount),
          category: catName,
          date: format(exp.date, "yyyy-MM-dd"),
          merchant: exp.merchantName,
          description: exp.description || exp.merchantName || catName,
          reason: `${Math.round((Number(exp.amount) / stats.mean - 1) * 100)}% higher than average ${formatINR(stats.mean)}`,
          averageForCategory: stats.mean,
        };
      })
      .slice(0, 10);

    return {
      success: true,
      data: {
        anomalies,
        threshold: `${threshold} standard deviations`,
        analyzedTransactions: expenses.length,
        anomalyCount: anomalies.length,
      },
      explanation: anomalies.length > 0 
        ? `Found ${anomalies.length} unusually high transactions in the last 6 months`
        : `Great news! No unusual spending patterns detected in ${expenses.length} transactions`,
    };
  } catch (error) {
    return { success: false, error: `Failed to detect anomalies: ${getErrorMessage(error)}` };
  }
}

/**
 * AI Tool: Predict next month expenses
 */
export async function predictNextMonth(
  userId: string,
  params: {
    monthsToAnalyze?: number;
  }
): Promise<ToolResult> {
  try {
    const now = new Date();
    const monthsBack = params.monthsToAnalyze || 6;
    const startDate = subMonths(now, monthsBack);

    const expenses = await db.expense.findMany({
      where: {
        userId,
        date: { gte: startDate },
        deletedAt: null,
      },
      include: { category: true },
    });

    const schedules = await db.recurringSchedule.findMany({
      where: { userId, isActive: true },
      include: { category: true },
    });

    const monthlyByCategory: Record<string, Record<string, number>> = {};
    const monthKeys = new Set<string>();
    
    expenses.forEach((exp) => {
      const monthKey = format(exp.date, "yyyy-MM");
      const catName = exp.category?.name || "Uncategorized";
      
      monthKeys.add(monthKey);
      
      if (!monthlyByCategory[catName]) {
        monthlyByCategory[catName] = {};
      }
      if (!monthlyByCategory[catName][monthKey]) {
        monthlyByCategory[catName][monthKey] = 0;
      }
      monthlyByCategory[catName][monthKey] += Number(exp.amount);
    });

    const totalMonths = Math.max(monthKeys.size, 1);
    const categoryAverages: Record<string, { avgMonthly: number; total: number }> = {};
    
    Object.entries(monthlyByCategory).forEach(([cat, months]) => {
      const total = Object.values(months).reduce((sum, val) => sum + val, 0);
      categoryAverages[cat] = {
        avgMonthly: safeDivide(total, totalMonths),
        total,
      };
    });

    const recurringTotal = schedules.reduce((sum, s) => sum + Number(s.amount), 0);
    const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
    const avgMonthlySpend = safeDivide(totalExpenses, totalMonths);
    const predictedTotal = avgMonthlySpend;

    const breakdown = Object.entries(categoryAverages)
      .map(([category, data]) => {
        const lastMonth = format(subMonths(now, 1), "yyyy-MM");
        const lastMonthSpend = monthlyByCategory[category]?.[lastMonth] || 0;
        
        return {
          category,
          predicted: data.avgMonthly,
          historical: lastMonthSpend,
        };
      })
      .sort((a, b) => b.predicted - a.predicted)
      .slice(0, 10);

    const dataPoints = expenses.length;
    const baseConfidence = Math.min(85, 50 + (dataPoints * 0.5));
    const monthBonus = Math.min(15, totalMonths * 2);
    const confidence = Math.round(Math.min(95, baseConfidence + monthBonus));

    return {
      success: true,
      data: {
        predictedTotal,
        knownRecurring: recurringTotal,
        basedOnMonths: totalMonths,
        breakdown,
        confidence,
        note: "Prediction based on historical average. Actual spending may vary.",
      },
      explanation: `Based on your ${totalMonths}-month spending history (${dataPoints} transactions), I predict you'll spend around ${formatINR(predictedTotal)} next month`,
    };
  } catch (error) {
    console.error("predictNextMonth error:", error);
    return { success: false, error: `Failed to predict: ${getErrorMessage(error)}` };
  }
}

// ============================================================================
// NEW ADVANCED TOOLS - BUDGET INTELLIGENCE
// ============================================================================

/**
 * AI Tool: Get budget vs actual comparison
 */
export async function getBudgetVsActual(
  userId: string,
  params: {
    month?: number;
    year?: number;
  }
): Promise<ToolResult> {
  try {
    const now = new Date();
    const month = params.month || now.getMonth() + 1;
    const year = params.year || now.getFullYear();

    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0);
    const daysInMonth = end.getDate();
    const daysPassed = Math.min(now.getDate(), daysInMonth);
    const daysRemaining = daysInMonth - daysPassed;

    // Get budgets
    const budgets = await db.budget.findMany({
      where: { userId, year, month },
      include: { category: true },
    });

    // Get actual spending by category
    const expenses = await db.expense.findMany({
      where: {
        userId,
        date: { gte: start, lte: end },
        deletedAt: null,
      },
      include: { category: true },
    });

    // Calculate totals by category
    const actualByCategory: Record<string, number> = {};
    let totalActual = 0;
    expenses.forEach((exp) => {
      const catId = exp.categoryId || "uncategorized";
      actualByCategory[catId] = (actualByCategory[catId] || 0) + Number(exp.amount);
      totalActual += Number(exp.amount);
    });

    // Find total budget
    const totalBudgetRecord = budgets.find(b => !b.categoryId);
    const totalBudget = totalBudgetRecord ? Number(totalBudgetRecord.totalBudget) : 0;

    // Compare budgets vs actual
    const categoryAnalysis = budgets
      .filter(b => b.categoryId)
      .map(b => {
        const actual = actualByCategory[b.categoryId!] || 0;
        const budget = Number(b.categoryBudget) || 0;
        const percentUsed = Math.round(safeDivide(actual, budget) * 100);
        const remaining = budget - actual;
        const dailyBudget = budget / daysInMonth;
        const projectedTotal = safeDivide(actual, daysPassed) * daysInMonth;
        
        let status: "good" | "warning" | "exceeded" = "good";
        if (percentUsed >= 100) status = "exceeded";
        else if (percentUsed >= 80) status = "warning";

        return {
          category: b.category?.name || "Unknown",
          categoryId: b.categoryId,
          budget,
          actual,
          remaining,
          percentUsed,
          status,
          dailyBudget,
          projectedTotal,
          onTrack: projectedTotal <= budget,
        };
      })
      .sort((a, b) => b.percentUsed - a.percentUsed);

    const overBudgetCategories = categoryAnalysis.filter(c => c.status === "exceeded");
    const warningCategories = categoryAnalysis.filter(c => c.status === "warning");

    return {
      success: true,
      data: {
        month,
        year,
        monthLabel: format(start, "MMMM yyyy"),
        daysRemaining,
        daysPassed,
        totalBudget,
        totalActual,
        totalRemaining: totalBudget - totalActual,
        totalPercentUsed: Math.round(safeDivide(totalActual, totalBudget) * 100),
        categoryAnalysis,
        overBudgetCount: overBudgetCategories.length,
        warningCount: warningCategories.length,
        insights: [
          totalActual > totalBudget 
            ? `You've exceeded your total budget by ${formatINR(totalActual - totalBudget)}`
            : `You have ${formatINR(totalBudget - totalActual)} remaining in your budget`,
          overBudgetCategories.length > 0 
            ? `${overBudgetCategories.length} categories are over budget: ${overBudgetCategories.map(c => c.category).join(", ")}`
            : "All categories are within budget",
        ],
      },
      explanation: `Budget analysis for ${format(start, "MMMM yyyy")}: Spent ${formatINR(totalActual)} of ${formatINR(totalBudget)} (${Math.round((totalActual / totalBudget) * 100)}%)`,
    };
  } catch (error) {
    return { success: false, error: `Failed to get budget analysis: ${getErrorMessage(error)}` };
  }
}

/**
 * AI Tool: Get budget alerts and warnings
 */
export async function getBudgetAlerts(
  userId: string,
  params: Record<string, never>
): Promise<ToolResult> {
  try {
    const now = new Date();
    const month = now.getMonth() + 1;
    const year = now.getFullYear();
    const start = startOfMonth(now);
    const end = endOfMonth(now);
    const daysInMonth = end.getDate();
    const daysPassed = now.getDate();

    const budgets = await db.budget.findMany({
      where: { userId, year, month },
      include: { category: true },
    });

    const expenses = await db.expense.findMany({
      where: {
        userId,
        date: { gte: start, lte: end },
        deletedAt: null,
      },
      include: { category: true },
    });

    const actualByCategory: Record<string, number> = {};
    let totalActual = 0;
    expenses.forEach((exp) => {
      const catId = exp.categoryId || "uncategorized";
      actualByCategory[catId] = (actualByCategory[catId] || 0) + Number(exp.amount);
      totalActual += Number(exp.amount);
    });

    const alerts: Array<{
      type: "exceeded" | "warning" | "approaching";
      category: string;
      budget: number;
      actual: number;
      percentUsed: number;
      message: string;
      priority: number;
    }> = [];

    // Check total budget
    const totalBudgetRecord = budgets.find(b => !b.categoryId);
    if (totalBudgetRecord) {
      const totalBudget = Number(totalBudgetRecord.totalBudget);
      const percentUsed = Math.round(safeDivide(totalActual, totalBudget) * 100);
      
      if (percentUsed >= 100) {
        alerts.push({
          type: "exceeded",
          category: "Total Budget",
          budget: totalBudget,
          actual: totalActual,
          percentUsed,
          message: `Total budget exceeded by ${formatINR(totalActual - totalBudget)}`,
          priority: 1,
        });
      } else if (percentUsed >= 80) {
        alerts.push({
          type: "warning",
          category: "Total Budget",
          budget: totalBudget,
          actual: totalActual,
          percentUsed,
          message: `Total budget ${percentUsed}% used with ${daysInMonth - daysPassed} days remaining`,
          priority: 2,
        });
      }
    }

    // Check category budgets
    budgets.filter(b => b.categoryId).forEach(b => {
      const actual = actualByCategory[b.categoryId!] || 0;
      const budget = Number(b.categoryBudget) || 0;
      const percentUsed = Math.round(safeDivide(actual, budget) * 100);

      if (percentUsed >= 100) {
        alerts.push({
          type: "exceeded",
          category: b.category?.name || "Unknown",
          budget,
          actual,
          percentUsed,
          message: `${b.category?.name} exceeded by ${formatINR(actual - budget)}`,
          priority: 1,
        });
      } else if (percentUsed >= 80) {
        alerts.push({
          type: "warning",
          category: b.category?.name || "Unknown",
          budget,
          actual,
          percentUsed,
          message: `${b.category?.name} at ${percentUsed}% - ${formatINR(budget - actual)} remaining`,
          priority: 2,
        });
      } else if (percentUsed >= 60 && daysPassed < daysInMonth / 2) {
        alerts.push({
          type: "approaching",
          category: b.category?.name || "Unknown",
          budget,
          actual,
          percentUsed,
          message: `${b.category?.name} already at ${percentUsed}% with half the month remaining`,
          priority: 3,
        });
      }
    });

    alerts.sort((a, b) => a.priority - b.priority);

    return {
      success: true,
      data: {
        alerts,
        exceededCount: alerts.filter(a => a.type === "exceeded").length,
        warningCount: alerts.filter(a => a.type === "warning").length,
        approachingCount: alerts.filter(a => a.type === "approaching").length,
        month: format(now, "MMMM yyyy"),
        daysRemaining: daysInMonth - daysPassed,
      },
      explanation: alerts.length > 0 
        ? `Found ${alerts.length} budget alerts for ${format(now, "MMMM")}`
        : "No budget alerts - you're on track!",
    };
  } catch (error) {
    return { success: false, error: `Failed to get budget alerts: ${getErrorMessage(error)}` };
  }
}

/**
 * AI Tool: Suggest budget based on spending history
 */
export async function suggestBudget(
  userId: string,
  params: {
    monthsToAnalyze?: number;
    targetSavings?: number;
  }
): Promise<ToolResult> {
  try {
    const now = new Date();
    const monthsBack = params.monthsToAnalyze || 3;
    const startDate = subMonths(now, monthsBack);

    const expenses = await db.expense.findMany({
      where: {
        userId,
        date: { gte: startDate },
        deletedAt: null,
      },
      include: { category: true },
    });

    // Calculate monthly averages by category
    const monthlyByCategory: Record<string, Record<string, number>> = {};
    const monthKeys = new Set<string>();

    expenses.forEach((exp) => {
      const monthKey = format(exp.date, "yyyy-MM");
      const catName = exp.category?.name || "Uncategorized";
      
      monthKeys.add(monthKey);
      
      if (!monthlyByCategory[catName]) {
        monthlyByCategory[catName] = {};
      }
      if (!monthlyByCategory[catName][monthKey]) {
        monthlyByCategory[catName][monthKey] = 0;
      }
      monthlyByCategory[catName][monthKey] += Number(exp.amount);
    });

    const totalMonths = Math.max(monthKeys.size, 1);

    // Calculate suggested budgets
    const categoryBudgets = Object.entries(monthlyByCategory).map(([category, months]) => {
      const values = Object.values(months);
      const avg = values.reduce((a, b) => a + b, 0) / totalMonths;
      const max = Math.max(...values);
      
      // Suggest slightly above average to account for variation
      const suggested = Math.ceil((avg * 1.1) / 100) * 100; // Round up to nearest 100
      
      return {
        category,
        averageSpend: avg,
        maxSpend: max,
        suggestedBudget: suggested,
        reasoning: `Based on ${totalMonths}-month average of ${formatINR(avg)}`,
      };
    }).sort((a, b) => b.suggestedBudget - a.suggestedBudget);

    const totalSuggested = categoryBudgets.reduce((sum, c) => sum + c.suggestedBudget, 0);

    // Apply savings target if provided
    let adjustedTotal = totalSuggested;
    let savingsNote = "";
    if (params.targetSavings && params.targetSavings > 0) {
      adjustedTotal = totalSuggested - params.targetSavings;
      savingsNote = ` (reduced by ${formatINR(params.targetSavings)} for savings)`;
    }

    return {
      success: true,
      data: {
        basedOnMonths: totalMonths,
        totalSuggestedBudget: adjustedTotal,
        categoryBudgets: categoryBudgets.slice(0, 15),
        targetSavings: params.targetSavings || 0,
        nextMonth: format(addMonths(now, 1), "MMMM yyyy"),
      },
      explanation: `Based on your ${totalMonths}-month spending history, I suggest a monthly budget of ${formatINR(adjustedTotal)}${savingsNote}`,
    };
  } catch (error) {
    return { success: false, error: `Failed to suggest budget: ${getErrorMessage(error)}` };
  }
}

// ============================================================================
// NEW ADVANCED TOOLS - ANALYTICS
// ============================================================================

/**
 * AI Tool: Compare spending between two periods
 */
export async function compareSpending(
  userId: string,
  params: {
    period1: { month: number; year: number };
    period2: { month: number; year: number };
  }
): Promise<ToolResult> {
  try {
    const getMonthExpenses = async (month: number, year: number) => {
      const start = new Date(year, month - 1, 1);
      const end = new Date(year, month, 0);
      
      const expenses = await db.expense.findMany({
        where: {
          userId,
          date: { gte: start, lte: end },
          deletedAt: null,
        },
        include: { category: true },
      });

      const total = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
      const byCategory: Record<string, number> = {};
      expenses.forEach(e => {
        const cat = e.category?.name || "Uncategorized";
        byCategory[cat] = (byCategory[cat] || 0) + Number(e.amount);
      });

      return {
        month,
        year,
        label: format(start, "MMM yyyy"),
        total,
        count: expenses.length,
        byCategory,
      };
    };

    const period1Data = await getMonthExpenses(params.period1.month, params.period1.year);
    const period2Data = await getMonthExpenses(params.period2.month, params.period2.year);

    const difference = period2Data.total - period1Data.total;
    const percentChange = period1Data.total > 0 
      ? Math.round((difference / period1Data.total) * 100) 
      : 0;

    // Compare categories
    const allCategories = new Set([
      ...Object.keys(period1Data.byCategory),
      ...Object.keys(period2Data.byCategory),
    ]);

    const categoryComparison = Array.from(allCategories).map(cat => {
      const p1 = period1Data.byCategory[cat] || 0;
      const p2 = period2Data.byCategory[cat] || 0;
      const diff = p2 - p1;
      const pctChange = p1 > 0 ? Math.round((diff / p1) * 100) : (p2 > 0 ? 100 : 0);
      
      return {
        category: cat,
        period1Amount: p1,
        period2Amount: p2,
        difference: diff,
        percentChange: pctChange,
        trend: diff > 0 ? "increased" : diff < 0 ? "decreased" : "unchanged",
      };
    }).sort((a, b) => Math.abs(b.difference) - Math.abs(a.difference));

    const increased = categoryComparison.filter(c => c.difference > 0);
    const decreased = categoryComparison.filter(c => c.difference < 0);

    return {
      success: true,
      data: {
        period1: period1Data,
        period2: period2Data,
        totalDifference: difference,
        percentChange,
        trend: difference > 0 ? "increased" : difference < 0 ? "decreased" : "unchanged",
        categoryComparison,
        insights: [
          `Spending ${difference >= 0 ? "increased" : "decreased"} by ${formatINR(Math.abs(difference))} (${Math.abs(percentChange)}%)`,
          increased.length > 0 ? `Categories with increased spending: ${increased.slice(0, 3).map(c => c.category).join(", ")}` : null,
          decreased.length > 0 ? `Categories with decreased spending: ${decreased.slice(0, 3).map(c => c.category).join(", ")}` : null,
        ].filter(Boolean),
      },
      explanation: `Comparing ${period1Data.label} (${formatINR(period1Data.total)}) vs ${period2Data.label} (${formatINR(period2Data.total)}): ${percentChange >= 0 ? "+" : ""}${percentChange}%`,
    };
  } catch (error) {
    return { success: false, error: `Failed to compare spending: ${getErrorMessage(error)}` };
  }
}

/**
 * AI Tool: Get spending trends over time
 */
export async function getSpendingTrends(
  userId: string,
  params: {
    months?: number;
  }
): Promise<ToolResult> {
  try {
    const now = new Date();
    const monthsBack = params.months || 6;
    const startDate = subMonths(now, monthsBack);

    const expenses = await db.expense.findMany({
      where: {
        userId,
        date: { gte: startDate },
        deletedAt: null,
      },
      include: { category: true },
      orderBy: { date: "asc" },
    });

    // Group by month
    const monthlyData: Record<string, { total: number; count: number; byCategory: Record<string, number> }> = {};

    expenses.forEach(exp => {
      const monthKey = format(exp.date, "yyyy-MM");
      if (!monthlyData[monthKey]) {
        monthlyData[monthKey] = { total: 0, count: 0, byCategory: {} };
      }
      monthlyData[monthKey].total += Number(exp.amount);
      monthlyData[monthKey].count += 1;
      
      const cat = exp.category?.name || "Uncategorized";
      monthlyData[monthKey].byCategory[cat] = (monthlyData[monthKey].byCategory[cat] || 0) + Number(exp.amount);
    });

    const months = Object.entries(monthlyData)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, data]) => ({
        month,
        label: format(parseISO(month + "-01"), "MMM yyyy"),
        ...data,
      }));

    // Calculate trend
    const totals = months.map(m => m.total);
    const avgSpend = safeDivide(totals.reduce((a, b) => a + b, 0), totals.length);
    
    // Simple linear regression for trend
    let trend: "increasing" | "decreasing" | "stable" = "stable";
    if (months.length >= 2) {
      const firstHalf = totals.slice(0, Math.floor(totals.length / 2));
      const secondHalf = totals.slice(Math.floor(totals.length / 2));
      const firstAvg = safeDivide(firstHalf.reduce((a, b) => a + b, 0), firstHalf.length);
      const secondAvg = safeDivide(secondHalf.reduce((a, b) => a + b, 0), secondHalf.length);
      const change = safeDivide(secondAvg - firstAvg, firstAvg) * 100;
      
      if (change > 10) trend = "increasing";
      else if (change < -10) trend = "decreasing";
    }

    const highest = months.length > 0 
      ? months.reduce((max, m) => m.total > max.total ? m : max, months[0]) 
      : null;
    const lowest = months.length > 0 
      ? months.reduce((min, m) => m.total < min.total ? m : min, months[0]) 
      : null;

    return {
      success: true,
      data: {
        months,
        trend,
        averageMonthlySpend: avgSpend,
        highestMonth: highest ? { month: highest.label, amount: highest.total } : null,
        lowestMonth: lowest ? { month: lowest.label, amount: lowest.total } : null,
        totalAnalyzed: expenses.length,
      },
      explanation: `Spending trend over ${months.length} months: ${trend}. Average monthly spend: ${formatINR(avgSpend)}`,
    };
  } catch (error) {
    return { success: false, error: `Failed to get spending trends: ${getErrorMessage(error)}` };
  }
}

/**
 * AI Tool: Analyze payment methods
 */
export async function getPaymentModeAnalysis(
  userId: string,
  params: {
    period?: "month" | "quarter" | "year";
  }
): Promise<ToolResult> {
  try {
    const now = new Date();
    let start: Date;
    let end: Date;

    switch (params.period) {
      case "quarter":
        start = startOfQuarter(now);
        end = endOfQuarter(now);
        break;
      case "year":
        start = startOfYear(now);
        end = endOfYear(now);
        break;
      default:
        start = startOfMonth(now);
        end = endOfMonth(now);
    }

    const expenses = await db.expense.findMany({
      where: {
        userId,
        date: { gte: start, lte: end },
        deletedAt: null,
      },
    });

    const modeStats: Record<string, { total: number; count: number; amounts: number[] }> = {};
    
    expenses.forEach(exp => {
      const mode = exp.paymentMode || "OTHER";
      if (!modeStats[mode]) {
        modeStats[mode] = { total: 0, count: 0, amounts: [] };
      }
      modeStats[mode].total += Number(exp.amount);
      modeStats[mode].count += 1;
      modeStats[mode].amounts.push(Number(exp.amount));
    });

    const grandTotal = Object.values(modeStats).reduce((sum, m) => sum + m.total, 0);

    const modes = Object.entries(modeStats)
      .map(([mode, data]) => ({
        mode,
        total: data.total,
        count: data.count,
        percentage: Math.round(safeDivide(data.total, grandTotal) * 100),
        avgTransaction: safeDivide(data.total, data.count),
        minTransaction: data.amounts.length > 0 ? Math.min(...data.amounts) : 0,
        maxTransaction: data.amounts.length > 0 ? Math.max(...data.amounts) : 0,
      }))
      .sort((a, b) => b.total - a.total);

    const preferredMode = modes[0];

    return {
      success: true,
      data: {
        modes,
        grandTotal,
        preferredMode: preferredMode?.mode,
        insights: [
          `${preferredMode?.mode} is your most used payment method (${preferredMode?.percentage}% of spending)`,
          modes.find(m => m.mode === "CREDIT_CARD") 
            ? `Credit card spending: ${formatINR(modes.find(m => m.mode === "CREDIT_CARD")!.total)}`
            : null,
          modes.find(m => m.mode === "UPI")
            ? `UPI transactions: ${modes.find(m => m.mode === "UPI")!.count} with avg ${formatINR(modes.find(m => m.mode === "UPI")!.avgTransaction)}`
            : null,
        ].filter(Boolean),
      },
      explanation: `Payment mode analysis: ${preferredMode?.mode} is your preferred method with ${formatINR(preferredMode?.total || 0)} (${preferredMode?.percentage}%)`,
    };
  } catch (error) {
    return { success: false, error: `Failed to analyze payment modes: ${getErrorMessage(error)}` };
  }
}

/**
 * AI Tool: Analyze merchants/vendors
 */
export async function getMerchantAnalysis(
  userId: string,
  params: {
    limit?: number;
    period?: "month" | "quarter" | "year";
  }
): Promise<ToolResult> {
  try {
    const now = new Date();
    let start: Date;
    let end: Date;

    switch (params.period) {
      case "quarter":
        start = startOfQuarter(now);
        end = endOfQuarter(now);
        break;
      case "year":
        start = startOfYear(now);
        end = endOfYear(now);
        break;
      default:
        start = startOfMonth(now);
        end = endOfMonth(now);
    }

    const expenses = await db.expense.findMany({
      where: {
        userId,
        date: { gte: start, lte: end },
        deletedAt: null,
        merchantName: { not: null },
      },
      include: { category: true },
    });

    const merchantStats: Record<string, {
      total: number;
      count: number;
      amounts: number[];
      category: string;
      lastVisit: Date;
    }> = {};

    expenses.forEach(exp => {
      const merchant = exp.merchantName || "Unknown";
      if (!merchantStats[merchant]) {
        merchantStats[merchant] = {
          total: 0,
          count: 0,
          amounts: [],
          category: exp.category?.name || "Uncategorized",
          lastVisit: exp.date,
        };
      }
      merchantStats[merchant].total += Number(exp.amount);
      merchantStats[merchant].count += 1;
      merchantStats[merchant].amounts.push(Number(exp.amount));
      if (exp.date > merchantStats[merchant].lastVisit) {
        merchantStats[merchant].lastVisit = exp.date;
      }
    });

    const grandTotal = Object.values(merchantStats).reduce((sum, m) => sum + m.total, 0);

    const merchants = Object.entries(merchantStats)
      .map(([name, data]) => ({
        name,
        total: data.total,
        count: data.count,
        percentage: Math.round(safeDivide(data.total, grandTotal) * 100),
        avgTransaction: safeDivide(data.total, data.count),
        category: data.category,
        lastVisit: format(data.lastVisit, "yyyy-MM-dd"),
        frequency: `${data.count} visits`,
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, clampLimit(params.limit, 10));

    const topMerchant = merchants[0];
    const frequentMerchant = [...merchants].sort((a, b) => b.count - a.count)[0];

    return {
      success: true,
      data: {
        merchants,
        grandTotal,
        topByAmount: topMerchant?.name,
        topByFrequency: frequentMerchant?.name,
        totalMerchants: Object.keys(merchantStats).length,
        insights: [
          `Top merchant: ${topMerchant?.name} with ${formatINR(topMerchant?.total || 0)} (${topMerchant?.count} visits)`,
          frequentMerchant && frequentMerchant.name !== topMerchant?.name
            ? `Most frequent: ${frequentMerchant.name} (${frequentMerchant.count} visits)`
            : null,
        ].filter(Boolean),
      },
      explanation: `Analyzed spending at ${Object.keys(merchantStats).length} merchants. Top: ${topMerchant?.name} (${formatINR(topMerchant?.total || 0)})`,
    };
  } catch (error) {
    return { success: false, error: `Failed to analyze merchants: ${getErrorMessage(error)}` };
  }
}

// ============================================================================
// NEW ADVANCED TOOLS - SEARCH & LOOKUP
// ============================================================================

/**
 * AI Tool: Search expenses with natural language
 */
export async function searchExpenses(
  userId: string,
  params: {
    query?: string;
    category?: string;
    merchant?: string;
    minAmount?: number;
    maxAmount?: number;
    startDate?: string;
    endDate?: string;
    paymentMode?: string;
    limit?: number;
  }
): Promise<ToolResult> {
  try {
    const where: Record<string, unknown> = {
      userId,
      deletedAt: null,
    };

    // Category filter
    if (params.category) {
      const category = await db.category.findFirst({
        where: {
          OR: [
            { userId, name: { contains: params.category, mode: "insensitive" } },
            { isSystem: true, name: { contains: params.category, mode: "insensitive" } },
          ],
        },
      });
      if (category) {
        where.categoryId = category.id;
      }
    }

    // Merchant filter
    if (params.merchant) {
      where.merchantName = { contains: params.merchant, mode: "insensitive" };
    }

    // Amount filter
    if (params.minAmount || params.maxAmount) {
      where.amount = {};
      if (params.minAmount) (where.amount as Record<string, number>).gte = params.minAmount;
      if (params.maxAmount) (where.amount as Record<string, number>).lte = params.maxAmount;
    }

    // Date filter
    if (params.startDate || params.endDate) {
      where.date = {};
      if (params.startDate) (where.date as Record<string, Date>).gte = new Date(params.startDate);
      if (params.endDate) (where.date as Record<string, Date>).lte = new Date(params.endDate);
    }

    // Payment mode filter
    if (params.paymentMode) {
      where.paymentMode = params.paymentMode;
    }

    // Description/notes search
    if (params.query) {
      where.OR = [
        { description: { contains: params.query, mode: "insensitive" } },
        { notes: { contains: params.query, mode: "insensitive" } },
        { merchantName: { contains: params.query, mode: "insensitive" } },
      ];
    }

    const expenses = await db.expense.findMany({
      where: where as Prisma.ExpenseWhereInput,
      include: { category: true },
      orderBy: { date: "desc" },
      take: params.limit || 20,
    });

    const total = expenses.reduce((sum, e) => sum + Number(e.amount), 0);

    return {
      success: true,
      data: {
        expenses: expenses.map(e => ({
          id: e.id,
          amount: Number(e.amount),
          date: format(e.date, "yyyy-MM-dd"),
          category: e.category?.name || "Uncategorized",
          merchant: e.merchantName,
          description: e.description,
          paymentMode: e.paymentMode,
        })),
        count: expenses.length,
        total,
        searchCriteria: {
          category: params.category,
          merchant: params.merchant,
          dateRange: params.startDate || params.endDate ? `${params.startDate || "..."} to ${params.endDate || "..."}` : null,
          amountRange: params.minAmount || params.maxAmount ? `${formatINR(params.minAmount || 0)} - ${formatINR(params.maxAmount || Infinity)}` : null,
        },
      },
      explanation: `Found ${expenses.length} expenses totaling ${formatINR(total)}`,
    };
  } catch (error) {
    return { success: false, error: `Failed to search expenses: ${getErrorMessage(error)}` };
  }
}

/**
 * AI Tool: Get detailed expense information
 */
export async function getExpenseDetails(
  userId: string,
  params: {
    expenseId?: string;
    description?: string;
  }
): Promise<ToolResult> {
  try {
    let expense;

    if (params.expenseId) {
      expense = await db.expense.findFirst({
        where: { id: params.expenseId, userId, deletedAt: null },
        include: {
          category: true,
          merchant: true,
          schedule: true,
          refundOf: true,
          refunds: true,
        },
      });
    } else if (params.description) {
      expense = await db.expense.findFirst({
        where: {
          userId,
          deletedAt: null,
          OR: [
            { description: { contains: params.description, mode: "insensitive" } },
            { merchantName: { contains: params.description, mode: "insensitive" } },
          ],
        },
        include: {
          category: true,
          merchant: true,
          schedule: true,
          refundOf: true,
          refunds: true,
        },
        orderBy: { date: "desc" },
      });
    }

    if (!expense) {
      return { success: false, error: "Expense not found" };
    }

    const netAmount = Number(expense.amount) - 
      expense.refunds.reduce((sum, r) => sum + Number(r.amount), 0);

    return {
      success: true,
      data: {
        id: expense.id,
        amount: Number(expense.amount),
        netAmount,
        date: format(expense.date, "yyyy-MM-dd"),
        category: expense.category?.name || "Uncategorized",
        merchant: expense.merchantName || expense.merchant?.name,
        description: expense.description,
        notes: expense.notes,
        paymentMode: expense.paymentMode,
        isRecurring: !!expense.scheduleId,
        scheduleName: expense.schedule?.name,
        isRefund: expense.isRefund,
        hasRefunds: expense.refunds.length > 0,
        refundAmount: expense.refunds.reduce((sum, r) => sum + Number(r.amount), 0),
        tags: expense.tags,
        location: expense.location,
        createdAt: format(expense.createdAt, "yyyy-MM-dd HH:mm"),
      },
      explanation: `Expense details: ${formatINR(Number(expense.amount))} at ${expense.merchantName || expense.category?.name} on ${format(expense.date, "MMM d, yyyy")}`,
    };
  } catch (error) {
    return { success: false, error: `Failed to get expense details: ${getErrorMessage(error)}` };
  }
}

// ============================================================================
// NEW ADVANCED TOOLS - INDIA SPECIFIC
// ============================================================================

/**
 * AI Tool: Get Indian fiscal year analysis
 */
export async function getFiscalYearAnalysis(
  userId: string,
  params: {
    fiscalYear?: string; // e.g., "2025-26"
  }
): Promise<ToolResult> {
  try {
    const now = new Date();
    let fy = getIndianFiscalYear(now);
    
    if (params.fiscalYear) {
      const [startYear] = params.fiscalYear.split("-").map(Number);
      fy = {
        start: new Date(startYear, 3, 1),
        end: new Date(startYear + 1, 2, 31),
        label: `FY ${params.fiscalYear}`,
      };
    }

    const expenses = await db.expense.findMany({
      where: {
        userId,
        date: { gte: fy.start, lte: fy.end },
        deletedAt: null,
      },
      include: { category: true },
    });

    const total = expenses.reduce((sum, e) => sum + Number(e.amount), 0);

    // Quarter breakdown (Q1: Apr-Jun, Q2: Jul-Sep, Q3: Oct-Dec, Q4: Jan-Mar)
    const quarters: Record<string, { total: number; count: number }> = {
      Q1: { total: 0, count: 0 },
      Q2: { total: 0, count: 0 },
      Q3: { total: 0, count: 0 },
      Q4: { total: 0, count: 0 },
    };

    expenses.forEach(exp => {
      const month = exp.date.getMonth();
      let quarter: string;
      if (month >= 3 && month <= 5) quarter = "Q1";
      else if (month >= 6 && month <= 8) quarter = "Q2";
      else if (month >= 9 && month <= 11) quarter = "Q3";
      else quarter = "Q4";
      
      quarters[quarter].total += Number(exp.amount);
      quarters[quarter].count += 1;
    });

    // Category breakdown
    const byCategory: Record<string, number> = {};
    expenses.forEach(exp => {
      const cat = exp.category?.name || "Uncategorized";
      byCategory[cat] = (byCategory[cat] || 0) + Number(exp.amount);
    });

    const topCategories = Object.entries(byCategory)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([name, amount]) => ({
        name,
        amount,
        percentage: Math.round(safeDivide(amount, total) * 100),
      }));

    return {
      success: true,
      data: {
        fiscalYear: fy.label,
        period: {
          start: format(fy.start, "yyyy-MM-dd"),
          end: format(fy.end, "yyyy-MM-dd"),
        },
        totalSpend: total,
        transactionCount: expenses.length,
        quarterBreakdown: Object.entries(quarters).map(([q, data]) => ({
          quarter: q,
          label: q === "Q1" ? "Apr-Jun" : q === "Q2" ? "Jul-Sep" : q === "Q3" ? "Oct-Dec" : "Jan-Mar",
          total: data.total,
          count: data.count,
          percentage: Math.round(safeDivide(data.total, total) * 100),
        })),
        topCategories,
        monthlyAverage: safeDivide(total, 12),
      },
      explanation: `${fy.label} Analysis: Total spend ${formatINR(total)} across ${expenses.length} transactions`,
    };
  } catch (error) {
    return { success: false, error: `Failed to analyze fiscal year: ${getErrorMessage(error)}` };
  }
}

/**
 * AI Tool: Get EMI and loan summary
 */
export async function getEMISummary(
  userId: string,
  params: Record<string, never>
): Promise<ToolResult> {
  try {
    // Get EMI-related recurring schedules
    const emiSchedules = await db.recurringSchedule.findMany({
      where: {
        userId,
        isActive: true,
        OR: [
          { name: { contains: "EMI", mode: "insensitive" } },
          { name: { contains: "loan", mode: "insensitive" } },
          { category: { name: { contains: "EMI", mode: "insensitive" } } },
        ],
      },
      include: { category: true, expenses: true },
    });

    const emis = emiSchedules.map(s => {
      const paidExpenses = s.expenses.filter(e => !e.deletedAt);
      const totalPaid = paidExpenses.reduce((sum, e) => sum + Number(e.amount), 0);
      const monthlyAmount = Number(s.amount);
      
      // Estimate remaining if end date exists
      let remainingPayments = null;
      let remainingAmount = null;
      if (s.endDate) {
        const monthsRemaining = Math.max(0, differenceInDays(s.endDate, new Date()) / 30);
        remainingPayments = Math.ceil(monthsRemaining);
        remainingAmount = remainingPayments * monthlyAmount;
      }

      return {
        name: s.name,
        monthlyAmount,
        category: s.category?.name || "EMI",
        startDate: format(s.startDate, "yyyy-MM-dd"),
        endDate: s.endDate ? format(s.endDate, "yyyy-MM-dd") : "Ongoing",
        nextPayment: s.nextRunDate ? format(s.nextRunDate, "yyyy-MM-dd") : null,
        totalPaid,
        paidCount: paidExpenses.length,
        remainingPayments,
        remainingAmount,
      };
    });

    const totalMonthlyEMI = emis.reduce((sum, e) => sum + e.monthlyAmount, 0);
    const totalPaidAllTime = emis.reduce((sum, e) => sum + e.totalPaid, 0);

    return {
      success: true,
      data: {
        emis,
        totalMonthlyEMI,
        totalPaidAllTime,
        emiCount: emis.length,
        insights: [
          `You have ${emis.length} active EMIs totaling ${formatINR(totalMonthlyEMI)}/month`,
          `Total paid across all EMIs: ${formatINR(totalPaidAllTime)}`,
        ],
      },
      explanation: `EMI Summary: ${emis.length} active EMIs with monthly outflow of ${formatINR(totalMonthlyEMI)}`,
    };
  } catch (error) {
    return { success: false, error: `Failed to get EMI summary: ${getErrorMessage(error)}` };
  }
}

/**
 * AI Tool: Get investment/SIP summary
 */
export async function getInvestmentSummary(
  userId: string,
  params: {
    period?: "month" | "quarter" | "year" | "fiscalYear";
  }
): Promise<ToolResult> {
  try {
    const now = new Date();
    let start: Date;
    let end: Date;
    let periodLabel: string;

    switch (params.period) {
      case "quarter":
        start = startOfQuarter(now);
        end = endOfQuarter(now);
        periodLabel = `Q${Math.ceil((now.getMonth() + 1) / 3)} ${now.getFullYear()}`;
        break;
      case "year":
        start = startOfYear(now);
        end = endOfYear(now);
        periodLabel = `Year ${now.getFullYear()}`;
        break;
      case "fiscalYear":
        const fy = getIndianFiscalYear(now);
        start = fy.start;
        end = fy.end;
        periodLabel = fy.label;
        break;
      default:
        start = startOfMonth(now);
        end = endOfMonth(now);
        periodLabel = format(now, "MMMM yyyy");
    }

    // Find investment-related categories
    const investmentCategories = await db.category.findMany({
      where: {
        OR: [
          { name: { contains: "SIP", mode: "insensitive" } },
          { name: { contains: "Mutual", mode: "insensitive" } },
          { name: { contains: "Investment", mode: "insensitive" } },
          { name: { contains: "Stock", mode: "insensitive" } },
          { name: { contains: "PPF", mode: "insensitive" } },
          { name: { contains: "NPS", mode: "insensitive" } },
          { name: { contains: "FD", mode: "insensitive" } },
          { name: { contains: "RD", mode: "insensitive" } },
        ],
      },
    });

    const categoryIds = investmentCategories.map(c => c.id);

    const investments = await db.expense.findMany({
      where: {
        userId,
        date: { gte: start, lte: end },
        deletedAt: null,
        categoryId: { in: categoryIds },
      },
      include: { category: true },
    });

    const total = investments.reduce((sum, e) => sum + Number(e.amount), 0);

    const byType: Record<string, number> = {};
    investments.forEach(inv => {
      const type = inv.category?.name || "Other Investment";
      byType[type] = (byType[type] || 0) + Number(inv.amount);
    });

    const breakdown = Object.entries(byType)
      .sort(([, a], [, b]) => b - a)
      .map(([type, amount]) => ({
        type,
        amount,
        percentage: Math.round(safeDivide(amount, total) * 100),
      }));

    // Get recurring investment schedules
    const recurringInvestments = await db.recurringSchedule.findMany({
      where: {
        userId,
        isActive: true,
        categoryId: { in: categoryIds },
      },
      include: { category: true },
    });

    const monthlySIP = recurringInvestments.reduce((sum, s) => sum + Number(s.amount), 0);

    return {
      success: true,
      data: {
        period: periodLabel,
        totalInvested: total,
        transactionCount: investments.length,
        breakdown,
        monthlySIPAmount: monthlySIP,
        activeSIPCount: recurringInvestments.length,
        sips: recurringInvestments.map(s => ({
          name: s.name,
          amount: Number(s.amount),
          category: s.category?.name,
          nextDate: s.nextRunDate ? format(s.nextRunDate, "yyyy-MM-dd") : null,
        })),
        insights: [
          `Total invested in ${periodLabel}: ${formatINR(total)}`,
          `Monthly SIP commitment: ${formatINR(monthlySIP)}`,
          `${recurringInvestments.length} active SIPs`,
        ],
      },
      explanation: `Investment Summary for ${periodLabel}: ${formatINR(total)} invested across ${investments.length} transactions`,
    };
  } catch (error) {
    return { success: false, error: `Failed to get investment summary: ${getErrorMessage(error)}` };
  }
}

// ============================================================================
// NEW ADVANCED TOOLS - SMART AUTOMATION
// ============================================================================

/**
 * AI Tool: Detect recurring spending patterns
 */
export async function detectRecurringPatterns(
  userId: string,
  params: {
    minOccurrences?: number;
    confidenceThreshold?: number;
  }
): Promise<ToolResult> {
  try {
    const sixMonthsAgo = subMonths(new Date(), 6);
    const minOccurrences = params.minOccurrences || 3;

    const expenses = await db.expense.findMany({
      where: {
        userId,
        date: { gte: sixMonthsAgo },
        deletedAt: null,
        scheduleId: null, // Only non-scheduled expenses
      },
      include: { category: true },
      orderBy: { date: "asc" },
    });

    // Group by merchant + approximate amount
    const patterns: Record<string, {
      merchant: string;
      amounts: number[];
      dates: Date[];
      category: string;
    }> = {};

    expenses.forEach(exp => {
      if (!exp.merchantName) return;
      
      const amount = Number(exp.amount);
      // Round amount to nearest 50 for grouping similar amounts
      const roundedAmount = Math.round(amount / 50) * 50;
      const key = `${exp.merchantName.toLowerCase()}_${roundedAmount}`;
      
      if (!patterns[key]) {
        patterns[key] = {
          merchant: exp.merchantName,
          amounts: [],
          dates: [],
          category: exp.category?.name || "Uncategorized",
        };
      }
      
      patterns[key].amounts.push(amount);
      patterns[key].dates.push(exp.date);
    });

    // Analyze patterns
    const detectedPatterns = Object.values(patterns)
      .filter(p => p.dates.length >= minOccurrences)
      .map(p => {
        const avgAmount = p.amounts.reduce((a, b) => a + b, 0) / p.amounts.length;
        const intervals: number[] = [];
        
        for (let i = 1; i < p.dates.length; i++) {
          intervals.push(differenceInDays(p.dates[i], p.dates[i - 1]));
        }
        
        const avgInterval = safeDivide(
          intervals.reduce((a, b) => a + b, 0), 
          intervals.length
        );
        
        // Determine frequency
        let frequency: string;
        let recurrenceType: string;
        if (avgInterval <= 3) { frequency = "daily"; recurrenceType = "DAILY"; }
        else if (avgInterval >= 5 && avgInterval <= 9) { frequency = "weekly"; recurrenceType = "WEEKLY"; }
        else if (avgInterval >= 25 && avgInterval <= 35) { frequency = "monthly"; recurrenceType = "MONTHLY_DATE"; }
        else if (avgInterval >= 85 && avgInterval <= 95) { frequency = "quarterly"; recurrenceType = "QUARTERLY"; }
        else { frequency = `every ${Math.round(avgInterval)} days`; recurrenceType = "EVERY_N_DAYS"; }

        // Calculate confidence based on consistency
        const intervalStdDev = calculateStdDev(intervals).stdDev;
        const confidence = Math.max(0, Math.min(100, 100 - safeDivide(intervalStdDev, avgInterval) * 100));

        return {
          merchant: p.merchant,
          category: p.category,
          averageAmount: avgAmount,
          frequency,
          recurrenceType,
          occurrences: p.dates.length,
          lastDate: format(p.dates[p.dates.length - 1], "yyyy-MM-dd"),
          avgIntervalDays: Math.round(avgInterval),
          confidence: Math.round(confidence),
        };
      })
      .filter(p => p.confidence >= (params.confidenceThreshold || 60))
      .sort((a, b) => b.confidence - a.confidence);

    return {
      success: true,
      data: {
        patterns: detectedPatterns.slice(0, 10),
        totalDetected: detectedPatterns.length,
        analyzedExpenses: expenses.length,
        insights: detectedPatterns.length > 0 
          ? [
              `Found ${detectedPatterns.length} potential recurring patterns`,
              `Top pattern: ${detectedPatterns[0]?.merchant} (${detectedPatterns[0]?.frequency}, ~${formatINR(detectedPatterns[0]?.averageAmount || 0)})`,
            ]
          : ["No clear recurring patterns detected"],
      },
      explanation: detectedPatterns.length > 0
        ? `Detected ${detectedPatterns.length} recurring spending patterns from ${expenses.length} expenses`
        : `No recurring patterns found in ${expenses.length} expenses`,
    };
  } catch (error) {
    return { success: false, error: `Failed to detect patterns: ${getErrorMessage(error)}` };
  }
}

/**
 * AI Tool: Find potential duplicate expenses
 */
export async function findDuplicates(
  userId: string,
  params: {
    days?: number;
    amountTolerance?: number;
  }
): Promise<ToolResult> {
  try {
    const daysBack = params.days || 30;
    const tolerance = params.amountTolerance || 0.01; // 1% tolerance
    const startDate = subDays(new Date(), daysBack);

    const expenses = await db.expense.findMany({
      where: {
        userId,
        date: { gte: startDate },
        deletedAt: null,
      },
      include: { category: true },
      orderBy: { date: "desc" },
    });

    const duplicateGroups: Array<{
      expenses: typeof expenses;
      reason: string;
      confidence: number;
    }> = [];

    // Check for duplicates
    for (let i = 0; i < expenses.length; i++) {
      for (let j = i + 1; j < expenses.length; j++) {
        const exp1 = expenses[i];
        const exp2 = expenses[j];

        // Same day, same amount
        if (
          isSameDay(exp1.date, exp2.date) &&
          Math.abs(Number(exp1.amount) - Number(exp2.amount)) / Number(exp1.amount) <= tolerance
        ) {
          // Check if not already in a group
          const existingGroup = duplicateGroups.find(g => 
            g.expenses.some(e => e.id === exp1.id || e.id === exp2.id)
          );

          if (existingGroup) {
            if (!existingGroup.expenses.find(e => e.id === exp1.id)) {
              existingGroup.expenses.push(exp1);
            }
            if (!existingGroup.expenses.find(e => e.id === exp2.id)) {
              existingGroup.expenses.push(exp2);
            }
          } else {
            let confidence = 70;
            let reason = "Same amount on same day";
            
            if (exp1.merchantName && exp1.merchantName === exp2.merchantName) {
              confidence += 20;
              reason = "Same merchant, amount, and day";
            }
            if (exp1.categoryId === exp2.categoryId) {
              confidence += 10;
            }

            duplicateGroups.push({
              expenses: [exp1, exp2],
              reason,
              confidence,
            });
          }
        }
      }
    }

    const formattedDuplicates = duplicateGroups.map(g => ({
      reason: g.reason,
      confidence: g.confidence,
      count: g.expenses.length,
      totalAmount: g.expenses.reduce((sum, e) => sum + Number(e.amount), 0),
      expenses: g.expenses.map(e => ({
        id: e.id,
        amount: Number(e.amount),
        date: format(e.date, "yyyy-MM-dd"),
        merchant: e.merchantName,
        category: e.category?.name,
      })),
    })).sort((a, b) => b.confidence - a.confidence);

    return {
      success: true,
      data: {
        duplicateGroups: formattedDuplicates.slice(0, 10),
        totalGroups: duplicateGroups.length,
        potentialSavings: formattedDuplicates.reduce((sum, g) => 
          sum + (g.totalAmount - g.totalAmount / g.count), 0
        ),
        analyzedExpenses: expenses.length,
        period: `Last ${daysBack} days`,
      },
      explanation: duplicateGroups.length > 0
        ? `Found ${duplicateGroups.length} potential duplicate groups in ${expenses.length} expenses`
        : `No duplicates found in ${expenses.length} expenses`,
    };
  } catch (error) {
    return { success: false, error: `Failed to find duplicates: ${getErrorMessage(error)}` };
  }
}

/**
 * AI Tool: Suggest categories for uncategorized expenses
 */
export async function suggestCategories(
  userId: string,
  params: {
    limit?: number;
  }
): Promise<ToolResult> {
  try {
    // Get uncategorized expenses
    const uncategorized = await db.expense.findMany({
      where: {
        userId,
        deletedAt: null,
        categoryId: null,
      },
      orderBy: { date: "desc" },
      take: params.limit || 20,
    });

    if (uncategorized.length === 0) {
      return {
        success: true,
        data: { suggestions: [], message: "All expenses are categorized!" },
        explanation: "Great job! All your expenses are already categorized.",
      };
    }

    // Get historical categorization patterns
    const categorizedExpenses = await db.expense.findMany({
      where: {
        userId,
        deletedAt: null,
        categoryId: { not: null },
        merchantName: { not: null },
      },
      include: { category: true },
    });

    // Build merchant -> category mapping
    const merchantCategories: Record<string, { categoryId: string; categoryName: string; count: number }> = {};
    categorizedExpenses.forEach(exp => {
      if (!exp.merchantName || !exp.category) return;
      const key = exp.merchantName.toLowerCase();
      if (!merchantCategories[key] || merchantCategories[key].count < 1) {
        merchantCategories[key] = {
          categoryId: exp.categoryId!,
          categoryName: exp.category.name,
          count: 1,
        };
      } else {
        merchantCategories[key].count++;
      }
    });

    // Generate suggestions
    const suggestions = uncategorized.map(exp => {
      const merchant = exp.merchantName?.toLowerCase();
      let suggestedCategory = null;
      let confidence = 0;
      let reason = "No suggestion available";

      if (merchant && merchantCategories[merchant]) {
        suggestedCategory = merchantCategories[merchant].categoryName;
        confidence = Math.min(95, 60 + merchantCategories[merchant].count * 5);
        reason = `Based on ${merchantCategories[merchant].count} previous ${suggestedCategory} transactions at ${exp.merchantName}`;
      } else if (merchant) {
        // Try partial match
        const partialMatch = Object.entries(merchantCategories).find(([key]) => 
          key.includes(merchant) || merchant.includes(key)
        );
        if (partialMatch) {
          suggestedCategory = partialMatch[1].categoryName;
          confidence = 50;
          reason = `Similar merchant name found in ${suggestedCategory}`;
        }
      }

      return {
        expenseId: exp.id,
        amount: Number(exp.amount),
        date: format(exp.date, "yyyy-MM-dd"),
        merchant: exp.merchantName,
        description: exp.description,
        suggestedCategory,
        confidence,
        reason,
      };
    });

    const withSuggestions = suggestions.filter(s => s.suggestedCategory);

    return {
      success: true,
      data: {
        suggestions,
        totalUncategorized: uncategorized.length,
        suggestionsFound: withSuggestions.length,
        noSuggestions: suggestions.length - withSuggestions.length,
      },
      explanation: `Found ${withSuggestions.length} category suggestions for ${uncategorized.length} uncategorized expenses`,
    };
  } catch (error) {
    return { success: false, error: `Failed to suggest categories: ${getErrorMessage(error)}` };
  }
}

// ============================================================================
// NEW ADVANCED TOOLS - SAVINGS & GOALS
// ============================================================================

/**
 * AI Tool: Get savings insights
 */
export async function getSavingsInsights(
  userId: string,
  params: {
    targetSavings?: number;
  }
): Promise<ToolResult> {
  try {
    const now = new Date();
    const threeMonthsAgo = subMonths(now, 3);

    const expenses = await db.expense.findMany({
      where: {
        userId,
        date: { gte: threeMonthsAgo },
        deletedAt: null,
      },
      include: { category: true },
    });

    // Calculate monthly averages
    const monthlyTotals: Record<string, number> = {};
    expenses.forEach(exp => {
      const monthKey = format(exp.date, "yyyy-MM");
      monthlyTotals[monthKey] = (monthlyTotals[monthKey] || 0) + Number(exp.amount);
    });

    const totalFromMonths = Object.values(monthlyTotals).reduce((a, b) => a + b, 0);
    const avgMonthlySpend = safeDivide(totalFromMonths, Math.max(Object.keys(monthlyTotals).length, 1));

    // Identify discretionary spending (non-essential categories)
    const discretionaryCategories = ["Food Delivery", "Swiggy/Zomato", "Entertainment", "Shopping", "Clothing", "Festival", "Dining Out"];
    const discretionaryExpenses = expenses.filter(exp => 
      discretionaryCategories.some(cat => 
        exp.category?.name?.toLowerCase().includes(cat.toLowerCase())
      )
    );

    const discretionaryTotal = discretionaryExpenses.reduce((sum, e) => sum + Number(e.amount), 0);
    const monthlyDiscretionary = safeDivide(discretionaryTotal, Math.max(Object.keys(monthlyTotals).length, 1));

    // Calculate potential savings (20% reduction in discretionary)
    const potentialSavings = monthlyDiscretionary * 0.2;

    // Specific recommendations
    const categorySpend: Record<string, number> = {};
    expenses.forEach(exp => {
      const cat = exp.category?.name || "Other";
      categorySpend[cat] = (categorySpend[cat] || 0) + Number(exp.amount);
    });

    const monthsAnalyzed = Object.keys(monthlyTotals).length;
    const recommendations = Object.entries(categorySpend)
      .filter(([cat]) => discretionaryCategories.some(dc => cat.toLowerCase().includes(dc.toLowerCase())))
      .map(([category, total]) => {
        const monthly = total / monthsAnalyzed;
        const suggestion = Math.round(monthly * 0.8); // 20% reduction
        return {
          category,
          currentMonthly: monthly,
          suggestedMonthly: suggestion,
          potentialSaving: monthly - suggestion,
          tip: getSavingTip(category),
        };
      })
      .filter(r => r.potentialSaving > 100)
      .sort((a, b) => b.potentialSaving - a.potentialSaving)
      .slice(0, 5);

    return {
      success: true,
      data: {
        avgMonthlySpend,
        monthlyDiscretionary,
        potentialMonthlySavings: potentialSavings,
        potentialYearlySavings: potentialSavings * 12,
        recommendations,
        targetSavings: params.targetSavings,
        feasibility: params.targetSavings 
          ? potentialSavings >= params.targetSavings ? "achievable" : "challenging"
          : null,
        insights: [
          `Your average monthly spend is ${formatINR(avgMonthlySpend)}`,
          `Discretionary spending: ${formatINR(monthlyDiscretionary)}/month (${Math.round(monthlyDiscretionary/avgMonthlySpend*100)}%)`,
          `Potential savings with 20% reduction: ${formatINR(potentialSavings)}/month`,
        ],
      },
      explanation: `Savings analysis: You could save up to ${formatINR(potentialSavings)} per month by reducing discretionary spending by 20%`,
    };
  } catch (error) {
    return { success: false, error: `Failed to get savings insights: ${getErrorMessage(error)}` };
  }
}

function getSavingTip(category: string): string {
  const tips: Record<string, string> = {
    "swiggy": "Cook at home 2 more times per week",
    "zomato": "Use subscription discounts or cook at home",
    "food delivery": "Batch cook on weekends to reduce orders",
    "shopping": "Wait 24 hours before non-essential purchases",
    "clothing": "Shop during sales or use cashback apps",
    "entertainment": "Use free alternatives or family sharing plans",
    "festival": "Plan and budget festival expenses in advance",
    "dining": "Limit dining out to once a week",
  };

  const key = Object.keys(tips).find(k => category.toLowerCase().includes(k));
  return key ? tips[key] : "Review if all expenses in this category are necessary";
}

/**
 * AI Tool: Get spending streak information
 */
export async function getSpendingStreak(
  userId: string,
  params: {
    dailyLimit?: number;
  }
): Promise<ToolResult> {
  try {
    const now = new Date();
    const thirtyDaysAgo = subDays(now, 30);

    const expenses = await db.expense.findMany({
      where: {
        userId,
        date: { gte: thirtyDaysAgo },
        deletedAt: null,
      },
      orderBy: { date: "desc" },
    });

    // Calculate daily totals
    const dailyTotals: Record<string, number> = {};
    expenses.forEach(exp => {
      const dayKey = format(exp.date, "yyyy-MM-dd");
      dailyTotals[dayKey] = (dailyTotals[dayKey] || 0) + Number(exp.amount);
    });

    const avgDaily = safeDivide(
      Object.values(dailyTotals).reduce((a, b) => a + b, 0),
      Math.max(Object.keys(dailyTotals).length, 1)
    );
    const dailyLimit = params.dailyLimit || avgDaily;

    // Calculate streak (days under limit)
    let currentStreak = 0;
    let longestStreak = 0;
    let underLimitDays = 0;
    
    for (let i = 0; i < 30; i++) {
      const date = subDays(now, i);
      const dayKey = format(date, "yyyy-MM-dd");
      const dayTotal = dailyTotals[dayKey] || 0;
      
      if (dayTotal <= dailyLimit) {
        if (i === currentStreak) currentStreak++;
        underLimitDays++;
      }
    }

    // Calculate longest streak
    let tempStreak = 0;
    for (let i = 29; i >= 0; i--) {
      const date = subDays(now, i);
      const dayKey = format(date, "yyyy-MM-dd");
      const dayTotal = dailyTotals[dayKey] || 0;
      
      if (dayTotal <= dailyLimit) {
        tempStreak++;
        longestStreak = Math.max(longestStreak, tempStreak);
      } else {
        tempStreak = 0;
      }
    }

    const successRate = Math.round(safeDivide(underLimitDays, 30) * 100);

    return {
      success: true,
      data: {
        dailyLimit,
        currentStreak,
        longestStreak,
        underLimitDays,
        overLimitDays: 30 - underLimitDays,
        successRate,
        avgDailySpend: avgDaily,
        status: currentStreak >= 7 ? "excellent" : currentStreak >= 3 ? "good" : "needs improvement",
        insights: [
          `Current streak: ${currentStreak} days under ${formatINR(dailyLimit)}/day`,
          `Longest streak: ${longestStreak} days`,
          `Success rate: ${successRate}% (${underLimitDays}/30 days)`,
        ],
      },
      explanation: `Spending streak: ${currentStreak} days under ${formatINR(dailyLimit)}/day. Best: ${longestStreak} days.`,
    };
  } catch (error) {
    return { success: false, error: `Failed to get spending streak: ${getErrorMessage(error)}` };
  }
}

// ============================================================================
// NEW ADVANCED TOOLS - REFUNDS
// ============================================================================

/**
 * AI Tool: Get refund summary
 */
export async function getRefundSummary(
  userId: string,
  params: {
    period?: "month" | "quarter" | "year";
  }
): Promise<ToolResult> {
  try {
    const now = new Date();
    let start: Date;
    let end: Date;

    switch (params.period) {
      case "quarter":
        start = startOfQuarter(now);
        end = endOfQuarter(now);
        break;
      case "year":
        start = startOfYear(now);
        end = endOfYear(now);
        break;
      default:
        start = startOfMonth(now);
        end = endOfMonth(now);
    }

    // Get refunds
    const refunds = await db.expense.findMany({
      where: {
        userId,
        date: { gte: start, lte: end },
        deletedAt: null,
        isRefund: true,
      },
      include: { category: true, refundOf: true },
    });

    // Get all expenses for the period
    const allExpenses = await db.expense.findMany({
      where: {
        userId,
        date: { gte: start, lte: end },
        deletedAt: null,
        isRefund: false,
      },
    });

    const totalSpend = allExpenses.reduce((sum, e) => sum + Number(e.amount), 0);
    const totalRefunds = refunds.reduce((sum, e) => sum + Number(e.amount), 0);
    const netSpend = totalSpend - totalRefunds;

    const refundDetails = refunds.map(r => ({
      id: r.id,
      amount: Number(r.amount),
      date: format(r.date, "yyyy-MM-dd"),
      category: r.category?.name || "Uncategorized",
      originalExpense: r.refundOf ? {
        amount: Number(r.refundOf.amount),
        date: format(r.refundOf.date, "yyyy-MM-dd"),
      } : null,
      merchant: r.merchantName,
      description: r.description,
    }));

    return {
      success: true,
      data: {
        totalRefunds,
        refundCount: refunds.length,
        totalSpend,
        netSpend,
        refundRate: Math.round(safeDivide(totalRefunds, totalSpend) * 100),
        refunds: refundDetails,
        period: `${format(start, "MMM d")} - ${format(end, "MMM d, yyyy")}`,
      },
      explanation: `Refund summary: ${formatINR(totalRefunds)} refunded (${refunds.length} refunds). Net spend: ${formatINR(netSpend)}`,
    };
  } catch (error) {
    return { success: false, error: `Failed to get refund summary: ${getErrorMessage(error)}` };
  }
}

// ============================================================================
// TOOL DEFINITIONS FOR OPENAI
// ============================================================================

export const aiTools = [
  // Existing tools
  {
    type: "function" as const,
    function: {
      name: "getSpendSummary",
      description: "Get a summary of spending for a specific period (month, quarter, year, or custom date range)",
      parameters: {
        type: "object",
        properties: {
          period: { type: "string", enum: ["month", "quarter", "year", "custom"], description: "Time period to analyze" },
          startDate: { type: "string", description: "Start date (YYYY-MM-DD) for custom period" },
          endDate: { type: "string", description: "End date (YYYY-MM-DD) for custom period" },
          monthsBack: { type: "number", description: "Months back from current (0 = current month)" },
        },
        required: ["period"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "getTopCategories",
      description: "Get top spending categories for a period",
      parameters: {
        type: "object",
        properties: {
          limit: { type: "number", description: "Max categories to return (default 10)" },
          period: { type: "string", enum: ["month", "quarter", "year"], description: "Time period" },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "getRecurringUpcoming",
      description: "Get upcoming scheduled/recurring expenses",
      parameters: {
        type: "object",
        properties: {
          days: { type: "number", description: "Days to look ahead (default 30)" },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "createExpenseDraft",
      description: "Create a draft expense for user confirmation",
      parameters: {
        type: "object",
        properties: {
          amount: { type: "number", description: "Amount in INR" },
          categoryName: { type: "string", description: "Category name" },
          merchantName: { type: "string", description: "Merchant name" },
          description: { type: "string", description: "Description" },
          date: { type: "string", description: "Date (YYYY-MM-DD)" },
          paymentMode: { type: "string", enum: ["UPI", "CASH", "DEBIT_CARD", "CREDIT_CARD", "NET_BANKING", "WALLET"], description: "Payment method" },
        },
        required: ["amount"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "createBudgetDraft",
      description: "Create a budget plan draft for user confirmation",
      parameters: {
        type: "object",
        properties: {
          totalBudget: { type: "number", description: "Total monthly budget in INR" },
          categoryBudgets: { type: "array", items: { type: "object", properties: { categoryName: { type: "string" }, amount: { type: "number" } } }, description: "Category budgets" },
          month: { type: "number", description: "Month (1-12)" },
          year: { type: "number", description: "Year" },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "detectAnomalies",
      description: "Find unusually high spending transactions",
      parameters: {
        type: "object",
        properties: {
          threshold: { type: "number", description: "Sensitivity in std deviations (default 2)" },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "predictNextMonth",
      description: "Predict next month's expenses based on history",
      parameters: {
        type: "object",
        properties: {
          monthsToAnalyze: { type: "number", description: "Historical months to analyze (default 6)" },
        },
      },
    },
  },
  // New Budget Intelligence tools
  {
    type: "function" as const,
    function: {
      name: "getBudgetVsActual",
      description: "Compare budget vs actual spending for a month. Shows which categories are over/under budget.",
      parameters: {
        type: "object",
        properties: {
          month: { type: "number", description: "Month (1-12)" },
          year: { type: "number", description: "Year" },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "getBudgetAlerts",
      description: "Get current budget alerts and warnings (exceeded, approaching limit)",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "suggestBudget",
      description: "Suggest a monthly budget based on spending history",
      parameters: {
        type: "object",
        properties: {
          monthsToAnalyze: { type: "number", description: "Months of history to analyze (default 3)" },
          targetSavings: { type: "number", description: "Target monthly savings amount" },
        },
      },
    },
  },
  // New Analytics tools
  {
    type: "function" as const,
    function: {
      name: "compareSpending",
      description: "Compare spending between two months",
      parameters: {
        type: "object",
        properties: {
          period1: { type: "object", properties: { month: { type: "number" }, year: { type: "number" } }, required: ["month", "year"] },
          period2: { type: "object", properties: { month: { type: "number" }, year: { type: "number" } }, required: ["month", "year"] },
        },
        required: ["period1", "period2"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "getSpendingTrends",
      description: "Get spending trends over multiple months",
      parameters: {
        type: "object",
        properties: {
          months: { type: "number", description: "Number of months to analyze (default 6)" },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "getPaymentModeAnalysis",
      description: "Analyze spending by payment method (UPI, Cash, Credit Card, etc.)",
      parameters: {
        type: "object",
        properties: {
          period: { type: "string", enum: ["month", "quarter", "year"], description: "Time period" },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "getMerchantAnalysis",
      description: "Analyze spending by merchant/vendor",
      parameters: {
        type: "object",
        properties: {
          limit: { type: "number", description: "Max merchants to return (default 10)" },
          period: { type: "string", enum: ["month", "quarter", "year"], description: "Time period" },
        },
      },
    },
  },
  // New Search tools
  {
    type: "function" as const,
    function: {
      name: "searchExpenses",
      description: "Search expenses with filters (category, merchant, amount, date, etc.)",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Search text in description/notes/merchant" },
          category: { type: "string", description: "Category name filter" },
          merchant: { type: "string", description: "Merchant name filter" },
          minAmount: { type: "number", description: "Minimum amount" },
          maxAmount: { type: "number", description: "Maximum amount" },
          startDate: { type: "string", description: "Start date (YYYY-MM-DD)" },
          endDate: { type: "string", description: "End date (YYYY-MM-DD)" },
          paymentMode: { type: "string", description: "Payment mode filter" },
          limit: { type: "number", description: "Max results (default 20)" },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "getExpenseDetails",
      description: "Get detailed information about a specific expense",
      parameters: {
        type: "object",
        properties: {
          expenseId: { type: "string", description: "Expense ID" },
          description: { type: "string", description: "Search by description/merchant" },
        },
      },
    },
  },
  // New India-specific tools
  {
    type: "function" as const,
    function: {
      name: "getFiscalYearAnalysis",
      description: "Get Indian fiscal year (April-March) spending analysis",
      parameters: {
        type: "object",
        properties: {
          fiscalYear: { type: "string", description: "Fiscal year (e.g., '2025-26')" },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "getEMISummary",
      description: "Get summary of EMI and loan payments",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "getInvestmentSummary",
      description: "Get summary of investments (SIP, Mutual Funds, etc.)",
      parameters: {
        type: "object",
        properties: {
          period: { type: "string", enum: ["month", "quarter", "year", "fiscalYear"], description: "Time period" },
        },
      },
    },
  },
  // New Automation tools
  {
    type: "function" as const,
    function: {
      name: "detectRecurringPatterns",
      description: "Detect recurring spending patterns that could be automated",
      parameters: {
        type: "object",
        properties: {
          minOccurrences: { type: "number", description: "Min occurrences to detect (default 3)" },
          confidenceThreshold: { type: "number", description: "Min confidence % (default 60)" },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "findDuplicates",
      description: "Find potential duplicate expenses",
      parameters: {
        type: "object",
        properties: {
          days: { type: "number", description: "Days to check (default 30)" },
          amountTolerance: { type: "number", description: "Amount tolerance % (default 1)" },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "suggestCategories",
      description: "Suggest categories for uncategorized expenses",
      parameters: {
        type: "object",
        properties: {
          limit: { type: "number", description: "Max suggestions (default 20)" },
        },
      },
    },
  },
  // New Savings tools
  {
    type: "function" as const,
    function: {
      name: "getSavingsInsights",
      description: "Get insights on potential savings and recommendations",
      parameters: {
        type: "object",
        properties: {
          targetSavings: { type: "number", description: "Target monthly savings" },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "getSpendingStreak",
      description: "Get spending streak info (days under budget)",
      parameters: {
        type: "object",
        properties: {
          dailyLimit: { type: "number", description: "Daily spending limit" },
        },
      },
    },
  },
  // New Refund tool
  {
    type: "function" as const,
    function: {
      name: "getRefundSummary",
      description: "Get summary of refunds and net spending",
      parameters: {
        type: "object",
        properties: {
          period: { type: "string", enum: ["month", "quarter", "year"], description: "Time period" },
        },
      },
    },
  },
];

// ============================================================================
// TOOL EXECUTOR
// ============================================================================

export async function executeAiTool(
  userId: string,
  toolName: string,
  args: Record<string, unknown>
): Promise<ToolResult> {
  switch (toolName) {
    // Existing tools
    case "getSpendSummary":
      return getSpendSummary(userId, args as Parameters<typeof getSpendSummary>[1]);
    case "getTopCategories":
      return getTopCategories(userId, args as Parameters<typeof getTopCategories>[1]);
    case "getRecurringUpcoming":
      return getRecurringUpcoming(userId, args as Parameters<typeof getRecurringUpcoming>[1]);
    case "createExpenseDraft":
      return createExpenseDraft(userId, args as Parameters<typeof createExpenseDraft>[1]);
    case "createBudgetDraft":
      return createBudgetDraft(userId, args as Parameters<typeof createBudgetDraft>[1]);
    case "detectAnomalies":
      return detectAnomalies(userId, args as Parameters<typeof detectAnomalies>[1]);
    case "predictNextMonth":
      return predictNextMonth(userId, args as Parameters<typeof predictNextMonth>[1]);
    
    // Budget Intelligence
    case "getBudgetVsActual":
      return getBudgetVsActual(userId, args as Parameters<typeof getBudgetVsActual>[1]);
    case "getBudgetAlerts":
      return getBudgetAlerts(userId, args as Parameters<typeof getBudgetAlerts>[1]);
    case "suggestBudget":
      return suggestBudget(userId, args as Parameters<typeof suggestBudget>[1]);
    
    // Analytics
    case "compareSpending":
      return compareSpending(userId, args as Parameters<typeof compareSpending>[1]);
    case "getSpendingTrends":
      return getSpendingTrends(userId, args as Parameters<typeof getSpendingTrends>[1]);
    case "getPaymentModeAnalysis":
      return getPaymentModeAnalysis(userId, args as Parameters<typeof getPaymentModeAnalysis>[1]);
    case "getMerchantAnalysis":
      return getMerchantAnalysis(userId, args as Parameters<typeof getMerchantAnalysis>[1]);
    
    // Search
    case "searchExpenses":
      return searchExpenses(userId, args as Parameters<typeof searchExpenses>[1]);
    case "getExpenseDetails":
      return getExpenseDetails(userId, args as Parameters<typeof getExpenseDetails>[1]);
    
    // India-specific
    case "getFiscalYearAnalysis":
      return getFiscalYearAnalysis(userId, args as Parameters<typeof getFiscalYearAnalysis>[1]);
    case "getEMISummary":
      return getEMISummary(userId, args as Parameters<typeof getEMISummary>[1]);
    case "getInvestmentSummary":
      return getInvestmentSummary(userId, args as Parameters<typeof getInvestmentSummary>[1]);
    
    // Automation
    case "detectRecurringPatterns":
      return detectRecurringPatterns(userId, args as Parameters<typeof detectRecurringPatterns>[1]);
    case "findDuplicates":
      return findDuplicates(userId, args as Parameters<typeof findDuplicates>[1]);
    case "suggestCategories":
      return suggestCategories(userId, args as Parameters<typeof suggestCategories>[1]);
    
    // Savings
    case "getSavingsInsights":
      return getSavingsInsights(userId, args as Parameters<typeof getSavingsInsights>[1]);
    case "getSpendingStreak":
      return getSpendingStreak(userId, args as Parameters<typeof getSpendingStreak>[1]);
    
    // Refunds
    case "getRefundSummary":
      return getRefundSummary(userId, args as Parameters<typeof getRefundSummary>[1]);
    
    default:
      return { success: false, error: `Unknown tool: ${toolName}` };
  }
}
