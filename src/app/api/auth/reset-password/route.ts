import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { OTPChannel, OTPPurpose } from "@prisma/client";
import { z } from "zod";
import {
  hashPassword,
  verifyOTP,
  createOTPToken,
  passwordSchema,
  emailSchema,
  formatValidationErrors,
} from "@/lib/auth/index";
import { sendOTPEmail } from "@/lib/email/send-otp";
import { checkRateLimit, getRateLimitHeaders } from "@/lib/rate-limit";

// Request reset schema
const requestResetSchema = z.object({
  email: emailSchema,
});

// Confirm reset schema
const confirmResetSchema = z.object({
  email: emailSchema,
  otp: z.string().length(6).regex(/^\d+$/, "OTP must be 6 digits"),
  newPassword: passwordSchema,
});

// Rate limit config
const RESET_RATE_LIMIT = {
  limit: 3,
  windowMs: 15 * 60 * 1000, // 3 requests per 15 minutes
};

/**
 * POST /api/auth/reset-password
 * 
 * Request password reset (sends OTP)
 */
export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const rateLimitResult = checkRateLimit(`reset-password:${ip}`, RESET_RATE_LIMIT);
    
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: "Too many reset attempts. Please wait 15 minutes." },
        { status: 429, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const body = await request.json();

    // Validate input
    const validationResult = requestResetSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: formatValidationErrors(validationResult.error) },
        { status: 400 }
      );
    }

    const { email } = validationResult.data;

    // Find user
    const user = await db.user.findUnique({
      where: { email },
      select: { id: true, email: true, passwordHash: true },
    });

    // Generic response to prevent user enumeration
    const genericSuccess = {
      success: true,
      message: "If the account exists, a reset code has been sent to your email.",
    };

    if (!user) {
      return NextResponse.json(genericSuccess);
    }

    // Check if user has password (OAuth-only accounts can't reset password)
    if (!user.passwordHash) {
      return NextResponse.json(genericSuccess);
    }

    // Create OTP for password reset
    const otpResult = await createOTPToken(
      user.id,
      OTPChannel.EMAIL,
      OTPPurpose.RESET_PASSWORD,
      ip,
      request.headers.get("user-agent") || undefined
    );

    if ("error" in otpResult) {
      return NextResponse.json(
        { error: otpResult.error },
        { status: 429 }
      );
    }

    // Send reset email
    const emailResult = await sendOTPEmail(user.email, otpResult.otp, "RESET_PASSWORD");

    if (!emailResult.success) {
      // SECURITY: Log failure without email or error details
      console.error("Password reset email delivery failed");
    }

    return NextResponse.json(
      {
        success: true,
        message: "If the account exists, a reset code has been sent to your email.",
        expiresAt: otpResult.expiresAt,
      },
      { headers: getRateLimitHeaders(rateLimitResult) }
    );
  } catch (error) {
    // SECURITY: Only log error type
    const errorType = error instanceof Error ? error.name : "Unknown";
    console.error(`Password reset request error: ${errorType}`);
    return NextResponse.json(
      { error: "Failed to process request. Please try again." },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/auth/reset-password
 * 
 * Confirm password reset with OTP
 */
export async function PUT(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const rateLimitResult = checkRateLimit(`reset-confirm:${ip}`, {
      limit: 5,
      windowMs: 15 * 60 * 1000,
    });
    
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: "Too many attempts. Please wait." },
        { status: 429, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const body = await request.json();

    // Validate input
    const validationResult = confirmResetSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: formatValidationErrors(validationResult.error) },
        { status: 400 }
      );
    }

    const { email, otp, newPassword } = validationResult.data;

    // Find user
    const user = await db.user.findUnique({
      where: { email },
      select: { id: true, email: true },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Invalid reset request" },
        { status: 400 }
      );
    }

    // Verify OTP
    const verifyResult = await verifyOTP(user.id, otp, OTPPurpose.RESET_PASSWORD);

    if (!verifyResult.success) {
      return NextResponse.json(
        { error: verifyResult.error },
        { status: 400 }
      );
    }

    // Hash new password
    const passwordHash = await hashPassword(newPassword);

    // Update password and invalidate all sessions
    await db.$transaction([
      db.user.update({
        where: { id: user.id },
        data: { passwordHash },
      }),
      // Invalidate all existing sessions for security
      db.session.deleteMany({
        where: { userId: user.id },
      }),
    ]);

    // Log password change
    await db.governanceAuditLog.create({
      data: {
        userId: user.id,
        eventType: "PASSWORD_RESET",
        metadata: { method: "otp_verification" },
        ipAddress: ip,
        userAgent: request.headers.get("user-agent"),
        success: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Password reset successful. Please log in with your new password.",
      },
      { headers: getRateLimitHeaders(rateLimitResult) }
    );
  } catch (error) {
    // SECURITY: Only log error type
    const errorType = error instanceof Error ? error.name : "Unknown";
    console.error(`Password reset confirm error: ${errorType}`);
    return NextResponse.json(
      { error: "Failed to reset password. Please try again." },
      { status: 500 }
    );
  }
}
