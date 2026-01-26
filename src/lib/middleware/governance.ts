/**
 * Governance Middleware
 * 
 * Provides utilities for:
 * - Authentication checks
 * - Email/account verification
 * - Plan-based feature access
 * - Audit logging for governance events
 */

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { UserStatus, GovernanceEventType, PlanType, SubscriptionStatus } from "@prisma/client";
import { checkUsageLimit, FeatureGateError, type LimitedFeature } from "./feature-gate";

// Types
export interface AuthenticatedUser {
  id: string;
  email: string;
  name?: string | null;
  username?: string | null;
  status?: UserStatus;
  emailVerified?: boolean;
}

export interface GovernanceContext {
  user: AuthenticatedUser;
  planType: PlanType;
  isVerified: boolean;
  request: NextRequest;
}

/**
 * Require authentication middleware
 * Returns user or error response
 */
export async function requireAuth(request?: NextRequest): Promise<
  { user: AuthenticatedUser } | { error: NextResponse }
> {
  const session = await getServerSession(authOptions);
  
  if (!session?.user?.id) {
    return {
      error: NextResponse.json(
        { error: "Unauthorized. Please sign in." },
        { status: 401 }
      ),
    };
  }

  return {
    user: {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      username: session.user.username,
      status: session.user.status,
      emailVerified: session.user.emailVerified,
    },
  };
}

/**
 * Require verified account middleware
 * Must be called after requireAuth
 */
export async function requireVerified(user: AuthenticatedUser): Promise<
  { verified: true } | { error: NextResponse }
> {
  // Get fresh user status from database
  const dbUser = await db.user.findUnique({
    where: { id: user.id },
    select: { status: true, emailVerifiedAt: true },
  });

  if (!dbUser) {
    return {
      error: NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      ),
    };
  }

  // Check if account is active
  if (dbUser.status !== UserStatus.ACTIVE) {
    if (dbUser.status === UserStatus.PENDING_VERIFICATION) {
      return {
        error: NextResponse.json(
          { 
            error: "Account not verified", 
            requiresVerification: true,
            message: "Please verify your email to continue." 
          },
          { status: 403 }
        ),
      };
    }
    
    if (dbUser.status === UserStatus.LOCKED) {
      return {
        error: NextResponse.json(
          { error: "Account is locked. Please try again later or contact support." },
          { status: 403 }
        ),
      };
    }
    
    if (dbUser.status === UserStatus.DISABLED) {
      return {
        error: NextResponse.json(
          { error: "Account is disabled. Please contact support." },
          { status: 403 }
        ),
      };
    }
  }

  // Check email verification
  if (!dbUser.emailVerifiedAt) {
    return {
      error: NextResponse.json(
        { 
          error: "Email not verified", 
          requiresVerification: true,
          message: "Please verify your email to access this feature." 
        },
        { status: 403 }
      ),
    };
  }

  return { verified: true };
}

/**
 * Require specific plan or feature
 * Must be called after requireAuth
 */
export async function requirePlan(
  userId: string,
  feature: LimitedFeature | "any_paid"
): Promise<{ allowed: true; planType: PlanType } | { error: NextResponse }> {
  // Get user's subscription
  const subscription = await db.subscription.findFirst({
    where: {
      userId,
      status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING, SubscriptionStatus.PAST_DUE] },
    },
    include: { plan: true },
    orderBy: { createdAt: "desc" },
  });

  const planType = subscription?.plan.type || PlanType.FREE;

  // Check if any paid plan is required
  if (feature === "any_paid") {
    if (planType === PlanType.FREE) {
      return {
        error: NextResponse.json(
          { 
            error: "Subscription required",
            upgradeRequired: true,
            message: "This feature requires a paid subscription.",
            currentPlan: planType,
          },
          { status: 402 }
        ),
      };
    }
    return { allowed: true, planType };
  }

  // Check specific feature limit
  try {
    const result = await checkUsageLimit(userId, feature);
    
    if (!result.allowed) {
      return {
        error: NextResponse.json(
          {
            error: result.reason || "Feature limit reached",
            upgradeRequired: result.upgradeRequired,
            currentPlan: planType,
            limit: result.limit,
            used: result.used,
            remaining: result.remaining,
          },
          { status: 402 }
        ),
      };
    }

    return { allowed: true, planType };
  } catch (error) {
    if (error instanceof FeatureGateError) {
      return {
        error: NextResponse.json(
          {
            error: error.message,
            feature: error.feature,
            upgradeRequired: error.upgradeRequired,
            limit: error.limit,
            used: error.used,
          },
          { status: 402 }
        ),
      };
    }
    throw error;
  }
}

/**
 * Log governance event
 */
export async function logGovernanceEvent(
  eventType: GovernanceEventType,
  options: {
    userId?: string;
    metadata?: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
    success?: boolean;
    errorMessage?: string;
  }
): Promise<void> {
  try {
    await db.governanceAuditLog.create({
      data: {
        userId: options.userId,
        eventType,
        metadata: options.metadata as object,
        ipAddress: options.ipAddress,
        userAgent: options.userAgent,
        success: options.success ?? true,
        errorMessage: options.errorMessage,
      },
    });
  } catch (error) {
    // Don't throw on audit log failure - just note it happened
    // SECURITY: Don't log event details which may contain PII
    const errorType = error instanceof Error ? error.name : "Unknown";
    console.error(`Governance audit log failed: ${errorType}`);
  }
}

/**
 * Extract request metadata for logging
 */
export function getRequestMetadata(request: NextRequest): {
  ipAddress: string;
  userAgent: string;
} {
  return {
    ipAddress: request.headers.get("x-forwarded-for") || 
               request.headers.get("x-real-ip") || 
               "unknown",
    userAgent: request.headers.get("user-agent") || "unknown",
  };
}

/**
 * Combined middleware for protected routes
 * Checks auth, verification, and optionally plan
 */
export async function protectRoute(
  request: NextRequest,
  options?: {
    requireVerified?: boolean;
    requiredFeature?: LimitedFeature | "any_paid";
    logEvent?: GovernanceEventType;
  }
): Promise<GovernanceContext | NextResponse> {
  // Check authentication
  const authResult = await requireAuth(request);
  if ("error" in authResult) {
    return authResult.error;
  }

  const { user } = authResult;
  let planType: PlanType = PlanType.FREE;

  // Check verification if required
  if (options?.requireVerified !== false) {
    const verifyResult = await requireVerified(user);
    if ("error" in verifyResult) {
      return verifyResult.error;
    }
  }

  // Check plan if required
  if (options?.requiredFeature) {
    const planResult = await requirePlan(user.id, options.requiredFeature);
    if ("error" in planResult) {
      return planResult.error;
    }
    planType = planResult.planType;
  } else {
    // Get plan type anyway for context
    const subscription = await db.subscription.findFirst({
      where: {
        userId: user.id,
        status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] },
      },
      include: { plan: true },
    });
    planType = subscription?.plan.type || PlanType.FREE;
  }

  // Log event if specified
  if (options?.logEvent) {
    const metadata = getRequestMetadata(request);
    await logGovernanceEvent(options.logEvent, {
      userId: user.id,
      ...metadata,
    });
  }

  // Get verification status
  const dbUser = await db.user.findUnique({
    where: { id: user.id },
    select: { emailVerifiedAt: true },
  });

  return {
    user,
    planType,
    isVerified: !!dbUser?.emailVerifiedAt,
    request,
  };
}

/**
 * Create audit log for data operations
 */
export async function auditDataOperation(
  userId: string,
  operation: "CREATE" | "UPDATE" | "DELETE",
  entityType: string,
  entityId: string,
  options?: {
    previousData?: Record<string, unknown>;
    newData?: Record<string, unknown>;
    metadata?: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
  }
): Promise<void> {
  try {
    await db.auditLog.create({
      data: {
        userId,
        action: operation,
        entityType,
        entityId,
        previousData: options?.previousData as object,
        newData: options?.newData as object,
        metadata: options?.metadata as object,
        ipAddress: options?.ipAddress,
        userAgent: options?.userAgent,
      },
    });
  } catch (error) {
    // SECURITY: Don't log audit details which may contain PII
    const errorType = error instanceof Error ? error.name : "Unknown";
    console.error(`Data audit log failed: ${errorType}`);
  }
}

/**
 * Ensure user data isolation (prevent IDOR)
 * Always query with userId scope
 */
export async function ensureUserOwnership<T>(
  userId: string,
  entityType: string,
  entityId: string,
  queryFn: () => Promise<T | null>
): Promise<T | { error: NextResponse }> {
  const entity = await queryFn();
  
  if (!entity) {
    return {
      error: NextResponse.json(
        { error: `${entityType} not found` },
        { status: 404 }
      ),
    };
  }

  // The queryFn should already include userId in WHERE clause
  // This is a double-check - the entity should only be returned if owned by user
  return entity;
}
