import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { PlanType, BillingInterval } from "@prisma/client";
import { z } from "zod";
import {
  createOrder,
  getRazorpayKeyId,
  getPlan,
  getPlanPrice,
  getOrCreateCustomer,
} from "@/lib/payments";

// Request schema
const checkoutSchema = z.object({
  planType: z.enum(["BASIC", "PRO", "FAMILY"]),
  billingInterval: z.enum(["MONTHLY", "QUARTERLY", "YEARLY"]),
});

/**
 * POST /api/payments/create-checkout
 * 
 * Create a Razorpay order for subscription checkout
 */
export async function POST(request: NextRequest) {
  try {
    // Verify auth
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await request.json();

    // Validate input
    const validationResult = checkoutSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Invalid plan or billing interval" },
        { status: 400 }
      );
    }

    const { planType, billingInterval } = validationResult.data;
    const planTypeEnum = planType as PlanType;
    const intervalEnum = billingInterval as BillingInterval;

    // Get user
    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, email: true, name: true, mobile: true },
    });

    if (!user) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    // Check if user already has an active subscription
    const existingSubscription = await db.subscription.findFirst({
      where: {
        userId: user.id,
        status: { in: ["ACTIVE", "TRIALING"] },
      },
      include: { plan: true },
    });

    if (existingSubscription) {
      // Check if trying to subscribe to same or lower plan
      const currentPlanOrder = ["FREE", "BASIC", "PRO", "FAMILY"].indexOf(existingSubscription.plan.type);
      const newPlanOrder = ["FREE", "BASIC", "PRO", "FAMILY"].indexOf(planTypeEnum);
      
      if (newPlanOrder <= currentPlanOrder) {
        return NextResponse.json(
          { error: "You already have an active subscription to this or higher plan" },
          { status: 400 }
        );
      }
    }

    // Get plan details
    const planDef = getPlan(planTypeEnum);
    const amount = getPlanPrice(planTypeEnum, intervalEnum);

    if (amount === 0) {
      return NextResponse.json(
        { error: "Cannot checkout for free plan" },
        { status: 400 }
      );
    }

    // Ensure plan exists in database
    let dbPlan = await db.plan.findFirst({
      where: { type: planTypeEnum },
    });

    if (!dbPlan) {
      // Create plan in database
      dbPlan = await db.plan.create({
        data: {
          name: planDef.name,
          displayName: planDef.displayName,
          description: planDef.description,
          type: planTypeEnum,
          priceMonthly: planDef.priceMonthly,
          priceQuarterly: planDef.priceQuarterly,
          priceYearly: planDef.priceYearly,
          features: planDef.features as object,
          isActive: true,
          sortOrder: planDef.sortOrder,
        },
      });
    }

    // Create Razorpay order
    const order = await createOrder({
      amount,
      currency: "INR",
      receipt: `sub_${user.id}_${Date.now()}`,
      notes: {
        userId: user.id,
        planType,
        billingInterval,
        planId: dbPlan.id,
      },
    });

    // Get or create customer ID for future reference
    let customerId: string | undefined;
    try {
      customerId = await getOrCreateCustomer(user.id);
    } catch (error) {
      console.error("Failed to create customer:", error);
      // Continue without customer ID
    }

    // Return checkout data
    return NextResponse.json({
      success: true,
      order: {
        id: order.id,
        amount: order.amount,
        currency: order.currency,
      },
      plan: {
        type: planTypeEnum,
        name: planDef.displayName,
        interval: intervalEnum,
        amount,
        planId: dbPlan.id,
      },
      customer: {
        id: customerId,
        email: user.email,
        name: user.name,
        contact: user.mobile,
      },
      razorpayKey: getRazorpayKeyId(),
    });
  } catch (error) {
    console.error("Checkout error:", error);
    return NextResponse.json(
      { error: "Failed to create checkout. Please try again." },
      { status: 500 }
    );
  }
}

/**
 * GET /api/payments/create-checkout
 * 
 * Get available plans for checkout
 */
export async function GET() {
  try {
    const plans = await db.plan.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
    });

    return NextResponse.json({
      success: true,
      plans: plans.map((plan) => ({
        id: plan.id,
        type: plan.type,
        name: plan.displayName,
        description: plan.description,
        priceMonthly: plan.priceMonthly,
        priceQuarterly: plan.priceQuarterly,
        priceYearly: plan.priceYearly,
        features: plan.features,
      })),
      razorpayKey: getRazorpayKeyId(),
    });
  } catch (error) {
    console.error("Get plans error:", error);
    return NextResponse.json(
      { error: "Failed to get plans" },
      { status: 500 }
    );
  }
}
