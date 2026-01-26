import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { expenseCreateSchema, expenseQuerySchema } from "@/lib/validations/expense";
import { Prisma } from "@prisma/client";
import { checkRateLimit, RateLimits, getRateLimitHeaders } from "@/lib/rate-limit";
import { getActiveWorkspaceId } from "@/lib/workspace";

// GET /api/expenses - List expenses with filters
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
    const rateLimitResult = checkRateLimit(`expenses:${session.user.id}`, RateLimits.api);
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const searchParams = request.nextUrl.searchParams;
    
    // Helper to convert empty strings to undefined
    const getParam = (key: string) => {
      const value = searchParams.get(key);
      return value === "" || value === null ? undefined : value;
    };
    
    const query = expenseQuerySchema.parse({
      page: getParam("page"),
      limit: getParam("limit"),
      startDate: getParam("startDate"),
      endDate: getParam("endDate"),
      categoryId: getParam("categoryId"),
      merchantId: getParam("merchantId"),
      paymentMode: getParam("paymentMode"),
      tags: getParam("tags"),
      search: getParam("search"),
      minAmount: getParam("minAmount"),
      maxAmount: getParam("maxAmount"),
      isRecurring: getParam("isRecurring"),
      sortBy: getParam("sortBy"),
      sortOrder: getParam("sortOrder"),
    });

    const where: Prisma.ExpenseWhereInput = {
      userId: session.user.id,
      workspaceId,
      deletedAt: null,
    };

    // Date range filter
    if (query.startDate || query.endDate) {
      where.date = {};
      if (query.startDate) where.date.gte = new Date(query.startDate);
      if (query.endDate) where.date.lte = new Date(query.endDate);
    }

    // Category filter
    if (query.categoryId) {
      where.categoryId = query.categoryId;
    }

    // Merchant filter
    if (query.merchantId) {
      where.merchantId = query.merchantId;
    }

    // Payment mode filter
    if (query.paymentMode) {
      where.paymentMode = query.paymentMode;
    }

    // Tags filter
    if (query.tags) {
      const tagList = query.tags.split(",").map((t) => t.trim());
      where.tags = { hasSome: tagList };
    }

    // Search filter
    if (query.search) {
      where.OR = [
        { description: { contains: query.search, mode: "insensitive" } },
        { merchantName: { contains: query.search, mode: "insensitive" } },
        { notes: { contains: query.search, mode: "insensitive" } },
      ];
    }

    // Amount range filter
    if (query.minAmount !== undefined || query.maxAmount !== undefined) {
      where.amount = {};
      if (query.minAmount !== undefined) where.amount.gte = query.minAmount;
      if (query.maxAmount !== undefined) where.amount.lte = query.maxAmount;
    }

    // Recurring filter
    if (query.isRecurring !== undefined) {
      if (query.isRecurring) {
        where.scheduleId = { not: null };
      } else {
        where.scheduleId = null;
      }
    }

    // Get total count
    const total = await db.expense.count({ where });

    // Get expenses
    const expenses = await db.expense.findMany({
      where,
      include: {
        category: {
          select: { id: true, name: true, nameHindi: true, icon: true, color: true },
        },
        merchant: {
          select: { id: true, name: true },
        },
      },
      orderBy: { [query.sortBy]: query.sortOrder },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });

    return NextResponse.json(
      {
        data: expenses.map((e) => ({
          ...e,
          amount: Number(e.amount),
        })),
        pagination: {
          page: query.page,
          limit: query.limit,
          total,
          totalPages: Math.ceil(total / query.limit),
        },
      },
      { headers: getRateLimitHeaders(rateLimitResult) }
    );
  } catch (error) {
    console.error("Error fetching expenses:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json(
      { error: "Failed to fetch expenses" },
      { status: 500 }
    );
  }
}

// POST /api/expenses - Create expense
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
    const rateLimitResult = checkRateLimit(`expenses:write:${session.user.id}`, RateLimits.write);
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const body = await request.json();
    const data = expenseCreateSchema.parse(body);

    const expense = await db.expense.create({
      data: {
        userId: session.user.id,
        workspaceId,
        amount: data.amount,
        date: data.date,
        time: data.time,
        categoryId: data.categoryId,
        merchantId: data.merchantId,
        merchantName: data.merchantName,
        description: data.description,
        notes: data.notes,
        paymentMode: data.paymentMode,
        tags: data.tags,
        location: data.location,
        receiptUrl: data.receiptUrl,
        isRefund: data.isRefund,
        refundOfId: data.refundOfId,
        lineageSource: "MANUAL",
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
        entityType: "Expense",
        entityId: expense.id,
        newData: expense as unknown as Prisma.JsonObject,
        source: "MANUAL",
      },
    });

    return NextResponse.json(
      { data: { ...expense, amount: Number(expense.amount) } },
      { headers: getRateLimitHeaders(rateLimitResult) }
    );
  } catch (error) {
    console.error("Error creating expense:", error instanceof Error ? error.message : "Unknown error");
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Failed to create expense" },
      { status: 500 }
    );
  }
}
