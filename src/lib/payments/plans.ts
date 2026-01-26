/**
 * Plan Definitions and Feature Matrix
 * 
 * Defines subscription plans with:
 * - Pricing (in paise for INR)
 * - Feature limits
 * - Display information
 */

import { PlanType, BillingInterval } from "@prisma/client";

// Feature limits type
export interface PlanFeatures {
  maxExpensesPerMonth: number;  // -1 = unlimited
  maxSchedules: number;         // -1 = unlimited
  aiMessagesPerMonth: number;   // -1 = unlimited
  exportCsv: boolean;
  exportPdf: boolean;
  advancedAnalytics: boolean;
  budgetAlerts: boolean;
  templates: string[];
  multiUser: boolean;
  prioritySupport: boolean;
}

// Plan definition type
export interface PlanDefinition {
  type: PlanType;
  name: string;
  displayName: string;
  description: string;
  tagline?: string;
  
  // Pricing in paise (Rs 1 = 100 paise)
  priceMonthly: number;
  priceQuarterly: number;
  priceYearly: number;
  
  // Features
  features: PlanFeatures;
  
  // Display
  popular?: boolean;
  sortOrder: number;
}

// Plan definitions
export const PLANS: Record<PlanType, PlanDefinition> = {
  FREE: {
    type: PlanType.FREE,
    name: "FREE",
    displayName: "Free",
    description: "Perfect for getting started with expense tracking",
    tagline: "Forever free",
    priceMonthly: 0,
    priceQuarterly: 0,
    priceYearly: 0,
    features: {
      maxExpensesPerMonth: 50,
      maxSchedules: 3,
      aiMessagesPerMonth: 5,
      exportCsv: false,
      exportPdf: false,
      advancedAnalytics: false,
      budgetAlerts: false,
      templates: ["basic"],
      multiUser: false,
      prioritySupport: false,
    },
    sortOrder: 0,
  },
  
  BASIC: {
    type: PlanType.BASIC,
    name: "BASIC",
    displayName: "Basic",
    description: "Everything you need for personal expense tracking",
    tagline: "Most affordable",
    priceMonthly: 9900,      // Rs 99
    priceQuarterly: 26700,   // Rs 267 (10% off)
    priceYearly: 95000,      // Rs 950 (20% off)
    features: {
      maxExpensesPerMonth: -1,  // Unlimited
      maxSchedules: 10,
      aiMessagesPerMonth: 50,
      exportCsv: true,
      exportPdf: false,
      advancedAnalytics: false,
      budgetAlerts: true,
      templates: ["basic", "indian"],
      multiUser: false,
      prioritySupport: false,
    },
    popular: true,
    sortOrder: 1,
  },
  
  PRO: {
    type: PlanType.PRO,
    name: "PRO",
    displayName: "Pro",
    description: "Advanced features for power users",
    tagline: "Best value",
    priceMonthly: 19900,     // Rs 199
    priceQuarterly: 53700,   // Rs 537 (10% off)
    priceYearly: 191000,     // Rs 1910 (20% off)
    features: {
      maxExpensesPerMonth: -1,
      maxSchedules: -1,       // Unlimited
      aiMessagesPerMonth: 300,
      exportCsv: true,
      exportPdf: true,
      advancedAnalytics: true,
      budgetAlerts: true,
      templates: ["basic", "indian", "professional"],
      multiUser: false,
      prioritySupport: true,
    },
    sortOrder: 2,
  },
  
  FAMILY: {
    type: PlanType.FAMILY,
    name: "FAMILY",
    displayName: "Family",
    description: "Share expense tracking with your family",
    tagline: "Coming soon",
    priceMonthly: 29900,     // Rs 299
    priceQuarterly: 80700,   // Rs 807 (10% off)
    priceYearly: 287000,     // Rs 2870 (20% off)
    features: {
      maxExpensesPerMonth: -1,
      maxSchedules: -1,
      aiMessagesPerMonth: 500,
      exportCsv: true,
      exportPdf: true,
      advancedAnalytics: true,
      budgetAlerts: true,
      templates: ["basic", "indian", "professional", "family"],
      multiUser: true,
      prioritySupport: true,
    },
    sortOrder: 3,
  },
};

/**
 * Get plan by type
 */
export function getPlan(type: PlanType): PlanDefinition {
  return PLANS[type];
}

/**
 * Get all plans sorted by order
 */
export function getAllPlans(): PlanDefinition[] {
  return Object.values(PLANS).sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * Get price for a plan based on billing interval
 */
export function getPlanPrice(type: PlanType, interval: BillingInterval): number {
  const plan = PLANS[type];
  switch (interval) {
    case BillingInterval.MONTHLY:
      return plan.priceMonthly;
    case BillingInterval.QUARTERLY:
      return plan.priceQuarterly;
    case BillingInterval.YEARLY:
      return plan.priceYearly;
    default:
      return plan.priceMonthly;
  }
}

/**
 * Format price in INR
 */
export function formatPriceINR(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(rupees);
}

/**
 * Get discount percentage for interval
 */
export function getIntervalDiscount(interval: BillingInterval): number {
  switch (interval) {
    case BillingInterval.QUARTERLY:
      return 10;
    case BillingInterval.YEARLY:
      return 20;
    default:
      return 0;
  }
}

/**
 * Calculate savings for longer intervals
 */
export function calculateSavings(type: PlanType, interval: BillingInterval): number {
  const plan = PLANS[type];
  const monthlyTotal = plan.priceMonthly * (interval === BillingInterval.QUARTERLY ? 3 : 12);
  const actualPrice = getPlanPrice(type, interval);
  return monthlyTotal - actualPrice;
}

/**
 * Feature comparison for pricing page
 */
export const FEATURE_COMPARISON = [
  {
    name: "Expense Entries",
    description: "Number of expenses you can add per month",
    values: {
      FREE: "50/month",
      BASIC: "Unlimited",
      PRO: "Unlimited",
      FAMILY: "Unlimited",
    },
  },
  {
    name: "Recurring Schedules",
    description: "Automated recurring expense tracking",
    values: {
      FREE: "3",
      BASIC: "10",
      PRO: "Unlimited",
      FAMILY: "Unlimited",
    },
  },
  {
    name: "AI Assistant",
    description: "Smart queries and insights",
    values: {
      FREE: "5/month",
      BASIC: "50/month",
      PRO: "300/month",
      FAMILY: "500/month",
    },
  },
  {
    name: "CSV Export",
    description: "Export your data to spreadsheet",
    values: {
      FREE: false,
      BASIC: true,
      PRO: true,
      FAMILY: true,
    },
  },
  {
    name: "PDF Reports",
    description: "Generate PDF expense reports",
    values: {
      FREE: false,
      BASIC: false,
      PRO: true,
      FAMILY: true,
    },
  },
  {
    name: "Advanced Analytics",
    description: "Trends, forecasts, and insights",
    values: {
      FREE: false,
      BASIC: false,
      PRO: true,
      FAMILY: true,
    },
  },
  {
    name: "Budget Alerts",
    description: "Get notified when nearing limits",
    values: {
      FREE: false,
      BASIC: true,
      PRO: true,
      FAMILY: true,
    },
  },
  {
    name: "Family Sharing",
    description: "Share with up to 5 family members",
    values: {
      FREE: false,
      BASIC: false,
      PRO: false,
      FAMILY: true,
    },
  },
  {
    name: "Priority Support",
    description: "Get help faster",
    values: {
      FREE: false,
      BASIC: false,
      PRO: true,
      FAMILY: true,
    },
  },
];

/**
 * Check if a feature is available for a plan
 */
export function hasFeature(type: PlanType, feature: keyof PlanFeatures): boolean {
  const plan = PLANS[type];
  const value = plan.features[feature];
  
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (Array.isArray(value)) return value.length > 0;
  
  return false;
}

/**
 * Check if user has reached feature limit
 */
export function isWithinLimit(
  planType: PlanType,
  feature: "maxExpensesPerMonth" | "maxSchedules" | "aiMessagesPerMonth",
  currentUsage: number
): boolean {
  const limit = PLANS[planType].features[feature];
  if (limit === -1) return true; // Unlimited
  return currentUsage < limit;
}

/**
 * Get remaining limit
 */
export function getRemainingLimit(
  planType: PlanType,
  feature: "maxExpensesPerMonth" | "maxSchedules" | "aiMessagesPerMonth",
  currentUsage: number
): number | "unlimited" {
  const limit = PLANS[planType].features[feature];
  if (limit === -1) return "unlimited";
  return Math.max(0, limit - currentUsage);
}
