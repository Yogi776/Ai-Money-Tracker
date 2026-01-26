import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { budgetCreateSchema } from "@/lib/validations/budget";
import { Prisma } from "@prisma/client";
import { checkRateLimit, RateLimits, getRateLimitHeaders } from "@/lib/rate-limit";
import { getActiveWorkspaceId } from "@/lib/workspace";

// GET /api/budgets - List budgets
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
    const rateLimitResult = checkRateLimit(`budgets:${session.user.id}`, RateLimits.api);
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const searchParams = request.nextUrl.searchParams;
    const year = searchParams.get("year");
    const month = searchParams.get("month");

    const where: Prisma.BudgetWhereInput = {
      userId: session.user.id,
      workspaceId,
    };

    if (year) {
      where.year = parseInt(year);
    }

    if (month) {
      where.month = parseInt(month);
    }

    const budgets = await db.budget.findMany({
      where,
      include: {
        category: {
          select: { id: true, name: true, nameHindi: true, icon: true, color: true },
        },
      },
      orderBy: [{ year: "desc" }, { month: "desc" }],
    });

    return NextResponse.json(
      {
        data: budgets.map((b) => ({
          ...b,
          totalBudget: b.totalBudget ? Number(b.totalBudget) : null,
          categoryBudget: b.categoryBudget ? Number(b.categoryBudget) : null,
        })),
      },
      { headers: getRateLimitHeaders(rateLimitResult) }
    );
  } catch (error) {
    console.error("Error fetching budgets:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json(
      { error: "Failed to fetch budgets" },
      { status: 500 }
    );
  }
}

// POST /api/budgets - Create or update budget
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
    const rateLimitResult = checkRateLimit(`budgets:write:${session.user.id}`, RateLimits.write);
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const body = await request.json();
    const data = budgetCreateSchema.parse(body);

    // Upsert budget
    const budget = await db.budget.upsert({
      where: {
        workspaceId_year_month_categoryId: {
          workspaceId,
          year: data.year,
          month: data.month,
          categoryId: data.categoryId ?? null,
        },
      },
      update: {
        totalBudget: data.totalBudget,
        categoryBudget: data.categoryBudget,
        alertAt80: data.alertAt80,
        alertAt100: data.alertAt100,
      },
      create: {
        userId: session.user.id,
        workspaceId,
        year: data.year,
        month: data.month,
        totalBudget: data.totalBudget,
        categoryId: data.categoryId,
        categoryBudget: data.categoryBudget,
        alertAt80: data.alertAt80,
        alertAt100: data.alertAt100,
      },
      include: {
        category: {
          select: { id: true, name: true, nameHindi: true, icon: true, color: true },
        },
      },
    });

    return NextResponse.json(
      {
        data: {
          ...budget,
          totalBudget: budget.totalBudget ? Number(budget.totalBudget) : null,
          categoryBudget: budget.categoryBudget ? Number(budget.categoryBudget) : null,
        },
      },
      { headers: getRateLimitHeaders(rateLimitResult) }
    );
  } catch (error) {
    console.error("Error creating budget:", error instanceof Error ? error.message : "Unknown error");
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Failed to create budget" },
      { status: 500 }
    );
  }
}
