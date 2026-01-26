import { inngest } from "./client";
import { db } from "@/lib/db";
import { getNextOccurrence } from "@/lib/recurrence";
import {
  startOfMonth,
  endOfMonth,
  subMonths,
  format,
} from "date-fns";

// Process recurring schedules daily
export const processRecurringSchedules = inngest.createFunction(
  { id: "process-recurring-schedules", name: "Process Recurring Schedules" },
  { cron: "0 6 * * *" }, // Run daily at 6 AM
  async ({ step }) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Get all active schedules due today or before
    const dueSchedules = await step.run("fetch-due-schedules", async () => {
      return db.recurringSchedule.findMany({
        where: {
          isActive: true,
          nextRunDate: { lte: today },
          OR: [
            { endDate: null },
            { endDate: { gte: today } },
          ],
        },
        include: {
          category: true,
        },
      });
    });

    const results: Array<{ scheduleId: string; status: string; expenseId?: string }> = [];

    for (const schedule of dueSchedules) {
      const result = await step.run(`process-schedule-${schedule.id}`, async () => {
        // Check for existing manual expense (deduplication)
        if (schedule.autoSkipIfManual && schedule.nextRunDate) {
          const windowStart = new Date(schedule.nextRunDate);
          windowStart.setDate(windowStart.getDate() - schedule.dedupeWindowDays);
          const windowEnd = new Date(schedule.nextRunDate);
          windowEnd.setDate(windowEnd.getDate() + schedule.dedupeWindowDays);

          const existingExpense = await db.expense.findFirst({
            where: {
              userId: schedule.userId,
              categoryId: schedule.categoryId,
              deletedAt: null,
              date: { gte: windowStart, lte: windowEnd },
              amount: {
                gte: Number(schedule.amount) * 0.9,
                lte: Number(schedule.amount) * 1.1,
              },
              scheduleId: null,
            },
          });

          if (existingExpense) {
            // Skip and update next run date
            const nextDate = getNextOccurrence({
              recurrenceType: schedule.recurrenceType as Parameters<typeof getNextOccurrence>[0]["recurrenceType"],
              startDate: new Date(schedule.startDate),
              endDate: schedule.endDate ? new Date(schedule.endDate) : null,
              dayOfMonth: schedule.dayOfMonth,
              intervalDays: schedule.intervalDays,
              lastRunDate: schedule.nextRunDate ? new Date(schedule.nextRunDate) : null,
            });

            await db.recurringSchedule.update({
              where: { id: schedule.id },
              data: {
                lastRunDate: schedule.nextRunDate,
                nextRunDate: nextDate,
              },
            });

            return { scheduleId: schedule.id, status: "skipped" };
          }
        }

        // Create the expense
        const expense = await db.expense.create({
          data: {
            userId: schedule.userId,
            amount: schedule.amount,
            date: schedule.nextRunDate || today,
            categoryId: schedule.categoryId,
            merchantName: schedule.merchantName,
            description: `${schedule.name} (auto-generated)`,
            paymentMode: schedule.paymentMode,
            lineageSource: "SCHEDULE",
            scheduleId: schedule.id,
          },
        });

        // Calculate next occurrence
        const nextDate = getNextOccurrence({
          recurrenceType: schedule.recurrenceType as Parameters<typeof getNextOccurrence>[0]["recurrenceType"],
          startDate: new Date(schedule.startDate),
          endDate: schedule.endDate ? new Date(schedule.endDate) : null,
          dayOfMonth: schedule.dayOfMonth,
          intervalDays: schedule.intervalDays,
          lastRunDate: schedule.nextRunDate ? new Date(schedule.nextRunDate) : today,
        });

        // Update schedule
        await db.recurringSchedule.update({
          where: { id: schedule.id },
          data: {
            lastRunDate: schedule.nextRunDate || today,
            nextRunDate: nextDate,
          },
        });

        // Create audit log
        await db.auditLog.create({
          data: {
            userId: schedule.userId,
            action: "SCHEDULE_TRIGGERED",
            entityType: "RecurringSchedule",
            entityId: schedule.id,
            newData: { expenseId: expense.id },
            source: "SCHEDULE",
          },
        });

        return { scheduleId: schedule.id, status: "created", expenseId: expense.id };
      });

      results.push(result);
    }

    return {
      processed: results.length,
      results,
    };
  }
);

// Generate monthly rollups
export const generateMonthlyRollup = inngest.createFunction(
  { id: "generate-monthly-rollup", name: "Generate Monthly Rollup" },
  { cron: "0 1 1 * *" }, // Run on 1st of each month at 1 AM
  async ({ step }) => {
    // Calculate for previous month
    const previousMonth = subMonths(new Date(), 1);
    const start = startOfMonth(previousMonth);
    const end = endOfMonth(previousMonth);
    const year = previousMonth.getFullYear();
    const month = previousMonth.getMonth() + 1;

    // Get all users
    const users = await step.run("fetch-users", async () => {
      return db.user.findMany({
        where: { deletedAt: null },
        select: { id: true },
      });
    });

    const results: Array<{ userId: string; status: string }> = [];

    for (const user of users) {
      const result = await step.run(`rollup-user-${user.id}`, async () => {
        // Get all expenses for the month
        const expenses = await db.expense.findMany({
          where: {
            userId: user.id,
            date: { gte: start, lte: end },
            deletedAt: null,
            isRefund: false,
          },
          include: { category: true },
        });

        if (expenses.length === 0) {
          return { userId: user.id, status: "no_data" };
        }

        // Calculate aggregations
        const totalSpend = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
        const recurringTotal = expenses
          .filter((e) => e.scheduleId)
          .reduce((sum, e) => sum + Number(e.amount), 0);
        const nonRecurringTotal = totalSpend - recurringTotal;

        // Category breakdown
        const categoryBreakdown: Record<string, number> = {};
        expenses.forEach((e) => {
          const catId = e.categoryId || "uncategorized";
          categoryBreakdown[catId] = (categoryBreakdown[catId] || 0) + Number(e.amount);
        });

        // Payment mode breakdown
        const paymentModeBreakdown: Record<string, number> = {};
        expenses.forEach((e) => {
          paymentModeBreakdown[e.paymentMode] = (paymentModeBreakdown[e.paymentMode] || 0) + Number(e.amount);
        });

        // Merchant breakdown
        const merchantBreakdown: Record<string, number> = {};
        expenses.forEach((e) => {
          const merchant = e.merchantName || "Unknown";
          merchantBreakdown[merchant] = (merchantBreakdown[merchant] || 0) + Number(e.amount);
        });

        // Daily spend
        const dailySpend: Record<string, number> = {};
        expenses.forEach((e) => {
          const day = format(e.date, "yyyy-MM-dd");
          dailySpend[day] = (dailySpend[day] || 0) + Number(e.amount);
        });

        // Upsert rollup
        await db.monthlyRollup.upsert({
          where: {
            userId_year_month: {
              userId: user.id,
              year,
              month,
            },
          },
          create: {
            userId: user.id,
            year,
            month,
            totalSpend,
            categoryBreakdown,
            paymentModeBreakdown,
            merchantBreakdown,
            dailySpend,
            transactionCount: expenses.length,
            avgTransactionAmount: totalSpend / expenses.length,
            recurringTotal,
            nonRecurringTotal,
          },
          update: {
            totalSpend,
            categoryBreakdown,
            paymentModeBreakdown,
            merchantBreakdown,
            dailySpend,
            transactionCount: expenses.length,
            avgTransactionAmount: totalSpend / expenses.length,
            recurringTotal,
            nonRecurringTotal,
            computedAt: new Date(),
          },
        });

        return { userId: user.id, status: "success" };
      });

      results.push(result);
    }

    return {
      month: `${year}-${month.toString().padStart(2, "0")}`,
      processed: results.length,
      results,
    };
  }
);

// Check budget alerts
export const checkBudgetAlerts = inngest.createFunction(
  { id: "check-budget-alerts", name: "Check Budget Alerts" },
  { cron: "0 20 * * *" }, // Run daily at 8 PM
  async ({ step }) => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const start = startOfMonth(now);
    const end = endOfMonth(now);

    // Get all budgets for current month
    const budgets = await step.run("fetch-budgets", async () => {
      return db.budget.findMany({
        where: { year, month },
        include: {
          user: { select: { id: true, email: true } },
          category: { select: { name: true } },
        },
      });
    });

    const alerts: Array<{ userId: string; type: string; category?: string; percentage: number }> = [];

    for (const budget of budgets) {
      const result = await step.run(`check-budget-${budget.id}`, async () => {
        // Get spending for this budget
        const whereClause: Record<string, unknown> = {
          userId: budget.userId,
          date: { gte: start, lte: end },
          deletedAt: null,
          isRefund: false,
        };

        if (budget.categoryId) {
          whereClause.categoryId = budget.categoryId;
        }

        const expenses = await db.expense.findMany({
          where: whereClause,
          select: { amount: true },
        });

        const totalSpend = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
        const budgetAmount = budget.categoryBudget
          ? Number(budget.categoryBudget)
          : Number(budget.totalBudget);

        if (!budgetAmount) return null;

        const percentage = (totalSpend / budgetAmount) * 100;

        // Check thresholds
        if (percentage >= 100 && budget.alertAt100 && budget.lastAlertType !== "EXCEEDED_100") {
          await db.budget.update({
            where: { id: budget.id },
            data: { lastAlertType: "EXCEEDED_100", lastAlertAt: now },
          });

          await db.auditLog.create({
            data: {
              userId: budget.userId,
              action: "BUDGET_ALERT",
              entityType: "Budget",
              entityId: budget.id,
              metadata: { percentage, threshold: 100 },
              source: "SYSTEM",
            },
          });

          return {
            userId: budget.userId,
            type: "EXCEEDED_100",
            category: budget.category?.name,
            percentage: Math.round(percentage),
          };
        } else if (percentage >= 80 && percentage < 100 && budget.alertAt80 && budget.lastAlertType !== "WARNING_80") {
          await db.budget.update({
            where: { id: budget.id },
            data: { lastAlertType: "WARNING_80", lastAlertAt: now },
          });

          await db.auditLog.create({
            data: {
              userId: budget.userId,
              action: "BUDGET_ALERT",
              entityType: "Budget",
              entityId: budget.id,
              metadata: { percentage, threshold: 80 },
              source: "SYSTEM",
            },
          });

          return {
            userId: budget.userId,
            type: "WARNING_80",
            category: budget.category?.name,
            percentage: Math.round(percentage),
          };
        }

        return null;
      });

      if (result) {
        alerts.push(result);
      }
    }

    return {
      checked: budgets.length,
      alerts,
    };
  }
);

// Export all functions
export const functions = [
  processRecurringSchedules,
  generateMonthlyRollup,
  checkBudgetAlerts,
];
