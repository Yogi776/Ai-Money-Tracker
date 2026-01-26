import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  getActiveSubscription,
  syncSubscriptionStatus,
  cancelUserSubscription,
  isInGracePeriod,
  getPlan,
} from "@/lib/payments";
import { SubscriptionStatus } from "@prisma/client";

/**
 * GET /api/payments/subscription
 * 
 * Get current user's subscription status
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Sync subscription status with Razorpay (optional, can be removed for performance)
    const shouldSync = request.nextUrl.searchParams.get("sync") === "true";
    if (shouldSync) {
      await syncSubscriptionStatus(session.user.id);
    }

    // Get active subscription
    const subscription = await getActiveSubscription(session.user.id);

    if (!subscription) {
      // Return free tier info
      return NextResponse.json({
        success: true,
        hasSubscription: false,
        plan: {
          type: "FREE",
          name: "Free",
          features: getPlan("FREE").features,
        },
      });
    }

    // Check grace period
    const inGracePeriod = isInGracePeriod(subscription);

    return NextResponse.json({
      success: true,
      hasSubscription: true,
      subscription: {
        id: subscription.id,
        status: subscription.status,
        billingInterval: subscription.billingInterval,
        currentPeriodStart: subscription.currentPeriodStart,
        currentPeriodEnd: subscription.currentPeriodEnd,
        trialEndsAt: subscription.trialEndsAt,
        cancelledAt: subscription.cancelledAt,
        inGracePeriod,
        gracePeriodEndsAt: subscription.gracePeriodEndsAt,
      },
      plan: {
        id: subscription.plan.id,
        type: subscription.plan.type,
        name: subscription.plan.displayName,
        features: subscription.plan.features,
      },
    });
  } catch (error) {
    console.error("Get subscription error:", error);
    return NextResponse.json(
      { error: "Failed to get subscription" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/payments/subscription
 * 
 * Cancel current subscription
 */
export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const cancelAtPeriodEnd = body.cancelAtPeriodEnd !== false; // Default true

    // Get active subscription
    const subscription = await db.subscription.findFirst({
      where: {
        userId: session.user.id,
        status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] },
      },
    });

    if (!subscription) {
      return NextResponse.json(
        { error: "No active subscription found" },
        { status: 404 }
      );
    }

    // Cancel subscription
    await cancelUserSubscription(session.user.id, subscription.id, cancelAtPeriodEnd);

    return NextResponse.json({
      success: true,
      message: cancelAtPeriodEnd
        ? `Subscription will be cancelled at the end of the current period (${subscription.currentPeriodEnd.toLocaleDateString()})`
        : "Subscription cancelled immediately",
      cancelledAt: new Date(),
      accessUntil: cancelAtPeriodEnd ? subscription.currentPeriodEnd : new Date(),
    });
  } catch (error) {
    console.error("Cancel subscription error:", error);
    return NextResponse.json(
      { error: "Failed to cancel subscription" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/payments/subscription/verify
 * 
 * Verify payment and activate subscription
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { razorpay_payment_id, razorpay_order_id, razorpay_signature, planId, billingInterval } = body;

    if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature) {
      return NextResponse.json(
        { error: "Missing payment verification details" },
        { status: 400 }
      );
    }

    // Verify signature
    const { verifyPaymentSignature } = await import("@/lib/payments");
    const isValid = verifyPaymentSignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });

    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid payment signature" },
        { status: 400 }
      );
    }

    // Get plan
    const plan = await db.plan.findUnique({
      where: { id: planId },
    });

    if (!plan) {
      return NextResponse.json(
        { error: "Invalid plan" },
        { status: 400 }
      );
    }

    // Calculate period dates
    const now = new Date();
    let periodEnd: Date;
    
    switch (billingInterval) {
      case "QUARTERLY":
        periodEnd = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
        break;
      case "YEARLY":
        periodEnd = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
        break;
      default:
        periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    }

    // Create or update subscription
    const subscription = await db.subscription.upsert({
      where: {
        id: body.subscriptionId || "new",
      },
      update: {
        status: SubscriptionStatus.ACTIVE,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        lastPaymentAt: now,
      },
      create: {
        userId: session.user.id,
        planId: plan.id,
        status: SubscriptionStatus.ACTIVE,
        billingInterval: billingInterval || "MONTHLY",
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        gateway: "RAZORPAY",
        lastPaymentAt: now,
      },
    });

    // Log event
    await db.governanceAuditLog.create({
      data: {
        userId: session.user.id,
        eventType: "SUBSCRIPTION_CREATED",
        metadata: {
          subscriptionId: subscription.id,
          planType: plan.type,
          billingInterval,
          paymentId: razorpay_payment_id,
        },
        success: true,
      },
    });

    return NextResponse.json({
      success: true,
      subscription: {
        id: subscription.id,
        status: subscription.status,
        plan: {
          type: plan.type,
          name: plan.displayName,
        },
        currentPeriodEnd: subscription.currentPeriodEnd,
      },
    });
  } catch (error) {
    console.error("Verify payment error:", error);
    return NextResponse.json(
      { error: "Failed to verify payment" },
      { status: 500 }
    );
  }
}
