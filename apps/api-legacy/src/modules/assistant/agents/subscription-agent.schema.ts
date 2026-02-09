/**
 * Subscription Agent Schema
 * TypeScript interfaces for subscription detection inputs and outputs
 */

// =============================================================================
// INPUT TYPES
// =============================================================================

/**
 * Transaction input for subscription detection
 * Matches the Prisma Transaction model structure
 */
export interface TransactionInput {
  id: string;
  userId: string;
  date: Date;
  merchant: string | null;
  description: string | null;
  category: string | null;
  categoryId?: string;
  amount: number;
  currency: string;
  paymentMethod: string | null;
  platform?: string | null;
  accountId?: string;
  tags?: string[];
}

/**
 * User preferences for notifications and tone
 */
export interface UserPreferences {
  tone: 'friendly' | 'professional';
  notifyChannel: 'push' | 'email' | 'inapp';
  notificationFrequency: 'daily' | 'weekly' | 'monthly';
}

/**
 * Manually added subscription (existing)
 */
export interface ExistingSubscription {
  id: string;
  name: string;
  amount: number;
  cadence: Cadence;
  isActive: boolean;
  nextRenewalDate?: Date;
}

/**
 * Detection options
 */
export interface DetectionOptions {
  months?: number;                    // Number of months to analyze (default: 6)
  includeNotifications?: boolean;     // Include upcoming notifications
  existingSubscriptions?: ExistingSubscription[];  // Manual subscriptions to merge
  userPreferences?: UserPreferences;  // For tone and notification settings
}

// =============================================================================
// CORE TYPES
// =============================================================================

/**
 * Subscription/recurring payment types
 */
export type SubscriptionType = 
  | 'subscription'   // Netflix, Spotify, etc.
  | 'bill'           // Telecom, utilities (variable)
  | 'emi'            // Loan installments (fixed)
  | 'membership'     // Amazon Prime, gym, etc.
  | 'insurance'      // Health, life, vehicle insurance
  | 'rent'           // Housing rent
  | 'utility'        // Electricity, water, gas
  | 'other';         // Unclassified recurring

/**
 * Payment cadence/frequency
 */
export type Cadence = 
  | 'weekly' 
  | 'monthly' 
  | 'quarterly' 
  | 'yearly' 
  | 'irregular';

/**
 * Risk levels
 */
export type RiskLevel = 'high' | 'medium' | 'low';

/**
 * Recommended actions for subscriptions
 */
export type RecommendedAction = 
  | 'keep'       // Worth keeping
  | 'cancel'     // Likely unused, cancel
  | 'downgrade'  // Has cheaper plan
  | 'pause'      // Pause temporarily
  | 'review';    // Needs user review

// =============================================================================
// OUTPUT TYPES
// =============================================================================

/**
 * Amount range statistics
 */
export interface AmountRange {
  min: number;
  avg: number;
  max: number;
}

/**
 * Evidence supporting detection
 */
export interface Evidence {
  transactionIds: string[];
  dates: Date[];
  amounts: number[];
  lastOccurrence: Date;
  occurrenceCount: number;
}

/**
 * Expected date range for next payment
 */
export interface DateRange {
  expected: Date;
  earliest: Date;
  latest: Date;
  confidenceDays: number;  // ± days uncertainty
}

/**
 * Detected recurring payment
 */
export interface DetectedRecurringPayment {
  /** Canonical/normalized merchant name */
  name: string;
  
  /** Original merchant names found (variations) */
  merchantVariants: string[];
  
  /** Type of recurring payment */
  type: SubscriptionType;
  
  /** Payment frequency */
  cadence: Cadence;
  
  /** Detection confidence (0-1) */
  confidence: number;
  
  /** Evidence supporting detection */
  evidence: Evidence;
  
  /** Typical amount statistics */
  typicalAmountRange: AmountRange;
  
  /** Next expected payment date */
  nextExpectedDate: DateRange;
  
  /** Renewal risk (price increases, failed payments) */
  renewalRisk: RiskLevel;
  
  /** Usage risk (unused subscription risk) */
  usageRisk: RiskLevel;
  
  /** Recommended action */
  recommendedAction: RecommendedAction;
  
  /** User-facing message (1-2 sentences) */
  messageToUser: string;
  
  /** Engaging questions to ask (max 3) */
  questionsToAsk: string[];
  
  /** Category from transaction data */
  category: string | null;
  
  /** Monthly equivalent amount (normalized) */
  monthlyEquivalent: number;
  
  /** Whether this was manually added by user */
  isManuallyAdded: boolean;
}

/**
 * Anomaly types
 */
export type AnomalyType = 
  | 'price_increase'
  | 'duplicate_charge'
  | 'unexpected_frequency'
  | 'missed_payment'
  | 'new_subscription'
  | 'subscription_ended';

/**
 * Detected anomaly
 */
export interface Anomaly {
  type: AnomalyType;
  description: string;
  subscriptionName: string;
  severity: RiskLevel;
  details: {
    oldAmount?: number;
    newAmount?: number;
    expectedDate?: Date;
    actualDate?: Date;
    duplicateWith?: string;
    [key: string]: unknown;
  };
  detectedAt: Date;
}

/**
 * User summary with totals and insights
 */
export interface UserSummary {
  /** Total monthly recurring estimate (INR) */
  totalMonthlyRecurringEstimate: number;
  
  /** Top 5 recurring payments by amount */
  top5Recurring: Array<{
    name: string;
    amount: number;
    cadence: Cadence;
    type: SubscriptionType;
  }>;
  
  /** Potential savings from cancel/downgrade candidates */
  potentialSavingsEstimate: number;
  
  /** Number of subscriptions by recommendation */
  recommendationBreakdown: {
    keep: number;
    cancel: number;
    downgrade: number;
    pause: number;
    review: number;
  };
  
  /** Detected anomalies */
  anomalies: Anomaly[];
  
  /** Total number of detected recurring payments */
  totalDetected: number;
  
  /** Average confidence score */
  averageConfidence: number;
  
  /** Category breakdown */
  categoryBreakdown: Array<{
    category: string;
    count: number;
    totalMonthly: number;
  }>;
}

// =============================================================================
// NOTIFICATION TYPES
// =============================================================================

/**
 * Notification types
 */
export type NotificationType = 
  | 'renewal_reminder'
  | 'price_increase'
  | 'duplicate_alert'
  | 'unused_alert'
  | 'budget_impact'
  | 'weekly_digest'
  | 'new_detection';

/**
 * Notification priority
 */
export type NotificationPriority = 'high' | 'medium' | 'low';

/**
 * Subscription notification
 */
export interface SubscriptionNotification {
  id: string;
  type: NotificationType;
  priority: NotificationPriority;
  title: string;
  message: string;
  subscriptionName: string;
  actionUrl?: string;
  actionText?: string;
  scheduledFor: Date;
  data: Record<string, unknown>;
}

// =============================================================================
// RESULT TYPES
// =============================================================================

/**
 * Full subscription analysis result
 */
export interface SubscriptionAnalysisResult {
  /** All detected recurring payments */
  detectedRecurringPayments: DetectedRecurringPayment[];
  
  /** User summary with totals and insights */
  userSummary: UserSummary;
  
  /** Pending notifications */
  notifications: SubscriptionNotification[];
  
  /** Analysis metadata */
  metadata: {
    analyzedFrom: Date;
    analyzedTo: Date;
    transactionCount: number;
    processingTimeMs: number;
  };
  
  /** Safety disclaimer */
  disclaimer: string;
}

// =============================================================================
// INTERNAL TYPES (for processing)
// =============================================================================

/**
 * Merchant group for analysis
 */
export interface MerchantGroup {
  normalizedName: string;
  originalNames: string[];
  transactions: TransactionInput[];
  totalAmount: number;
  averageAmount: number;
  firstSeen: Date;
  lastSeen: Date;
}

/**
 * Cadence analysis result
 */
export interface CadenceAnalysis {
  cadence: Cadence;
  confidence: number;
  averageIntervalDays: number;
  intervalStdDev: number;
  nextExpectedDate: Date;
  isConsistent: boolean;
}

/**
 * Confidence score breakdown
 */
export interface ConfidenceBreakdown {
  cadenceScore: number;
  merchantScore: number;
  amountScore: number;
  categoryScore: number;
  keywordScore: number;
  total: number;
}

/**
 * Question template
 */
export interface QuestionTemplate {
  id: string;
  template: string;
  goal: string;
  applicableWhen: (payment: DetectedRecurringPayment) => boolean;
}

// =============================================================================
// TOOL PARAMETER TYPES (for OpenAI integration)
// =============================================================================

/**
 * Parameters for detect_subscriptions tool
 */
export interface DetectSubscriptionsParams {
  months?: number;
  includeNotifications?: boolean;
}

/**
 * Parameters for get_subscription_summary tool
 */
export interface GetSubscriptionSummaryParams {
  // No additional params needed
}

/**
 * Parameters for get_subscription_notifications tool
 */
export interface GetSubscriptionNotificationsParams {
  type?: 'renewal' | 'price_increase' | 'duplicate' | 'unused' | 'all';
}
