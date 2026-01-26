import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { SubscriptionStatus, GatewayPaymentStatus, BillingInterval } from "@prisma/client";
import {
  verifyWebhookSignature,
  type RazorpayWebhookPayload,
  type RazorpayWebhookEvent,
  type RazorpayPayment,
  type RazorpaySubscription,
} from "@/lib/payments";

/**
 * POST /api/payments/webhook
 * 
 * Handle Razorpay webhooks with signature verification and idempotency
 */
export async function POST(request: NextRequest) {
  try {
    // Get raw body for signature verification
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature");

    if (!signature) {
      console.error("Webhook missing signature");
      return NextResponse.json(
        { error: "Missing signature" },
        { status: 400 }
      );
    }

    // Verify signature
    const isValid = verifyWebhookSignature(rawBody, signature);
    if (!isValid) {
      console.error("Webhook signature verification failed");
      return NextResponse.json(
        { error: "Invalid signature" },
        { status: 400 }
      );
    }

    // Parse payload
    const payload: RazorpayWebhookPayload = JSON.parse(rawBody);
    const { event, payload: eventPayload, created_at } = payload;

    // Generate idempotency key
    const idempotencyKey = `${event}_${eventPayload.payment?.entity?.id || eventPayload.subscription?.entity?.id}_${created_at}`;

    // Check idempotency - prevent duplicate processing
    const existingEvent = await db.payment.findFirst({
      where: { idempotencyKey },
    });

    if (existingEvent) {
      // Already processed - skip (don't log idempotency key which contains payment IDs)
      return NextResponse.json({ success: true, message: "Already processed" });
    }

    // Handle different event types
    switch (event) {
      case "payment.captured":
        await handlePaymentCaptured(eventPayload.payment?.entity, idempotencyKey);
        break;

      case "payment.failed":
        await handlePaymentFailed(eventPayload.payment?.entity, idempotencyKey);
        break;

      case "subscription.activated":
        await handleSubscriptionActivated(eventPayload.subscription?.entity);
        break;

      case "subscription.charged":
        await handleSubscriptionCharged(eventPayload.subscription?.entity, eventPayload.payment?.entity, idempotencyKey);
        break;

      case "subscription.halted":
      case "subscription.pending":
        await handleSubscriptionPending(eventPayload.subscription?.entity);
        break;

      case "subscription.cancelled":
        await handleSubscriptionCancelled(eventPayload.subscription?.entity);
        break;

      case "subscription.completed":
        await handleSubscriptionCompleted(eventPayload.subscription?.entity);
        break;

      case "refund.processed":
        await handleRefundProcessed(eventPayload.refund?.entity);
        break;

      default:
        // Log unhandled event type only (no sensitive data)
        console.log(`Unhandled webhook event type: ${event}`);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    // SECURITY: Only log error type, not full details
    const errorType = error instanceof Error ? error.name : "Unknown";
    console.error(`Webhook processing error: ${errorType}`);
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 }
    );
  }
}

/**
 * Handle payment.captured event
 */
async function handlePaymentCaptured(
  payment: RazorpayPayment | undefined,
  idempotencyKey: string
) {
  if (!payment) return;

  const notes = payment.notes || {};
  const userId = notes.userId;
  const planId = notes.planId;
  const billingInterval = notes.billingInterval as BillingInterval;

  if (!userId || !planId) {
    // Missing required data - skip processing (don't log payment details)
    return;
  }

  // Record payment
  await db.payment.create({
    data: {
      userId,
      amount: payment.amount,
      currency: payment.currency,
      status: GatewayPaymentStatus.CAPTURED,
      gateway: "RAZORPAY",
      gatewayPaymentId: payment.id,
      gatewayOrderId: payment.order_id || undefined,
      metadata: payment as object,
      idempotencyKey,
    },
  });

  // Check if there's an existing subscription for this order
  let subscription = await db.subscription.findFirst({
    where: {
      userId,
      planId,
      status: { in: [SubscriptionStatus.TRIALING, SubscriptionStatus.PAST_DUE] },
    },
  });

  // Calculate period dates
  const now = new Date();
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

  if (subscription) {
    // Update existing subscription
    await db.subscription.update({
      where: { id: subscription.id },
      data: {
        status: SubscriptionStatus.ACTIVE,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        lastPaymentStatus: GatewayPaymentStatus.CAPTURED,
        lastPaymentAt: new Date(payment.created_at * 1000),
        lastPaymentAmount: payment.amount,
        gracePeriodEndsAt: null,
      },
    });
  } else {
    // Create new subscription
    await db.subscription.create({
      data: {
        userId,
        planId,
        status: SubscriptionStatus.ACTIVE,
        billingInterval: billingInterval || BillingInterval.MONTHLY,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        gateway: "RAZORPAY",
        lastPaymentStatus: GatewayPaymentStatus.CAPTURED,
        lastPaymentAt: new Date(payment.created_at * 1000),
        lastPaymentAmount: payment.amount,
      },
    });
  }

  // Log governance event
  await db.governanceAuditLog.create({
    data: {
      userId,
      eventType: "PAYMENT_SUCCESS",
      metadata: {
        paymentId: payment.id,
        amount: payment.amount,
        planId,
      },
      success: true,
    },
  });
}

/**
 * Handle payment.failed event
 */
async function handlePaymentFailed(
  payment: RazorpayPayment | undefined,
  idempotencyKey: string
) {
  if (!payment) return;

  const notes = payment.notes || {};
  const userId = notes.userId;

  if (!userId) return;

  // Record failed payment
  await db.payment.create({
    data: {
      userId,
      amount: payment.amount,
      currency: payment.currency,
      status: GatewayPaymentStatus.FAILED,
      gateway: "RAZORPAY",
      gatewayPaymentId: payment.id,
      gatewayOrderId: payment.order_id || undefined,
      failureReason: payment.error_description || "Payment failed",
      metadata: payment as object,
      idempotencyKey,
    },
  });

  // Update subscription if exists
  const subscription = await db.subscription.findFirst({
    where: { userId, status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] } },
  });

  if (subscription) {
    const gracePeriodEndsAt = new Date();
    gracePeriodEndsAt.setDate(gracePeriodEndsAt.getDate() + 7);

    await db.subscription.update({
      where: { id: subscription.id },
      data: {
        status: SubscriptionStatus.PAST_DUE,
        lastPaymentStatus: GatewayPaymentStatus.FAILED,
        lastPaymentAt: new Date(payment.created_at * 1000),
        gracePeriodEndsAt,
      },
    });
  }

  // Log governance event
  await db.governanceAuditLog.create({
    data: {
      userId,
      eventType: "PAYMENT_FAILURE",
      metadata: {
        paymentId: payment.id,
        amount: payment.amount,
        errorCode: payment.error_code,
        errorDescription: payment.error_description,
      },
      success: false,
      errorMessage: payment.error_description,
    },
  });
}

/**
 * Handle subscription.activated event
 */
async function handleSubscriptionActivated(
  subscription: RazorpaySubscription | undefined
) {
  if (!subscription) return;

  const notes = subscription.notes || {};
  const userId = notes.userId;

  if (!userId) return;

  await db.subscription.updateMany({
    where: {
      gatewaySubscriptionId: subscription.id,
    },
    data: {
      status: SubscriptionStatus.ACTIVE,
      currentPeriodStart: new Date(subscription.current_start * 1000),
      currentPeriodEnd: new Date(subscription.current_end * 1000),
    },
  });
}

/**
 * Handle subscription.charged event
 */
async function handleSubscriptionCharged(
  subscription: RazorpaySubscription | undefined,
  payment: RazorpayPayment | undefined,
  idempotencyKey: string
) {
  if (!subscription) return;

  const notes = subscription.notes || {};
  const userId = notes.userId;

  if (!userId) return;

  // Record payment if provided
  if (payment) {
    await db.payment.create({
      data: {
        userId,
        amount: payment.amount,
        currency: payment.currency,
        status: GatewayPaymentStatus.CAPTURED,
        gateway: "RAZORPAY",
        gatewayPaymentId: payment.id,
        metadata: payment as object,
        idempotencyKey,
      },
    });
  }

  // Update subscription
  await db.subscription.updateMany({
    where: { gatewaySubscriptionId: subscription.id },
    data: {
      status: SubscriptionStatus.ACTIVE,
      currentPeriodStart: new Date(subscription.current_start * 1000),
      currentPeriodEnd: new Date(subscription.current_end * 1000),
      lastPaymentStatus: GatewayPaymentStatus.CAPTURED,
      lastPaymentAt: new Date(),
      lastPaymentAmount: payment?.amount,
      gracePeriodEndsAt: null,
    },
  });
}

/**
 * Handle subscription.halted/pending events
 */
async function handleSubscriptionPending(
  subscription: RazorpaySubscription | undefined
) {
  if (!subscription) return;

  const gracePeriodEndsAt = new Date();
  gracePeriodEndsAt.setDate(gracePeriodEndsAt.getDate() + 7);

  await db.subscription.updateMany({
    where: { gatewaySubscriptionId: subscription.id },
    data: {
      status: SubscriptionStatus.PAST_DUE,
      gracePeriodEndsAt,
    },
  });
}

/**
 * Handle subscription.cancelled event
 */
async function handleSubscriptionCancelled(
  subscription: RazorpaySubscription | undefined
) {
  if (!subscription) return;

  await db.subscription.updateMany({
    where: { gatewaySubscriptionId: subscription.id },
    data: {
      status: SubscriptionStatus.CANCELLED,
      cancelledAt: new Date(),
      endedAt: subscription.ended_at ? new Date(subscription.ended_at * 1000) : null,
    },
  });
}

/**
 * Handle subscription.completed event
 */
async function handleSubscriptionCompleted(
  subscription: RazorpaySubscription | undefined
) {
  if (!subscription) return;

  await db.subscription.updateMany({
    where: { gatewaySubscriptionId: subscription.id },
    data: {
      status: SubscriptionStatus.EXPIRED,
      endedAt: subscription.ended_at ? new Date(subscription.ended_at * 1000) : new Date(),
    },
  });
}

/**
 * Handle refund.processed event
 */
async function handleRefundProcessed(refund: unknown) {
  if (!refund || typeof refund !== "object") return;

  const refundData = refund as { payment_id?: string; amount?: number; notes?: Record<string, string> };
  const paymentId = refundData.payment_id;
  const amount = refundData.amount;
  const notes = refundData.notes || {};
  const userId = notes.userId;

  if (!paymentId) return;

  // Update payment record
  await db.payment.updateMany({
    where: { gatewayPaymentId: paymentId },
    data: {
      status: GatewayPaymentStatus.REFUNDED,
      refundedAmount: amount,
      refundedAt: new Date(),
    },
  });

  // Log governance event
  if (userId) {
    await db.governanceAuditLog.create({
      data: {
        userId,
        eventType: "PAYMENT_REFUNDED",
        metadata: refundData,
        success: true,
      },
    });
  }
}
