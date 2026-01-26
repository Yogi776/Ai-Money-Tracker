/**
 * Unit tests for Payment utilities
 */

import { describe, it, expect } from "vitest";
import {
  PLANS,
  getPlan,
  getAllPlans,
  getPlanPrice,
  formatPriceINR,
  getIntervalDiscount,
  calculateSavings,
  hasFeature,
  isWithinLimit,
  getRemainingLimit,
} from "./plans";
import {
  toPaise,
  toRupees,
} from "./razorpay";
import { PlanType, BillingInterval } from "@prisma/client";

// ============================================================================
// PLAN TESTS
// ============================================================================

describe("Plan Definitions", () => {
  it("should have all required plans", () => {
    expect(PLANS.FREE).toBeDefined();
    expect(PLANS.BASIC).toBeDefined();
    expect(PLANS.PRO).toBeDefined();
    expect(PLANS.FAMILY).toBeDefined();
  });

  it("should return correct plan by type", () => {
    const freePlan = getPlan(PlanType.FREE);
    expect(freePlan.type).toBe(PlanType.FREE);
    expect(freePlan.priceMonthly).toBe(0);

    const basicPlan = getPlan(PlanType.BASIC);
    expect(basicPlan.type).toBe(PlanType.BASIC);
    expect(basicPlan.priceMonthly).toBe(9900);
  });

  it("should return all plans sorted", () => {
    const plans = getAllPlans();
    expect(plans.length).toBe(4);
    expect(plans[0].type).toBe(PlanType.FREE);
    expect(plans[1].type).toBe(PlanType.BASIC);
    expect(plans[2].type).toBe(PlanType.PRO);
    expect(plans[3].type).toBe(PlanType.FAMILY);
  });
});

describe("Plan Pricing", () => {
  it("should return correct price for billing interval", () => {
    // Basic plan
    expect(getPlanPrice(PlanType.BASIC, BillingInterval.MONTHLY)).toBe(9900);
    expect(getPlanPrice(PlanType.BASIC, BillingInterval.QUARTERLY)).toBe(26700);
    expect(getPlanPrice(PlanType.BASIC, BillingInterval.YEARLY)).toBe(95000);

    // Pro plan
    expect(getPlanPrice(PlanType.PRO, BillingInterval.MONTHLY)).toBe(19900);
  });

  it("should format price correctly in INR", () => {
    expect(formatPriceINR(9900)).toBe("₹99");
    expect(formatPriceINR(19900)).toBe("₹199");
    expect(formatPriceINR(95000)).toBe("₹950");
  });

  it("should return correct discount percentage", () => {
    expect(getIntervalDiscount(BillingInterval.MONTHLY)).toBe(0);
    expect(getIntervalDiscount(BillingInterval.QUARTERLY)).toBe(10);
    expect(getIntervalDiscount(BillingInterval.YEARLY)).toBe(20);
  });

  it("should calculate savings correctly", () => {
    // Basic yearly: 99 * 12 = 1188, yearly price = 950, savings = 238
    const basicYearlySavings = calculateSavings(PlanType.BASIC, BillingInterval.YEARLY);
    expect(basicYearlySavings).toBe(9900 * 12 - 95000);

    // Basic quarterly: 99 * 3 = 297, quarterly price = 267, savings = 30
    const basicQuarterlySavings = calculateSavings(PlanType.BASIC, BillingInterval.QUARTERLY);
    expect(basicQuarterlySavings).toBe(9900 * 3 - 26700);
  });
});

describe("Feature Access", () => {
  it("should check boolean features correctly", () => {
    // Free plan
    expect(hasFeature(PlanType.FREE, "exportCsv")).toBe(false);
    expect(hasFeature(PlanType.FREE, "budgetAlerts")).toBe(false);

    // Basic plan
    expect(hasFeature(PlanType.BASIC, "exportCsv")).toBe(true);
    expect(hasFeature(PlanType.BASIC, "exportPdf")).toBe(false);
    expect(hasFeature(PlanType.BASIC, "budgetAlerts")).toBe(true);

    // Pro plan
    expect(hasFeature(PlanType.PRO, "exportCsv")).toBe(true);
    expect(hasFeature(PlanType.PRO, "exportPdf")).toBe(true);
    expect(hasFeature(PlanType.PRO, "advancedAnalytics")).toBe(true);
  });

  it("should check numeric limits correctly", () => {
    // Free plan limits
    expect(isWithinLimit(PlanType.FREE, "maxExpensesPerMonth", 0)).toBe(true);
    expect(isWithinLimit(PlanType.FREE, "maxExpensesPerMonth", 49)).toBe(true);
    expect(isWithinLimit(PlanType.FREE, "maxExpensesPerMonth", 50)).toBe(false);

    // Basic plan - unlimited expenses
    expect(isWithinLimit(PlanType.BASIC, "maxExpensesPerMonth", 1000)).toBe(true);
    
    // AI messages
    expect(isWithinLimit(PlanType.FREE, "aiMessagesPerMonth", 4)).toBe(true);
    expect(isWithinLimit(PlanType.FREE, "aiMessagesPerMonth", 5)).toBe(false);
    expect(isWithinLimit(PlanType.BASIC, "aiMessagesPerMonth", 49)).toBe(true);
  });

  it("should calculate remaining limits correctly", () => {
    // Free plan
    expect(getRemainingLimit(PlanType.FREE, "maxExpensesPerMonth", 30)).toBe(20);
    expect(getRemainingLimit(PlanType.FREE, "aiMessagesPerMonth", 3)).toBe(2);
    
    // Unlimited
    expect(getRemainingLimit(PlanType.BASIC, "maxExpensesPerMonth", 1000)).toBe("unlimited");
    expect(getRemainingLimit(PlanType.PRO, "maxSchedules", 50)).toBe("unlimited");

    // At or over limit
    expect(getRemainingLimit(PlanType.FREE, "maxExpensesPerMonth", 50)).toBe(0);
    expect(getRemainingLimit(PlanType.FREE, "maxExpensesPerMonth", 100)).toBe(0);
  });
});

// ============================================================================
// CURRENCY CONVERSION TESTS
// ============================================================================

describe("Currency Conversion", () => {
  it("should convert rupees to paise", () => {
    expect(toPaise(99)).toBe(9900);
    expect(toPaise(199.50)).toBe(19950);
    expect(toPaise(0)).toBe(0);
    expect(toPaise(1)).toBe(100);
  });

  it("should convert paise to rupees", () => {
    expect(toRupees(9900)).toBe(99);
    expect(toRupees(19950)).toBe(199.5);
    expect(toRupees(0)).toBe(0);
    expect(toRupees(100)).toBe(1);
  });

  it("should handle rounding correctly", () => {
    // toPaise rounds to nearest integer
    expect(toPaise(99.999)).toBe(10000);
    expect(toPaise(99.001)).toBe(9900);
  });
});
