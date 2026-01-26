import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { getNextOccurrence } from "@/lib/recurrence";
import { Prisma } from "@prisma/client";
import { checkRateLimit, RateLimits, getRateLimitHeaders } from "@/lib/rate-limit";
import { getActiveWorkspaceId } from "@/lib/workspace";

// POST /api/schedules/[id]/run - Manually trigger a schedule
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const workspaceId = await getActiveWorkspaceId(session.user.id);
    if (!workspaceId) {
      return NextResponse.json({ error: "No active workspace" }, { status: 400 });
    }

    // Rate limiting for write operations
    const rateLimitResult = checkRateLimit(`schedules:write:${session.user.id}`, RateLimits.write);
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const { id } = await params;

    // Get the schedule
    const schedule = await db.recurringSchedule.findFirst({
      where: { id, userId: session.user.id, workspaceId },
    });

    if (!schedule) {
      return NextResponse.json({ error: "Schedule not found" }, { status: 404 });
    }

    if (!schedule.isActive) {
      return NextResponse.json({ error: "Schedule is inactive" }, { status: 400 });
    }

    const now = new Date();
    const targetDate = schedule.nextRunDate || now;

    // Check for existing manual expense (deduplication)
    if (schedule.autoSkipIfManual) {
      const existingExpenses = await db.expense.findMany({
        where: {
          userId: session.user.id,
          workspaceId,
          categoryId: schedule.categoryId,
          deletedAt: null,
          date: {
            gte: new Date(targetDate.getTime() - schedule.dedupeWindowDays * 24 * 60 * 60 * 1000),
            lte: new Date(targetDate.getTime() + schedule.dedupeWindowDays * 24 * 60 * 60 * 1000),
          },
          amount: {
            gte: Number(schedule.amount) * 0.9,
            lte: Number(schedule.amount) * 1.1,
          },
          scheduleId: null, // Not already from a schedule
        },
      });

      if (existingExpenses.length > 0) {
        // Skip - manual expense already exists
        const nextDate = getNextOccurrence({
          recurrenceType: schedule.recurrenceType as Parameters<typeof getNextOccurrence>[0]["recurrenceType"],
          startDate: schedule.startDate,
          endDate: schedule.endDate,
          dayOfMonth: schedule.dayOfMonth,
          intervalDays: schedule.intervalDays,
          lastRunDate: targetDate,
        });

        await db.recurringSchedule.update({
          where: { id },
          data: {
            lastRunDate: targetDate,
            nextRunDate: nextDate,
          },
        });

        return NextResponse.json(
          {
            skipped: true,
            reason: "Manual expense found within deduplication window",
            nextRunDate: nextDate,
          },
          { headers: getRateLimitHeaders(rateLimitResult) }
        );
      }
    }

    // Create the expense
    const expense = await db.expense.create({
      data: {
        userId: session.user.id,
        workspaceId,
        amount: schedule.amount,
        date: targetDate,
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
      startDate: schedule.startDate,
      endDate: schedule.endDate,
      dayOfMonth: schedule.dayOfMonth,
      intervalDays: schedule.intervalDays,
      lastRunDate: targetDate,
    });

    // Update schedule
    await db.recurringSchedule.update({
      where: { id },
      data: {
        lastRunDate: targetDate,
        nextRunDate: nextDate,
      },
    });

    // Create audit log
    await db.auditLog.create({
      data: {
        userId: session.user.id,
        action: "SCHEDULE_TRIGGERED",
        entityType: "RecurringSchedule",
        entityId: schedule.id,
        newData: { expenseId: expense.id } as Prisma.JsonObject,
        metadata: { triggeredManually: true } as Prisma.JsonObject,
        source: "SCHEDULE",
      },
    });

    return NextResponse.json(
      {
        success: true,
        expense: { ...expense, amount: Number(expense.amount) },
        nextRunDate: nextDate,
      },
      { headers: getRateLimitHeaders(rateLimitResult) }
    );
  } catch (error) {
    console.error("Error running schedule:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json(
      { error: "Failed to run schedule" },
      { status: 500 }
    );
  }
}
