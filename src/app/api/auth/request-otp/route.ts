import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { OTPChannel, OTPPurpose } from "@prisma/client";
import { z } from "zod";
import { createOTPToken, canRequestOTP, formatValidationErrors } from "@/lib/auth/index";
import { sendOTPEmail } from "@/lib/email/send-otp";
import { checkRateLimit, getRateLimitHeaders } from "@/lib/rate-limit";

// Request schema
const requestOTPSchema = z.object({
  userId: z.string().cuid().optional(),
  email: z.string().email().optional(),
  purpose: z.enum(["SIGNUP", "RESET_PASSWORD", "SENSITIVE_ACTION", "TWO_FACTOR"]),
}).refine(
  (data) => data.userId || data.email,
  { message: "Either userId or email is required" }
);

// Rate limit config for OTP requests
const OTP_REQUEST_RATE_LIMIT = {
  limit: 3,
  windowMs: 15 * 60 * 1000, // 3 requests per 15 minutes
};

/**
 * POST /api/auth/request-otp
 * 
 * Request a new OTP for email verification, password reset, etc.
 */
export async function POST(request: NextRequest) {
  try {
    // Rate limiting by IP
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const rateLimitResult = checkRateLimit(`request-otp:${ip}`, OTP_REQUEST_RATE_LIMIT);
    
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: "Too many OTP requests. Please wait 15 minutes." },
        { status: 429, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const body = await request.json();

    // Validate input
    const validationResult = requestOTPSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: formatValidationErrors(validationResult.error) },
        { status: 400 }
      );
    }

    const { userId, email, purpose } = validationResult.data;

    // Find user
    let user;
    if (userId) {
      user = await db.user.findUnique({
        where: { id: userId },
        select: { id: true, email: true, status: true },
      });
    } else if (email) {
      user = await db.user.findUnique({
        where: { email: email.toLowerCase() },
        select: { id: true, email: true, status: true },
      });
    }

    // Generic response to prevent user enumeration
    const genericSuccess = {
      success: true,
      message: "If the account exists, a verification code has been sent.",
    };

    if (!user) {
      // Don't reveal if user exists
      return NextResponse.json(genericSuccess);
    }

    // Check if user can request OTP
    const otpPurpose = purpose as OTPPurpose;
    const canRequest = await canRequestOTP(user.id, otpPurpose);

    if (!canRequest.canRequest) {
      if (canRequest.waitSeconds) {
        return NextResponse.json(
          { error: `Please wait ${canRequest.waitSeconds} seconds before requesting another code.` },
          { status: 429 }
        );
      }
      return NextResponse.json(
        { error: canRequest.error || "Cannot request OTP at this time." },
        { status: 429 }
      );
    }

    // Create OTP token
    const otpResult = await createOTPToken(
      user.id,
      OTPChannel.EMAIL,
      otpPurpose,
      ip,
      request.headers.get("user-agent") || undefined
    );

    if ("error" in otpResult) {
      return NextResponse.json(
        { error: otpResult.error },
        { status: 429 }
      );
    }

    // Send OTP email
    const emailPurpose = purpose as "SIGNUP" | "RESET_PASSWORD" | "SENSITIVE_ACTION" | "TWO_FACTOR";
    const emailResult = await sendOTPEmail(user.email, otpResult.otp, emailPurpose);

    if (!emailResult.success) {
      // SECURITY: Log failure without email or error details
      console.error("OTP email delivery failed");
      return NextResponse.json(
        { error: "Failed to send verification code. Please try again." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Verification code sent to your email.",
        expiresAt: otpResult.expiresAt,
      },
      { headers: getRateLimitHeaders(rateLimitResult) }
    );
  } catch (error) {
    // SECURITY: Only log error type
    const errorType = error instanceof Error ? error.name : "Unknown";
    console.error(`Request OTP error: ${errorType}`);
    return NextResponse.json(
      { error: "Failed to send verification code. Please try again." },
      { status: 500 }
    );
  }
}
