import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { categoryCreateSchema } from "@/lib/validations/category";
import { checkRateLimit, RateLimits, getRateLimitHeaders } from "@/lib/rate-limit";

// GET /api/categories - List categories
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Rate limiting
    const rateLimitResult = checkRateLimit(`categories:${session.user.id}`, RateLimits.api);
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const categories = await db.category.findMany({
      where: {
        OR: [
          { userId: session.user.id },
          { isSystem: true },
        ],
      },
      orderBy: { sortOrder: "asc" },
    });

    return NextResponse.json(
      { data: categories },
      { headers: getRateLimitHeaders(rateLimitResult) }
    );
  } catch (error) {
    // Log error without exposing details
    console.error("Error fetching categories:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json(
      { error: "Failed to fetch categories" },
      { status: 500 }
    );
  }
}

// POST /api/categories - Create custom category
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Rate limiting for write operations
    const rateLimitResult = checkRateLimit(`categories:write:${session.user.id}`, RateLimits.write);
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const body = await request.json();
    
    // Validate input with Zod schema
    const parseResult = categoryCreateSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parseResult.error.flatten().fieldErrors },
        { status: 400, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const { name, nameHindi, icon, color } = parseResult.data;

    // Check for duplicate
    const existing = await db.category.findFirst({
      where: { userId: session.user.id, name },
    });

    if (existing) {
      return NextResponse.json(
        { error: "Category already exists" },
        { status: 400, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const category = await db.category.create({
      data: {
        userId: session.user.id,
        name,
        nameHindi,
        icon,
        color,
        isSystem: false,
      },
    });

    return NextResponse.json(
      { data: category },
      { headers: getRateLimitHeaders(rateLimitResult) }
    );
  } catch (error) {
    console.error("Error creating category:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json(
      { error: "Failed to create category" },
      { status: 500 }
    );
  }
}
