import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { expenseUpdateSchema } from "@/lib/validations/expense";
import { Prisma } from "@prisma/client";
import { checkRateLimit, RateLimits, getRateLimitHeaders } from "@/lib/rate-limit";
import { getActiveWorkspaceId } from "@/lib/workspace";

// GET /api/expenses/[id] - Get single expense
export async function GET(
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

    // Rate limiting
    const rateLimitResult = checkRateLimit(`expenses:${session.user.id}`, RateLimits.api);
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const { id } = await params;

    const expense = await db.expense.findFirst({
      where: {
        id,
        userId: session.user.id,
        workspaceId,
        deletedAt: null,
      },
      include: {
        category: {
          select: { id: true, name: true, nameHindi: true, icon: true, color: true },
        },
        merchant: {
          select: { id: true, name: true },
        },
        schedule: {
          select: { id: true, name: true },
        },
        refundOf: {
          select: { id: true, amount: true, date: true },
        },
        refunds: {
          select: { id: true, amount: true, date: true },
        },
      },
    });

    if (!expense) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    }

    return NextResponse.json(
      { data: { ...expense, amount: Number(expense.amount) } },
      { headers: getRateLimitHeaders(rateLimitResult) }
    );
  } catch (error) {
    console.error("Error fetching expense:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json(
      { error: "Failed to fetch expense" },
      { status: 500 }
    );
  }
}

// PUT /api/expenses/[id] - Update expense
export async function PUT(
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
    const rateLimitResult = checkRateLimit(`expenses:write:${session.user.id}`, RateLimits.write);
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const { id } = await params;

    // Verify ownership
    const existing = await db.expense.findFirst({
      where: { id, userId: session.user.id, workspaceId, deletedAt: null },
    });

    if (!existing) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    }

    const body = await request.json();
    const data = expenseUpdateSchema.parse(body);

    const expense = await db.expense.update({
      where: { id },
      data: {
        ...data,
        version: { increment: 1 },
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
        action: "UPDATE",
        entityType: "Expense",
        entityId: expense.id,
        previousData: existing as unknown as Prisma.JsonObject,
        newData: expense as unknown as Prisma.JsonObject,
        source: "MANUAL",
      },
    });

    return NextResponse.json(
      { data: { ...expense, amount: Number(expense.amount) } },
      { headers: getRateLimitHeaders(rateLimitResult) }
    );
  } catch (error) {
    console.error("Error updating expense:", error instanceof Error ? error.message : "Unknown error");
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Failed to update expense" },
      { status: 500 }
    );
  }
}

// DELETE /api/expenses/[id] - Soft delete expense
export async function DELETE(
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
    const rateLimitResult = checkRateLimit(`expenses:write:${session.user.id}`, RateLimits.write);
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const { id } = await params;

    // Verify ownership
    const existing = await db.expense.findFirst({
      where: { id, userId: session.user.id, workspaceId, deletedAt: null },
    });

    if (!existing) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    }

    // Soft delete
    await db.expense.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    // Create audit log
    await db.auditLog.create({
      data: {
        userId: session.user.id,
        action: "DELETE",
        entityType: "Expense",
        entityId: id,
        previousData: existing as unknown as Prisma.JsonObject,
        source: "MANUAL",
      },
    });

    return NextResponse.json(
      { success: true },
      { headers: getRateLimitHeaders(rateLimitResult) }
    );
  } catch (error) {
    console.error("Error deleting expense:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json(
      { error: "Failed to delete expense" },
      { status: 500 }
    );
  }
}
