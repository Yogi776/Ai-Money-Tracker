/**
 * Subscription Agent Constants
 * Detection thresholds, patterns, templates, and configuration
 */

import type {
  SubscriptionType,
  Cadence,
  QuestionTemplate,
} from './subscription-agent.schema.js';

// Re-export types for use in other files
export type { SubscriptionType, Cadence };

// =============================================================================
// DETECTION THRESHOLDS
// =============================================================================

/**
 * Cadence detection ranges (in days)
 */
export const CADENCE_RANGES = {
  weekly: { minDays: 6, maxDays: 8, typicalDays: 7 },
  monthly: { minDays: 25, maxDays: 35, typicalDays: 30 },
  quarterly: { minDays: 80, maxDays: 100, typicalDays: 90 },
  yearly: { minDays: 350, maxDays: 380, typicalDays: 365 },
} as const;

/**
 * Amount variance thresholds
 */
export const AMOUNT_VARIANCE = {
  /** Stable subscriptions: ±15% variance allowed */
  stable: 0.15,
  /** Variable bills (utilities): ±40% variance allowed */
  variable: 0.40,
  /** EMIs: ±5% variance (very stable) */
  emi: 0.05,
} as const;

/**
 * Minimum occurrences required for detection
 */
export const MIN_OCCURRENCES = {
  weekly: 3,
  monthly: 3,
  quarterly: 2,
  yearly: 2,
} as const;

/**
 * Maximum days to look back for analysis
 */
export const ANALYSIS_PERIODS = {
  default: 180,      // 6 months
  extended: 365,     // 12 months for yearly detection
  minimum: 90,       // 3 months minimum
} as const;

// =============================================================================
// CONFIDENCE SCORING WEIGHTS
// =============================================================================

/**
 * Confidence scoring weights (must sum to 1.0)
 */
export const CONFIDENCE_WEIGHTS = {
  /** Cadence/frequency match quality */
  cadenceMatch: 0.25,
  /** Merchant name match quality */
  merchantMatchQuality: 0.25,
  /** Amount consistency */
  amountConsistency: 0.25,
  /** Category fit for subscription type */
  categoryFit: 0.15,
  /** Description keyword matches */
  descriptionKeywords: 0.10,
} as const;

/**
 * Minimum confidence thresholds
 */
export const CONFIDENCE_THRESHOLDS = {
  /** Minimum to consider as detected */
  minimum: 0.50,
  /** High confidence threshold */
  high: 0.80,
  /** Very high confidence */
  veryHigh: 0.90,
} as const;

// =============================================================================
// MERCHANT NORMALIZATION
// =============================================================================

/**
 * Suffixes to remove during merchant normalization
 */
export const MERCHANT_SUFFIXES = [
  '*TRIAL',
  '*IN',
  '*PAY',
  '*BILL',
  '*SUBSCRIPTION',
  '*RENEW',
  '*AUTO',
  '*RECURRING',
  'AUTOPAY',
  'AUTO PAY',
  'RECURRING',
  'SUBSCRIPTION',
  'MONTHLY',
  'YEARLY',
  'ANNUAL',
];

/**
 * UPI prefixes to remove
 */
export const UPI_PREFIXES = [
  'UPI-',
  'UPI/',
  'UPI:',
  'IMPS-',
  'NEFT-',
  'RTGS-',
];

/**
 * App store merchants (require special handling)
 */
export const APP_STORE_MERCHANTS = [
  'APPLE.COM/BILL',
  'APPLE.COM',
  'ITUNES.COM/BILL',
  'ITUNES.COM',
  'GOOGLE *SERVICES',
  'GOOGLE PLAY',
  'GOOGLE *PLAY',
  'GOOGLE*PLAY',
  'GOOGLEPLAY',
  'MICROSOFT*',
  'AMAZON PRIME*',
  'AMAZON*PRIME',
];

/**
 * EMI/Loan keywords
 */
export const EMI_KEYWORDS = [
  'EMI',
  'LOAN',
  'FINANCE',
  'EQUATED',
  'INSTALLMENT',
  'INSTALMENT',
  'PRINCIPAL',
  'TENURE',
  'BAJAJ FINSERV',
  'HDFC CREDILA',
  'ICICI BANK EMI',
  'AXIS EMI',
  'SBI CARD EMI',
];

/**
 * Subscription keywords in descriptions
 */
export const SUBSCRIPTION_KEYWORDS = [
  'SUBSCRIPTION',
  'RENEWAL',
  'MEMBERSHIP',
  'PREMIUM',
  'AUTO-DEBIT',
  'AUTODEBIT',
  'RECURRING',
  'MONTHLY',
  'ANNUAL',
  'YEARLY',
  'PLAN',
];

// =============================================================================
// KNOWN SERVICES DATABASE
// =============================================================================

/**
 * Known subscription services with metadata
 */
export const KNOWN_SERVICES: Record<string, {
  type: SubscriptionType;
  category: string;
  typicalCadence: Cadence;
  aliases: string[];
}> = {
  // Streaming - Entertainment
  'netflix': {
    type: 'subscription',
    category: 'Entertainment',
    typicalCadence: 'monthly',
    aliases: ['NETFLIX.COM', 'NETFLIX', 'NETFLIX*'],
  },
  'amazon prime': {
    type: 'membership',
    category: 'Shopping',
    typicalCadence: 'yearly',
    aliases: ['AMAZON PRIME', 'AMAZON*PRIME', 'PRIME MEMBERSHIP', 'AMAZON.IN*PRIME'],
  },
  'hotstar': {
    type: 'subscription',
    category: 'Entertainment',
    typicalCadence: 'yearly',
    aliases: ['HOTSTAR', 'DISNEY+HOTSTAR', 'DISNEY HOTSTAR', 'DISNEY+ HOTSTAR'],
  },
  'spotify': {
    type: 'subscription',
    category: 'Music',
    typicalCadence: 'monthly',
    aliases: ['SPOTIFY', 'SPOTIFY*', 'SPOTIFY PREMIUM'],
  },
  'youtube premium': {
    type: 'subscription',
    category: 'Entertainment',
    typicalCadence: 'monthly',
    aliases: ['YOUTUBE PREMIUM', 'YOUTUBE*PREMIUM', 'YT PREMIUM', 'GOOGLE*YOUTUBE'],
  },
  'zee5': {
    type: 'subscription',
    category: 'Entertainment',
    typicalCadence: 'yearly',
    aliases: ['ZEE5', 'ZEE 5'],
  },
  'sony liv': {
    type: 'subscription',
    category: 'Entertainment',
    typicalCadence: 'yearly',
    aliases: ['SONY LIV', 'SONYLIV'],
  },
  'jio cinema': {
    type: 'subscription',
    category: 'Entertainment',
    typicalCadence: 'yearly',
    aliases: ['JIO CINEMA', 'JIOCINEMA'],
  },

  // Telecom
  'jio': {
    type: 'bill',
    category: 'Telecom',
    typicalCadence: 'monthly',
    aliases: ['JIO', 'RELIANCE JIO', 'JIO PREPAID', 'JIO POSTPAID', 'JIO FIBER'],
  },
  'airtel': {
    type: 'bill',
    category: 'Telecom',
    typicalCadence: 'monthly',
    aliases: ['AIRTEL', 'BHARTI AIRTEL', 'AIRTEL PREPAID', 'AIRTEL POSTPAID', 'AIRTEL XSTREAM'],
  },
  'vi': {
    type: 'bill',
    category: 'Telecom',
    typicalCadence: 'monthly',
    aliases: ['VI', 'VODAFONE IDEA', 'VODAFONE', 'IDEA'],
  },
  'bsnl': {
    type: 'bill',
    category: 'Telecom',
    typicalCadence: 'monthly',
    aliases: ['BSNL', 'BSNL MOBILE', 'BSNL LANDLINE'],
  },

  // Utilities
  'electricity': {
    type: 'utility',
    category: 'Utilities',
    typicalCadence: 'monthly',
    aliases: ['ELECTRICITY', 'ELECTRIC BILL', 'POWER BILL', 'DISCOM', 'BESCOM', 'MSEDCL', 'TATA POWER', 'ADANI ELECTRICITY'],
  },
  'water': {
    type: 'utility',
    category: 'Utilities',
    typicalCadence: 'monthly',
    aliases: ['WATER', 'WATER BILL', 'WATER SUPPLY'],
  },
  'gas': {
    type: 'utility',
    category: 'Utilities',
    typicalCadence: 'monthly',
    aliases: ['GAS', 'PNG', 'PIPED GAS', 'MAHANAGAR GAS', 'IGL', 'ADANI GAS', 'INDRAPRASTHA GAS'],
  },

  // Software & Cloud
  'microsoft 365': {
    type: 'subscription',
    category: 'Software',
    typicalCadence: 'yearly',
    aliases: ['MICROSOFT 365', 'MICROSOFT*365', 'OFFICE 365', 'MS OFFICE'],
  },
  'google one': {
    type: 'subscription',
    category: 'Cloud Storage',
    typicalCadence: 'yearly',
    aliases: ['GOOGLE ONE', 'GOOGLE*ONE', 'GOOGLE STORAGE'],
  },
  'icloud': {
    type: 'subscription',
    category: 'Cloud Storage',
    typicalCadence: 'monthly',
    aliases: ['ICLOUD', 'APPLE ICLOUD', 'ICLOUD STORAGE'],
  },
  'dropbox': {
    type: 'subscription',
    category: 'Cloud Storage',
    typicalCadence: 'yearly',
    aliases: ['DROPBOX', 'DROPBOX*'],
  },

  // Fitness
  'cult.fit': {
    type: 'membership',
    category: 'Fitness',
    typicalCadence: 'monthly',
    aliases: ['CULT.FIT', 'CULTFIT', 'CULT FIT'],
  },

  // News & Learning
  'the hindu': {
    type: 'subscription',
    category: 'News',
    typicalCadence: 'yearly',
    aliases: ['THE HINDU', 'HINDU'],
  },
  'times of india': {
    type: 'subscription',
    category: 'News',
    typicalCadence: 'yearly',
    aliases: ['TIMES OF INDIA', 'TOI', 'TOI PLUS'],
  },
  'linkedin premium': {
    type: 'subscription',
    category: 'Professional',
    typicalCadence: 'monthly',
    aliases: ['LINKEDIN PREMIUM', 'LINKEDIN*PREMIUM', 'LINKEDIN'],
  },

  // Insurance (typically yearly)
  'insurance': {
    type: 'insurance',
    category: 'Insurance',
    typicalCadence: 'yearly',
    aliases: ['INSURANCE', 'LIC', 'HEALTH INSURANCE', 'TERM INSURANCE', 'MOTOR INSURANCE', 'CAR INSURANCE', 'BIKE INSURANCE'],
  },
};

/**
 * Categories that typically have recurring payments
 */
export const SUBSCRIPTION_CATEGORIES = [
  'Entertainment',
  'Streaming',
  'Software',
  'Gaming',
  'News',
  'Music',
  'Fitness',
  'Cloud Storage',
  'Telecom',
  'Utilities',
  'Insurance',
  'Professional',
  'Education',
];

/**
 * Categories with variable amounts (bills/utilities)
 */
export const VARIABLE_AMOUNT_CATEGORIES = [
  'Utilities',
  'Telecom',
  'Electricity',
  'Water',
  'Gas',
];

// =============================================================================
// ENGAGEMENT QUESTION TEMPLATES (15 as specified)
// =============================================================================

/**
 * Question templates for user engagement
 */
export const QUESTION_TEMPLATES: QuestionTemplate[] = [
  {
    id: 'usage_check',
    template: 'When did you last use {name}? Quick check helps!',
    goal: 'usage_assessment',
    applicableWhen: (p) => p.usageRisk !== 'low',
  },
  {
    id: 'value_assess',
    template: 'Is {name} worth ₹{amount}/month to you?',
    goal: 'value_assessment',
    applicableWhen: (p) => p.recommendedAction === 'review',
  },
  {
    id: 'duplicate_alert',
    template: 'You have {count} streaming services. Need all of them?',
    goal: 'duplicate_detection',
    applicableWhen: () => true, // Applied when duplicates detected
  },
  {
    id: 'price_increase',
    template: '{name} went up by ₹{increase}. Still worth it?',
    goal: 'price_awareness',
    applicableWhen: (p) => p.renewalRisk === 'high',
  },
  {
    id: 'cancel_prompt',
    template: "Haven't used {name} in a while. Cancel or keep?",
    goal: 'cancellation_decision',
    applicableWhen: (p) => p.recommendedAction === 'cancel',
  },
  {
    id: 'downgrade_offer',
    template: '{name} has a cheaper plan. Want to explore?',
    goal: 'downgrade_option',
    applicableWhen: (p) => p.recommendedAction === 'downgrade',
  },
  {
    id: 'renewal_reminder',
    template: '{name} renews in {days} days (₹{amount}). Review now?',
    goal: 'renewal_awareness',
    applicableWhen: () => true, // Based on timing
  },
  {
    id: 'budget_impact',
    template: 'Subscriptions are {percent}% of your spending. Too much?',
    goal: 'budget_awareness',
    applicableWhen: () => true, // Applied to summary
  },
  {
    id: 'family_share',
    template: 'Paying for {name} alone? Family plan could save you money.',
    goal: 'sharing_option',
    applicableWhen: (p) => p.type === 'subscription' && p.monthlyEquivalent > 200,
  },
  {
    id: 'annual_switch',
    template: 'Switch {name} to annual? Could save you money.',
    goal: 'annual_savings',
    applicableWhen: (p) => p.cadence === 'monthly' && p.type === 'subscription',
  },
  {
    id: 'trial_ending',
    template: '{name} trial ends soon. Want to keep it?',
    goal: 'trial_conversion',
    applicableWhen: (p) => p.evidence.occurrenceCount <= 2,
  },
  {
    id: 'unused_service',
    template: "No recent activity on {name}. Still need it?",
    goal: 'unused_detection',
    applicableWhen: (p) => p.usageRisk === 'high',
  },
  {
    id: 'similar_service',
    template: 'You have {name1} and {name2}. They overlap - need both?',
    goal: 'overlap_detection',
    applicableWhen: () => true, // Applied when overlap detected
  },
  {
    id: 'quick_review',
    template: '20-second check: Mark {name} as essential or review later?',
    goal: 'quick_action',
    applicableWhen: (p) => p.recommendedAction === 'review',
  },
  {
    id: 'savings_goal',
    template: 'Cutting {name} saves ₹{annual}/year. Worth considering?',
    goal: 'savings_motivation',
    applicableWhen: (p) => p.recommendedAction === 'cancel' || p.recommendedAction === 'downgrade',
  },
];

// =============================================================================
// NOTIFICATION CONFIGURATION
// =============================================================================

/**
 * Notification type configurations
 */
export const NOTIFICATION_CONFIG = {
  renewal_reminder: {
    daysBefore: 3,
    priority: 'high' as const,
    template: '{name} renews on {date} for ₹{amount}. Review your subscription.',
  },
  price_increase: {
    thresholdPercent: 10,
    priority: 'high' as const,
    template: '{name} increased from ₹{oldAmount} to ₹{newAmount} ({percent}% increase).',
  },
  duplicate_alert: {
    minDuplicates: 2,
    priority: 'medium' as const,
    template: 'You have {count} similar services in {category}. Consider consolidating.',
  },
  unused_alert: {
    minDaysUnused: 30,
    priority: 'medium' as const,
    template: "You haven't used {name} in {days} days. Still need it?",
  },
  budget_impact: {
    thresholdPercent: 30,
    priority: 'low' as const,
    template: 'Recurring payments are {percent}% of your monthly spending.',
  },
  weekly_digest: {
    dayOfWeek: 0, // Sunday
    priority: 'low' as const,
    template: 'Your weekly subscription summary: {count} active, ₹{total}/month.',
  },
} as const;

// =============================================================================
// RISK ASSESSMENT
// =============================================================================

/**
 * Renewal risk factors
 */
export const RENEWAL_RISK_FACTORS = {
  /** Price increased more than this % = high risk */
  priceIncreaseThreshold: 0.15,
  /** Failed/missed payments in last N months */
  failedPaymentWindow: 3,
  /** Irregular payment pattern */
  irregularPaymentThreshold: 0.3,
} as const;

/**
 * Usage risk indicators
 */
export const USAGE_RISK_INDICATORS = {
  /** Days since last transaction for "unused" */
  unusedDaysThreshold: 60,
  /** Categories typically with low engagement */
  lowEngagementCategories: ['Cloud Storage', 'Software', 'Professional'],
  /** Categories typically essential */
  essentialCategories: ['Utilities', 'Telecom', 'Insurance', 'Rent'],
} as const;

// =============================================================================
// ACTION RULES
// =============================================================================

/**
 * Rules for recommending actions
 */
export const ACTION_RULES = {
  cancel: {
    minUsageRisk: 'high' as const,
    minConfidence: 0.7,
    excludeTypes: ['utility', 'insurance', 'rent', 'emi'] as SubscriptionType[],
  },
  downgrade: {
    minMonthlyAmount: 500,
    applicableTypes: ['subscription', 'membership'] as SubscriptionType[],
  },
  pause: {
    minUsageRisk: 'medium' as const,
    applicableTypes: ['subscription', 'membership'] as SubscriptionType[],
  },
  keep: {
    maxUsageRisk: 'low' as const,
    essentialTypes: ['utility', 'insurance', 'rent', 'emi'] as SubscriptionType[],
  },
} as const;

// =============================================================================
// SAFETY DISCLAIMERS
// =============================================================================

/**
 * Safety disclaimers
 */
export const DISCLAIMERS = {
  cancellation: "I can help you identify and plan, but you'll need to cancel subscriptions directly from the provider, app store, or bank.",
  noAutoCancel: 'I cannot cancel subscriptions automatically on your behalf.',
  detectionAccuracy: 'Detected subscriptions are based on transaction patterns. Some may be missed or incorrectly identified.',
  financialAdvice: 'This is not financial advice. Please make decisions based on your own financial situation.',
} as const;

/**
 * Default disclaimer for all responses
 */
export const DEFAULT_DISCLAIMER = DISCLAIMERS.cancellation;

// =============================================================================
// FORMATTING
// =============================================================================

/**
 * Currency formatting for India
 */
export const CURRENCY_FORMAT = {
  symbol: '₹',
  locale: 'en-IN',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
} as const;

/**
 * Format amount in INR
 */
export function formatAmount(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

/**
 * Cadence display names
 */
export const CADENCE_DISPLAY: Record<Cadence, string> = {
  weekly: 'Weekly',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
  irregular: 'Irregular',
};

/**
 * Type display names
 */
export const TYPE_DISPLAY: Record<SubscriptionType, string> = {
  subscription: 'Subscription',
  bill: 'Bill',
  emi: 'EMI/Loan',
  membership: 'Membership',
  insurance: 'Insurance',
  rent: 'Rent',
  utility: 'Utility',
  other: 'Other',
};
