import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  startOfMonth,
  endOfMonth,
  startOfQuarter,
  endOfQuarter,
  startOfYear,
  endOfYear,
  subMonths,
  subQuarters,
  subYears,
  eachDayOfInterval,
  format,
} from "date-fns";
import { checkRateLimit, RateLimits, getRateLimitHeaders } from "@/lib/rate-limit";
import { getActiveWorkspaceId } from "@/lib/workspace";

// GET /api/dashboard/summary - Get dashboard summary
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const workspaceId = await getActiveWorkspaceId(session.user.id);
    if (!workspaceId) {
      return NextResponse.json({ error: "No active workspace" }, { status: 400 });
    }

    // Rate limiting
    const rateLimitResult = checkRateLimit(`dashboard:${session.user.id}`, RateLimits.api);
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const searchParams = request.nextUrl.searchParams;
    const range = searchParams.get("range") || "month"; // month, quarter, year
    const startParam = searchParams.get("start"); // YYYY-MM-DD
    const useFiscalYear = searchParams.get("fiscalYear") === "true";

    let start: Date;
    let end: Date;
    let previousStart: Date;
    let previousEnd: Date;
    const now = startParam ? new Date(startParam) : new Date();

    switch (range) {
      case "quarter":
        start = startOfQuarter(now);
        end = endOfQuarter(now);
        previousStart = startOfQuarter(subQuarters(now, 1));
        previousEnd = endOfQuarter(subQuarters(now, 1));
        break;
      case "year":
        if (useFiscalYear) {
          // Indian fiscal year: Apr - Mar
          const year = now.getFullYear();
          const month = now.getMonth();
          const fyStartYear = month < 3 ? year - 1 : year;
          start = new Date(fyStartYear, 3, 1); // April 1
          end = new Date(fyStartYear + 1, 2, 31); // March 31
          previousStart = new Date(fyStartYear - 1, 3, 1);
          previousEnd = new Date(fyStartYear, 2, 31);
        } else {
          start = startOfYear(now);
          end = endOfYear(now);
          previousStart = startOfYear(subYears(now, 1));
          previousEnd = endOfYear(subYears(now, 1));
        }
        break;
      default: // month
        start = startOfMonth(now);
        end = endOfMonth(now);
        previousStart = startOfMonth(subMonths(now, 1));
        previousEnd = endOfMonth(subMonths(now, 1));
    }

    // Get expenses for current period
    const expenses = await db.expense.findMany({
      where: {
        userId: session.user.id,
        workspaceId,
        date: { gte: start, lte: end },
        deletedAt: null,
        isRefund: false,
      },
      include: {
        category: {
          select: { id: true, name: true, color: true },
        },
      },
    });

    // Get previous period total for comparison
    const previousExpenses = await db.expense.findMany({
      where: {
        userId: session.user.id,
        workspaceId,
        date: { gte: previousStart, lte: previousEnd },
        deletedAt: null,
        isRefund: false,
      },
      select: { amount: true },
    });

    // Calculate totals
    const totalSpend = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
    const previousTotal = previousExpenses.reduce((sum, e) => sum + Number(e.amount), 0);
    const recurringTotal = expenses
      .filter((e) => e.scheduleId)
      .reduce((sum, e) => sum + Number(e.amount), 0);
    const nonRecurringTotal = totalSpend - recurringTotal;

    // Category breakdown
    const categoryMap = new Map<string, { id: string; name: string; color: string | null; total: number; count: number }>();
    expenses.forEach((e) => {
      const catId = e.category?.id || "uncategorized";
      const existing = categoryMap.get(catId) || {
        id: catId,
        name: e.category?.name || "Uncategorized",
        color: e.category?.color || "#9ca3af",
        total: 0,
        count: 0,
      };
      existing.total += Number(e.amount);
      existing.count += 1;
      categoryMap.set(catId, existing);
    });

    const topCategories = Array.from(categoryMap.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 10)
      .map((cat) => ({
        ...cat,
        percentage: totalSpend > 0 ? Math.round((cat.total / totalSpend) * 100) : 0,
        avgPerTransaction: cat.count > 0 ? Math.round(cat.total / cat.count) : 0,
      }));

    // Payment mode breakdown
    const paymentModeBreakdown: Record<string, number> = {};
    expenses.forEach((e) => {
      paymentModeBreakdown[e.paymentMode] = (paymentModeBreakdown[e.paymentMode] || 0) + Number(e.amount);
    });

    // Merchant breakdown
    const merchantMap = new Map<string, { name: string; total: number; count: number }>();
    expenses.forEach((e) => {
      const name = e.merchantName || "Unknown";
      const existing = merchantMap.get(name) || { name, total: 0, count: 0 };
      existing.total += Number(e.amount);
      existing.count += 1;
      merchantMap.set(name, existing);
    });

    const merchantBreakdown = Array.from(merchantMap.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);

    // Daily spend for chart
    const dailySpendMap = new Map<string, { total: number; count: number }>();
    
    // Initialize all days
    eachDayOfInterval({ start, end }).forEach((date) => {
      dailySpendMap.set(format(date, "yyyy-MM-dd"), { total: 0, count: 0 });
    });

    // Fill in actual data
    expenses.forEach((e) => {
      const dateKey = format(e.date, "yyyy-MM-dd");
      const existing = dailySpendMap.get(dateKey) || { total: 0, count: 0 };
      existing.total += Number(e.amount);
      existing.count += 1;
      dailySpendMap.set(dateKey, existing);
    });

    const dailySpend = Array.from(dailySpendMap.entries())
      .map(([date, data]) => ({ date, ...data }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // Calculate comparison
    const percentChange = previousTotal > 0
      ? Math.round(((totalSpend - previousTotal) / previousTotal) * 100)
      : 0;

    return NextResponse.json(
      {
        data: {
          period: {
            range,
            start: format(start, "yyyy-MM-dd"),
            end: format(end, "yyyy-MM-dd"),
            label: `${format(start, "MMM d")} - ${format(end, "MMM d, yyyy")}`,
          },
          totalSpend,
          transactionCount: expenses.length,
          averageTransaction: expenses.length > 0 ? totalSpend / expenses.length : 0,
          recurringTotal,
          nonRecurringTotal,
          topCategories,
          paymentModeBreakdown,
          merchantBreakdown,
          dailySpend,
          comparison: {
            previousTotal,
            percentChange,
            trend: percentChange > 0 ? "up" : percentChange < 0 ? "down" : "same",
          },
        },
      },
      { headers: getRateLimitHeaders(rateLimitResult) }
    );
  } catch (error) {
    console.error("Error fetching dashboard summary:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json(
      { error: "Failed to fetch dashboard summary" },
      { status: 500 }
    );
  }
}
