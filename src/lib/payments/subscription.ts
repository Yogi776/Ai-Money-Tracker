/**
 * Subscription Lifecycle Management
 * 
 * Handles:
 * - Creating subscriptions
 * - Updating subscription status
 * - Handling webhooks
 * - Managing grace periods
 */

import { db } from "@/lib/db";
import {
  SubscriptionStatus,
  GatewayPaymentStatus,
  PlanType,
  BillingInterval,
} from "@prisma/client";
import {
  createSubscription as createRazorpaySubscription,
  fetchSubscription,
  cancelSubscription as cancelRazorpaySubscription,
  createCustomer,
  RazorpaySubscription,
  RazorpayPayment,
} from "./razorpay";
import { getPlan, getPlanPrice } from "./plans";

// Grace period for failed payments (7 days)
const GRACE_PERIOD_DAYS = 7;

// Trial duration
const TRIAL_DAYS = parseInt(process.env.DEFAULT_TRIAL_DAYS || "7", 10);

/**
 * Create or get Razorpay customer ID for a user
 */
export async function getOrCreateCustomer(userId: string): Promise<string> {
  // Check if user already has a subscription with customer ID
  const existingSubscription = await db.subscription.findFirst({
    where: { userId, gatewayCustomerId: { not: null } },
    select: { gatewayCustomerId: true },
  });

  if (existingSubscription?.gatewayCustomerId) {
    return existingSubscription.gatewayCustomerId;
  }

  // Get user details
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { email: true, name: true, mobile: true },
  });

  if (!user) {
    throw new Error("User not found");
  }

  // Create Razorpay customer
  const customer = await createCustomer({
    name: user.name || "Customer",
    email: user.email,
    contact: user.mobile || undefined,
    notes: { userId },
  });

  return customer.id;
}

/**
 * Start a subscription for a user
 */
export async function startSubscription(params: {
  userId: string;
  planType: PlanType;
  billingInterval: BillingInterval;
  razorpayPlanId: string;
}): Promise<{
  subscription: RazorpaySubscription;
  dbSubscription: Awaited<ReturnType<typeof db.subscription.create>>;
}> {
  const { userId, planType, billingInterval, razorpayPlanId } = params;

  // Get or create customer
  const customerId = await getOrCreateCustomer(userId);

  // Get plan for our database
  const plan = await db.plan.findFirst({
    where: { type: planType },
  });

  if (!plan) {
    throw new Error(`Plan ${planType} not found`);
  }

  // Create Razorpay subscription
  const razorpaySubscription = await createRazorpaySubscription({
    planId: razorpayPlanId,
    customerId,
    totalCount: billingInterval === BillingInterval.YEARLY ? 1 : 12,
    notes: {
      userId,
      planType,
      billingInterval,
    },
  });

  // Calculate dates
  const now = new Date();
  const trialEndsAt = new Date(now.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000);
  
  let periodEnd: Date;
  switch (billingInterval) {
    case BillingInterval.QUARTERLY:
      periodEnd = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
      break;
    case BillingInterval.YEARLY:
      periodEnd = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
      break;
    default:
      periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  }

  // Create subscription in database
  const dbSubscription = await db.subscription.create({
    data: {
      userId,
      planId: plan.id,
      status: SubscriptionStatus.TRIALING,
      billingInterval,
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd,
      trialEndsAt,
      gateway: "RAZORPAY",
      gatewayCustomerId: customerId,
      gatewaySubscriptionId: razorpaySubscription.id,
    },
  });

  // Log event
  await db.governanceAuditLog.create({
    data: {
      userId,
      eventType: "SUBSCRIPTION_CREATED",
      metadata: {
        planType,
        billingInterval,
        subscriptionId: dbSubscription.id,
        gatewaySubscriptionId: razorpaySubscription.id,
      },
      success: true,
    },
  });

  return { subscription: razorpaySubscription, dbSubscription };
}

/**
 * Activate a subscription after successful payment
 */
export async function activateSubscription(
  gatewaySubscriptionId: string,
  payment?: RazorpayPayment
): Promise<void> {
  const subscription = await db.subscription.findFirst({
    where: { gatewaySubscriptionId },
    include: { plan: true },
  });

  if (!subscription) {
    throw new Error("Subscription not found");
  }

  // Update subscription status
  await db.subscription.update({
    where: { id: subscription.id },
    data: {
      status: SubscriptionStatus.ACTIVE,
      lastPaymentStatus: GatewayPaymentStatus.CAPTURED,
      lastPaymentAt: payment ? new Date(payment.created_at * 1000) : new Date(),
      lastPaymentAmount: payment?.amount,
      gracePeriodEndsAt: null,
    },
  });

  // Record payment if provided
  if (payment) {
    await db.payment.create({
      data: {
        userId: subscription.userId,
        subscriptionId: subscription.id,
        amount: payment.amount,
        currency: payment.currency,
        status: GatewayPaymentStatus.CAPTURED,
        gateway: "RAZORPAY",
        gatewayPaymentId: payment.id,
      },
    });
  }

  // Log event
  await db.governanceAuditLog.create({
    data: {
      userId: subscription.userId,
      eventType: "PAYMENT_SUCCESS",
      metadata: {
        subscriptionId: subscription.id,
        paymentId: payment?.id,
        amount: payment?.amount,
      },
      success: true,
    },
  });
}

/**
 * Handle payment failure
 */
export async function handlePaymentFailure(
  gatewaySubscriptionId: string,
  payment?: RazorpayPayment
): Promise<void> {
  const subscription = await db.subscription.findFirst({
    where: { gatewaySubscriptionId },
  });

  if (!subscription) {
    throw new Error("Subscription not found");
  }

  // Calculate grace period end
  const gracePeriodEndsAt = new Date();
  gracePeriodEndsAt.setDate(gracePeriodEndsAt.getDate() + GRACE_PERIOD_DAYS);

  // Update subscription
  await db.subscription.update({
    where: { id: subscription.id },
    data: {
      status: SubscriptionStatus.PAST_DUE,
      lastPaymentStatus: GatewayPaymentStatus.FAILED,
      lastPaymentAt: payment ? new Date(payment.created_at * 1000) : new Date(),
      gracePeriodEndsAt,
    },
  });

  // Record failed payment
  if (payment) {
    await db.payment.create({
      data: {
        userId: subscription.userId,
        subscriptionId: subscription.id,
        amount: payment.amount,
        currency: payment.currency,
        status: GatewayPaymentStatus.FAILED,
        gateway: "RAZORPAY",
        gatewayPaymentId: payment.id,
        failureReason: payment.error_description || "Payment failed",
      },
    });
  }

  // Log event
  await db.governanceAuditLog.create({
    data: {
      userId: subscription.userId,
      eventType: "PAYMENT_FAILURE",
      metadata: {
        subscriptionId: subscription.id,
        paymentId: payment?.id,
        errorCode: payment?.error_code,
        errorDescription: payment?.error_description,
        gracePeriodEndsAt,
      },
      success: false,
      errorMessage: payment?.error_description,
    },
  });
}

/**
 * Cancel a subscription
 */
export async function cancelSubscription(
  userId: string,
  subscriptionId: string,
  cancelAtPeriodEnd: boolean = true
): Promise<void> {
  const subscription = await db.subscription.findFirst({
    where: { id: subscriptionId, userId },
  });

  if (!subscription) {
    throw new Error("Subscription not found");
  }

  // Cancel in Razorpay
  if (subscription.gatewaySubscriptionId) {
    await cancelRazorpaySubscription(subscription.gatewaySubscriptionId, cancelAtPeriodEnd);
  }

  // Update in database
  await db.subscription.update({
    where: { id: subscriptionId },
    data: {
      status: SubscriptionStatus.CANCELLED,
      cancelledAt: new Date(),
      // If cancelling at period end, keep current end date
      endedAt: cancelAtPeriodEnd ? null : new Date(),
    },
  });

  // Log event
  await db.governanceAuditLog.create({
    data: {
      userId,
      eventType: "SUBSCRIPTION_CANCELLED",
      metadata: {
        subscriptionId,
        cancelAtPeriodEnd,
        currentPeriodEnd: subscription.currentPeriodEnd,
      },
      success: true,
    },
  });
}

/**
 * Sync subscription status with Razorpay
 */
export async function syncSubscriptionStatus(userId: string): Promise<void> {
  const subscriptions = await db.subscription.findMany({
    where: {
      userId,
      gatewaySubscriptionId: { not: null },
      status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING, SubscriptionStatus.PAST_DUE] },
    },
  });

  for (const subscription of subscriptions) {
    if (!subscription.gatewaySubscriptionId) continue;

    try {
      const razorpaySub = await fetchSubscription(subscription.gatewaySubscriptionId);
      
      // Map Razorpay status to our status
      let newStatus: SubscriptionStatus;
      switch (razorpaySub.status) {
        case "active":
          newStatus = SubscriptionStatus.ACTIVE;
          break;
        case "authenticated":
        case "created":
          newStatus = SubscriptionStatus.TRIALING;
          break;
        case "pending":
        case "halted":
          newStatus = SubscriptionStatus.PAST_DUE;
          break;
        case "cancelled":
          newStatus = SubscriptionStatus.CANCELLED;
          break;
        case "completed":
        case "expired":
          newStatus = SubscriptionStatus.EXPIRED;
          break;
        case "paused":
          newStatus = SubscriptionStatus.PAUSED;
          break;
        default:
          newStatus = subscription.status;
      }

      // Update if status changed
      if (newStatus !== subscription.status) {
        await db.subscription.update({
          where: { id: subscription.id },
          data: {
            status: newStatus,
            currentPeriodStart: new Date(razorpaySub.current_start * 1000),
            currentPeriodEnd: new Date(razorpaySub.current_end * 1000),
            endedAt: razorpaySub.ended_at ? new Date(razorpaySub.ended_at * 1000) : null,
          },
        });
      }
    } catch (error) {
      console.error(`Failed to sync subscription ${subscription.id}:`, error);
    }
  }
}

/**
 * Get user's active subscription with plan details
 */
export async function getActiveSubscription(userId: string) {
  return db.subscription.findFirst({
    where: {
      userId,
      status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING, SubscriptionStatus.PAST_DUE] },
    },
    include: {
      plan: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });
}

/**
 * Check if subscription is in grace period
 */
export function isInGracePeriod(subscription: { status: SubscriptionStatus; gracePeriodEndsAt: Date | null }): boolean {
  if (subscription.status !== SubscriptionStatus.PAST_DUE) return false;
  if (!subscription.gracePeriodEndsAt) return false;
  return new Date() < subscription.gracePeriodEndsAt;
}

/**
 * Expire subscriptions past grace period
 */
export async function expireOverdueSubscriptions(): Promise<number> {
  const result = await db.subscription.updateMany({
    where: {
      status: SubscriptionStatus.PAST_DUE,
      gracePeriodEndsAt: { lt: new Date() },
    },
    data: {
      status: SubscriptionStatus.EXPIRED,
      endedAt: new Date(),
    },
  });

  return result.count;
}

/**
 * Process refund
 */
export async function processRefund(
  paymentId: string,
  amount?: number,
  reason?: string
): Promise<void> {
  const payment = await db.payment.findFirst({
    where: { gatewayPaymentId: paymentId },
    include: { subscription: true },
  });

  if (!payment) {
    throw new Error("Payment not found");
  }

  const refundAmount = amount || payment.amount;

  await db.payment.update({
    where: { id: payment.id },
    data: {
      status: amount && amount < payment.amount 
        ? GatewayPaymentStatus.PARTIALLY_REFUNDED 
        : GatewayPaymentStatus.REFUNDED,
      refundedAmount: refundAmount,
      refundedAt: new Date(),
      refundReason: reason,
    },
  });

  // Log event
  await db.governanceAuditLog.create({
    data: {
      userId: payment.userId,
      eventType: "PAYMENT_REFUNDED",
      metadata: {
        paymentId: payment.id,
        gatewayPaymentId: paymentId,
        refundAmount,
        reason,
      },
      success: true,
    },
  });
}
