import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { UserStatus } from "@prisma/client";
import {
  verifyPassword,
  loginSchema,
  formatValidationErrors,
  identifyLoginType,
  checkLockoutStatus,
  recordFailedAttempt,
  resetFailedAttempts,
  canUserLogin,
} from "@/lib/auth/index";
import { checkRateLimit, getRateLimitHeaders } from "@/lib/rate-limit";

// Login rate limit config
const LOGIN_RATE_LIMIT = {
  limit: 5,
  windowMs: 15 * 60 * 1000, // 5 attempts per 15 minutes
};

/**
 * POST /api/auth/login
 * 
 * Login with username/email + password.
 * Returns user data for NextAuth credentials provider.
 */
export async function POST(request: NextRequest) {
  try {
    // Rate limiting by IP
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const rateLimitResult = checkRateLimit(`login:${ip}`, LOGIN_RATE_LIMIT);
    
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again in 15 minutes." },
        { status: 429, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const body = await request.json();

    // Validate input
    const validationResult = loginSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: formatValidationErrors(validationResult.error) },
        { status: 400 }
      );
    }

    const { identifier, password } = validationResult.data;
    const loginType = identifyLoginType(identifier);

    // Find user by email or username
    const user = await db.user.findFirst({
      where: loginType === "email" 
        ? { email: identifier.toLowerCase() }
        : { username: identifier.toLowerCase() },
      select: {
        id: true,
        email: true,
        username: true,
        name: true,
        image: true,
        passwordHash: true,
        status: true,
        failedLoginCount: true,
        lockedUntil: true,
        emailVerifiedAt: true,
      },
    });

    // Generic error to prevent user enumeration
    const genericError = "Invalid credentials. Please check your username/email and password.";

    if (!user) {
      return NextResponse.json(
        { error: genericError },
        { status: 401 }
      );
    }

    // Check if account can login
    const loginStatus = await canUserLogin(user.id);
    if (!loginStatus.canLogin) {
      return NextResponse.json(
        { error: loginStatus.reason || "Cannot login at this time" },
        { status: 403 }
      );
    }

    // Check lockout status
    const lockoutStatus = await checkLockoutStatus(user.id);
    if (lockoutStatus.isLocked) {
      const minutes = lockoutStatus.lockedUntil 
        ? Math.ceil((lockoutStatus.lockedUntil.getTime() - Date.now()) / 60000)
        : 15;
      return NextResponse.json(
        { error: `Account locked. Try again in ${minutes} minute(s).` },
        { status: 403 }
      );
    }

    // Check if user has password (might be OAuth-only account)
    if (!user.passwordHash) {
      return NextResponse.json(
        { error: "This account uses social login. Please sign in with Google or email link." },
        { status: 400 }
      );
    }

    // Verify password
    const isValidPassword = await verifyPassword(user.passwordHash, password);

    if (!isValidPassword) {
      // Record failed attempt
      const failedResult = await recordFailedAttempt(user.id);
      
      if (failedResult.locked) {
        return NextResponse.json(
          { error: "Account locked due to too many failed attempts. Try again in 15 minutes." },
          { status: 403 }
        );
      }

      // Warn user about remaining attempts
      if (failedResult.remainingAttempts <= 3) {
        return NextResponse.json(
          { error: `${genericError} ${failedResult.remainingAttempts} attempts remaining.` },
          { status: 401 }
        );
      }

      return NextResponse.json(
        { error: genericError },
        { status: 401 }
      );
    }

    // Reset failed attempts on successful login
    await resetFailedAttempts(user.id);

    // Log successful login
    await db.governanceAuditLog.create({
      data: {
        userId: user.id,
        eventType: "LOGIN_SUCCESS",
        metadata: { loginType },
        ipAddress: ip,
        userAgent: request.headers.get("user-agent"),
        success: true,
      },
    });

    // Return user data (used by NextAuth credentials provider)
    return NextResponse.json(
      {
        success: true,
        user: {
          id: user.id,
          email: user.email,
          username: user.username,
          name: user.name,
          image: user.image,
          status: user.status,
          emailVerified: !!user.emailVerifiedAt,
        },
        requiresVerification: user.status === UserStatus.PENDING_VERIFICATION,
      },
      { headers: getRateLimitHeaders(rateLimitResult) }
    );
  } catch (error) {
    // SECURITY: Only log error type, not credentials or PII
    const errorType = error instanceof Error ? error.name : "Unknown";
    console.error(`Login error: ${errorType}`);
    return NextResponse.json(
      { error: "Login failed. Please try again." },
      { status: 500 }
    );
  }
}
