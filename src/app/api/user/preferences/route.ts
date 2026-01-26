import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { ThemeTemplate } from "@prisma/client";
import { z } from "zod";

/**
 * GET /api/user/preferences
 * 
 * Get current user's preferences
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: {
        currency: true,
        themeTemplate: true,
        useFiscalYear: true,
        locale: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(user);
  } catch (error) {
    console.error("Get preferences error:", error);
    return NextResponse.json(
      { error: "Failed to get preferences" },
      { status: 500 }
    );
  }
}

// Validation schema for preferences update
const preferencesSchema = z.object({
  currency: z.string().length(3).optional(),
  themeTemplate: z.enum(["CLASSIC_INDIAN", "FESTIVE", "MINIMAL", "DARK"]).optional(),
  useFiscalYear: z.boolean().optional(),
  locale: z.string().max(10).optional(),
});

/**
 * PATCH /api/user/preferences
 * 
 * Update user preferences
 */
export async function PATCH(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await request.json();
    
    // Validate input
    const validationResult = preferencesSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Invalid preferences", details: validationResult.error.flatten() },
        { status: 400 }
      );
    }

    const { currency, themeTemplate, useFiscalYear, locale } = validationResult.data;

    // Build update object with only provided fields
    const updateData: {
      currency?: string;
      themeTemplate?: ThemeTemplate;
      useFiscalYear?: boolean;
      locale?: string;
    } = {};

    if (currency !== undefined) updateData.currency = currency;
    if (themeTemplate !== undefined) updateData.themeTemplate = themeTemplate as ThemeTemplate;
    if (useFiscalYear !== undefined) updateData.useFiscalYear = useFiscalYear;
    if (locale !== undefined) updateData.locale = locale;

    // Update user
    const updatedUser = await db.user.update({
      where: { id: session.user.id },
      data: updateData,
      select: {
        currency: true,
        themeTemplate: true,
        useFiscalYear: true,
        locale: true,
      },
    });

    return NextResponse.json({
      success: true,
      preferences: updatedUser,
    });
  } catch (error) {
    console.error("Update preferences error:", error);
    return NextResponse.json(
      { error: "Failed to update preferences" },
      { status: 500 }
    );
  }
}
