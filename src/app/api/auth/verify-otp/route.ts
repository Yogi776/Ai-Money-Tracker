import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { UserStatus, OTPPurpose } from "@prisma/client";
import { verifyOTP, otpVerifySchema, formatValidationErrors } from "@/lib/auth/index";
import { checkRateLimit, RateLimits, getRateLimitHeaders } from "@/lib/rate-limit";

/**
 * POST /api/auth/verify-otp
 * 
 * Verify OTP for signup, password reset, or sensitive actions.
 */
export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const rateLimitResult = checkRateLimit(`verify-otp:${ip}`, {
      limit: 10,
      windowMs: 60 * 1000, // 10 attempts per minute
    });
    
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: "Too many verification attempts. Please wait." },
        { status: 429, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const body = await request.json();

    // Validate input
    const validationResult = otpVerifySchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: formatValidationErrors(validationResult.error) },
        { status: 400 }
      );
    }

    const { userId, otp, purpose } = validationResult.data;

    // Get user
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, status: true },
    });

    if (!user) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    // Verify OTP
    const otpPurpose = purpose as OTPPurpose;
    const verifyResult = await verifyOTP(userId, otp, otpPurpose);

    if (!verifyResult.success) {
      // Log failed verification
      await db.governanceAuditLog.create({
        data: {
          userId,
          eventType: "OTP_VERIFY_FAILURE",
          metadata: { purpose },
          ipAddress: ip,
          userAgent: request.headers.get("user-agent"),
          success: false,
          errorMessage: verifyResult.error,
        },
      });

      return NextResponse.json(
        { error: verifyResult.error },
        { status: 400 }
      );
    }

    // Handle successful verification based on purpose
    let message = "Verification successful";
    
    switch (otpPurpose) {
      case OTPPurpose.SIGNUP:
        // Activate user account
        await db.user.update({
          where: { id: userId },
          data: {
            status: UserStatus.ACTIVE,
            emailVerifiedAt: new Date(),
          },
        });
        message = "Email verified successfully. You can now log in.";
        break;

      case OTPPurpose.RESET_PASSWORD:
        // Don't change status - just allow password reset
        message = "OTP verified. You can now reset your password.";
        break;

      case OTPPurpose.SENSITIVE_ACTION:
        message = "Action verified successfully.";
        break;

      case OTPPurpose.TWO_FACTOR:
        message = "Login verified successfully.";
        break;
    }

    // Log successful verification
    await db.governanceAuditLog.create({
      data: {
        userId,
        eventType: "OTP_VERIFY_SUCCESS",
        metadata: { purpose },
        ipAddress: ip,
        userAgent: request.headers.get("user-agent"),
        success: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message,
        verified: true,
      },
      { headers: getRateLimitHeaders(rateLimitResult) }
    );
  } catch (error) {
    // SECURITY: Only log error type
    const errorType = error instanceof Error ? error.name : "Unknown";
    console.error(`OTP verification error: ${errorType}`);
    return NextResponse.json(
      { error: "Verification failed. Please try again." },
      { status: 500 }
    );
  }
}
