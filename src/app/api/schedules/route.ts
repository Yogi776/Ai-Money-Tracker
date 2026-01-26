import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { scheduleCreateSchema } from "@/lib/validations/schedule";
import { getNextOccurrence } from "@/lib/recurrence";
import { Prisma } from "@prisma/client";
import { checkRateLimit, RateLimits, getRateLimitHeaders } from "@/lib/rate-limit";
import { getActiveWorkspaceId } from "@/lib/workspace";

// GET /api/schedules - List recurring schedules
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
    const rateLimitResult = checkRateLimit(`schedules:${session.user.id}`, RateLimits.api);
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const searchParams = request.nextUrl.searchParams;
    const isActive = searchParams.get("isActive");

    const where: Prisma.RecurringScheduleWhereInput = {
      userId: session.user.id,
      workspaceId,
    };

    if (isActive !== null) {
      where.isActive = isActive === "true";
    }

    const schedules = await db.recurringSchedule.findMany({
      where,
      include: {
        category: {
          select: { id: true, name: true, nameHindi: true, icon: true, color: true },
        },
        _count: {
          select: { expenses: true },
        },
      },
      orderBy: { nextRunDate: "asc" },
    });

    return NextResponse.json(
      {
        data: schedules.map((s) => ({
          ...s,
          amount: Number(s.amount),
          minAmount: s.minAmount ? Number(s.minAmount) : null,
          maxAmount: s.maxAmount ? Number(s.maxAmount) : null,
          expenseCount: s._count.expenses,
        })),
      },
      { headers: getRateLimitHeaders(rateLimitResult) }
    );
  } catch (error) {
    console.error("Error fetching schedules:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json(
      { error: "Failed to fetch schedules" },
      { status: 500 }
    );
  }
}

// POST /api/schedules - Create recurring schedule
export async function POST(request: NextRequest) {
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

    const body = await request.json();
    const data = scheduleCreateSchema.parse(body);

    // Calculate next run date
    const nextRunDate = getNextOccurrence({
      recurrenceType: data.recurrenceType,
      startDate: data.startDate,
      endDate: data.endDate,
      dayOfMonth: data.dayOfMonth,
      intervalDays: data.intervalDays,
      lastRunDate: null,
    });

    const schedule = await db.recurringSchedule.create({
      data: {
        userId: session.user.id,
        workspaceId,
        name: data.name,
        description: data.description,
        amount: data.amount,
        isEstimate: data.isEstimate,
        minAmount: data.minAmount,
        maxAmount: data.maxAmount,
        categoryId: data.categoryId,
        merchantName: data.merchantName,
        paymentMode: data.paymentMode,
        recurrenceType: data.recurrenceType,
        dayOfMonth: data.dayOfMonth,
        intervalDays: data.intervalDays,
        startDate: data.startDate,
        endDate: data.endDate,
        autoSkipIfManual: data.autoSkipIfManual,
        dedupeWindowDays: data.dedupeWindowDays,
        nextRunDate,
        isActive: true,
      },
      include: {
        category: {
          select: { id: true, name: true, nameHindi: true, icon: true, color: true },
        },
      },
    });

    // Create audit log
    await db.auditLog.create({
      data: {
        userId: session.user.id,
        action: "CREATE",
        entityType: "RecurringSchedule",
        entityId: schedule.id,
        newData: schedule as unknown as Prisma.JsonObject,
        source: "MANUAL",
      },
    });

    return NextResponse.json(
      {
        data: {
          ...schedule,
          amount: Number(schedule.amount),
          minAmount: schedule.minAmount ? Number(schedule.minAmount) : null,
          maxAmount: schedule.maxAmount ? Number(schedule.maxAmount) : null,
        },
      },
      { headers: getRateLimitHeaders(rateLimitResult) }
    );
  } catch (error) {
    console.error("Error creating schedule:", error instanceof Error ? error.message : "Unknown error");
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Failed to create schedule" },
      { status: 500 }
    );
  }
}
