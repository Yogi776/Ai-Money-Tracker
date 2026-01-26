/**
 * Feature Gating Middleware
 * 
 * Provides utilities for:
 * - Checking if user has access to features
 * - Enforcing plan limits (expenses, schedules, AI messages)
 * - Tracking feature usage
 */

import { db } from "@/lib/db";
import { PlanType, SubscriptionStatus } from "@prisma/client";
import { getPlan, isWithinLimit, getRemainingLimit, type PlanFeatures } from "@/lib/payments/plans";
import { format } from "date-fns";
import { getActiveWorkspaceId } from "@/lib/workspace";

// Feature names for type safety
export type FeatureName = keyof PlanFeatures;

export type LimitedFeature = "maxExpensesPerMonth" | "maxSchedules" | "aiMessagesPerMonth";

export interface FeatureCheckResult {
  allowed: boolean;
  reason?: string;
  limit?: number | "unlimited";
  used?: number;
  remaining?: number | "unlimited";
  upgradeRequired?: boolean;
}

/**
 * Get user's current plan type
 */
export async function getUserPlanType(userId: string): Promise<PlanType> {
  const subscription = await db.subscription.findFirst({
    where: {
      userId,
      status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING, SubscriptionStatus.PAST_DUE] },
    },
    include: { plan: true },
    orderBy: { createdAt: "desc" },
  });

  return subscription?.plan.type || PlanType.FREE;
}

/**
 * Get user's plan features
 */
export async function getUserFeatures(userId: string): Promise<PlanFeatures> {
  const planType = await getUserPlanType(userId);
  return getPlan(planType).features;
}

/**
 * Check if user has access to a boolean feature
 */
export async function canAccessFeature(
  userId: string,
  feature: FeatureName
): Promise<FeatureCheckResult> {
  const planType = await getUserPlanType(userId);
  const planFeatures = getPlan(planType).features;
  const featureValue = planFeatures[feature];

  if (typeof featureValue === "boolean") {
    return {
      allowed: featureValue,
      upgradeRequired: !featureValue,
      reason: featureValue ? undefined : `${feature} requires a paid plan`,
    };
  }

  // For numeric limits, check if any access is allowed
  if (typeof featureValue === "number") {
    const hasAnyAccess = featureValue !== 0;
    return {
      allowed: hasAnyAccess,
      limit: featureValue === -1 ? "unlimited" : featureValue,
      upgradeRequired: !hasAnyAccess,
    };
  }

  // For arrays (templates), check if not empty
  if (Array.isArray(featureValue)) {
    return {
      allowed: featureValue.length > 0,
      upgradeRequired: featureValue.length === 0,
    };
  }

  return { allowed: true };
}

/**
 * Check if user is within usage limit for a limited feature
 */
export async function checkUsageLimit(
  userId: string,
  feature: LimitedFeature
): Promise<FeatureCheckResult> {
  if (
    feature === "aiMessagesPerMonth" &&
    process.env.OPENAI_API_KEY &&
    process.env.ENABLE_AI_LIMITS !== "true"
  ) {
    return {
      allowed: true,
      limit: "unlimited",
      remaining: "unlimited",
    };
  }

  const planType = await getUserPlanType(userId);
  const planFeatures = getPlan(planType).features;
  const limit = planFeatures[feature];

  // Unlimited
  if (limit === -1) {
    return {
      allowed: true,
      limit: "unlimited",
      remaining: "unlimited",
    };
  }

  // Get current usage
  const monthKey = format(new Date(), "yyyy-MM");
  const usage = await getFeatureUsage(userId, feature, monthKey);

  const remaining = Math.max(0, limit - usage);
  const allowed = remaining > 0;

  return {
    allowed,
    limit,
    used: usage,
    remaining,
    upgradeRequired: !allowed,
    reason: allowed ? undefined : `Monthly ${feature} limit (${limit}) reached`,
  };
}

/**
 * Get feature usage for a user in their active workspace
 */
async function getFeatureUsage(
  userId: string,
  feature: LimitedFeature,
  monthKey: string
): Promise<number> {
  const workspaceId = await getActiveWorkspaceId(userId);
  
  // If no workspace, return 0 (will be created on first increment)
  if (!workspaceId) return 0;
  
  const featureUsage = await db.featureUsage.findUnique({
    where: { workspaceId_monthKey: { workspaceId, monthKey } },
  });

  if (!featureUsage) return 0;

  switch (feature) {
    case "maxExpensesPerMonth":
      return featureUsage.expensesCreated;
    case "aiMessagesPerMonth":
      return featureUsage.aiMessagesUsed;
    case "maxSchedules":
      // For schedules, count active schedules instead of monthly usage
      return await db.recurringSchedule.count({
        where: { workspaceId, isActive: true },
      });
    default:
      return 0;
  }
}

/**
 * Increment feature usage
 */
export async function incrementUsage(
  userId: string,
  feature: LimitedFeature,
  amount: number = 1
): Promise<void> {
  const monthKey = format(new Date(), "yyyy-MM");

  // For schedules, we don't track monthly - it's a count of active schedules
  if (feature === "maxSchedules") return;

  const workspaceId = await getActiveWorkspaceId(userId);
  
  // If no workspace, skip tracking (user needs to be in a workspace)
  if (!workspaceId) return;

  const updateField = feature === "maxExpensesPerMonth" 
    ? "expensesCreated" 
    : "aiMessagesUsed";

  await db.featureUsage.upsert({
    where: { workspaceId_monthKey: { workspaceId, monthKey } },
    update: {
      [updateField]: { increment: amount },
    },
    create: {
      userId,
      workspaceId,
      monthKey,
      [updateField]: amount,
    },
  });
}

/**
 * Enforce feature access - throws error if not allowed
 */
export async function enforceFeature(
  userId: string,
  feature: FeatureName
): Promise<void> {
  const result = await canAccessFeature(userId, feature);
  
  if (!result.allowed) {
    throw new FeatureGateError(
      result.reason || `Access to ${feature} is not available on your current plan`,
      feature,
      result.upgradeRequired
    );
  }
}

/**
 * Enforce usage limit - throws error if limit exceeded
 */
export async function enforceUsageLimit(
  userId: string,
  feature: LimitedFeature
): Promise<void> {
  const result = await checkUsageLimit(userId, feature);
  
  if (!result.allowed) {
    throw new FeatureGateError(
      result.reason || `Usage limit for ${feature} exceeded`,
      feature,
      result.upgradeRequired,
      result.limit,
      result.used
    );
  }
}

/**
 * Custom error for feature gating
 */
export class FeatureGateError extends Error {
  public readonly feature: string;
  public readonly upgradeRequired: boolean;
  public readonly limit?: number | "unlimited";
  public readonly used?: number;

  constructor(
    message: string,
    feature: string,
    upgradeRequired: boolean = true,
    limit?: number | "unlimited",
    used?: number
  ) {
    super(message);
    this.name = "FeatureGateError";
    this.feature = feature;
    this.upgradeRequired = upgradeRequired;
    this.limit = limit;
    this.used = used;
  }
}

/**
 * Get all feature limits and usage for a user
 */
export async function getFeatureSummary(userId: string) {
  const planType = await getUserPlanType(userId);
  const planFeatures = getPlan(planType).features;
  const monthKey = format(new Date(), "yyyy-MM");
  const workspaceId = await getActiveWorkspaceId(userId);

  // Get usage data
  const featureUsage = workspaceId 
    ? await db.featureUsage.findUnique({
        where: { workspaceId_monthKey: { workspaceId, monthKey } },
      })
    : null;

  const activeSchedules = workspaceId
    ? await db.recurringSchedule.count({
        where: { workspaceId, isActive: true },
      })
    : 0;

  return {
    planType,
    features: planFeatures,
    usage: {
      expensesCreated: featureUsage?.expensesCreated || 0,
      aiMessagesUsed: featureUsage?.aiMessagesUsed || 0,
      schedulesActive: activeSchedules,
      exportsCount: featureUsage?.exportsCount || 0,
    },
    limits: {
      expenses: {
        limit: planFeatures.maxExpensesPerMonth,
        used: featureUsage?.expensesCreated || 0,
        remaining: getRemainingLimit(planType, "maxExpensesPerMonth", featureUsage?.expensesCreated || 0),
      },
      aiMessages: {
        limit: planFeatures.aiMessagesPerMonth,
        used: featureUsage?.aiMessagesUsed || 0,
        remaining: getRemainingLimit(planType, "aiMessagesPerMonth", featureUsage?.aiMessagesUsed || 0),
      },
      schedules: {
        limit: planFeatures.maxSchedules,
        used: activeSchedules,
        remaining: getRemainingLimit(planType, "maxSchedules", activeSchedules),
      },
    },
    booleanFeatures: {
      exportCsv: planFeatures.exportCsv,
      exportPdf: planFeatures.exportPdf,
      advancedAnalytics: planFeatures.advancedAnalytics,
      budgetAlerts: planFeatures.budgetAlerts,
      multiUser: planFeatures.multiUser,
      prioritySupport: planFeatures.prioritySupport,
    },
  };
}

/**
 * Middleware helper for API routes
 */
export function withFeatureGate(feature: FeatureName | LimitedFeature) {
  return async (userId: string): Promise<FeatureCheckResult> => {
    if (["maxExpensesPerMonth", "maxSchedules", "aiMessagesPerMonth"].includes(feature)) {
      return checkUsageLimit(userId, feature as LimitedFeature);
    }
    return canAccessFeature(userId, feature);
  };
}
