/**
 * Subscription Detector Agent
 * Detects recurring payments, subscriptions, EMIs, and bills from transaction history
 */

import { prisma } from '../../../config/database.js';
import { BaseAgent } from './base-agent.js';
import type {
  TransactionInput,
  DetectedRecurringPayment,
  SubscriptionAnalysisResult,
  UserSummary,
  SubscriptionNotification,
  Evidence,
  AmountRange,
  DateRange,
  MerchantGroup,
  CadenceAnalysis,
  ConfidenceBreakdown,
  Anomaly,
  Cadence,
  SubscriptionType,
  RiskLevel,
  RecommendedAction,
  DetectionOptions,
  DetectSubscriptionsParams,
  GetSubscriptionNotificationsParams,
  NotificationType,
} from './subscription-agent.schema.js';
import {
  CADENCE_RANGES,
  AMOUNT_VARIANCE,
  MIN_OCCURRENCES,
  CONFIDENCE_WEIGHTS,
  CONFIDENCE_THRESHOLDS,
  MERCHANT_SUFFIXES,
  UPI_PREFIXES,
  APP_STORE_MERCHANTS,
  EMI_KEYWORDS,
  SUBSCRIPTION_KEYWORDS,
  KNOWN_SERVICES,
  VARIABLE_AMOUNT_CATEGORIES,
  QUESTION_TEMPLATES,
  NOTIFICATION_CONFIG,
  RENEWAL_RISK_FACTORS,
  USAGE_RISK_INDICATORS,
  ACTION_RULES,
  DEFAULT_DISCLAIMER,
  formatAmount,
} from './subscription-agent.constants.js';

// =============================================================================
// MODULE 1: MERCHANT NORMALIZER
// =============================================================================

class MerchantNormalizer {
  /**
   * Normalize merchant name by removing suffixes, prefixes, and standardizing
   */
  normalize(merchant: string | null): string {
    if (!merchant) return 'Unknown Merchant';

    let normalized = merchant.toUpperCase().trim();

    // Remove UPI prefixes
    for (const prefix of UPI_PREFIXES) {
      if (normalized.startsWith(prefix)) {
        normalized = normalized.slice(prefix.length);
      }
    }

    // Remove suffixes
    for (const suffix of MERCHANT_SUFFIXES) {
      if (normalized.includes(suffix)) {
        normalized = normalized.replace(new RegExp(`\\s*${suffix.replace('*', '\\*')}\\s*`, 'gi'), ' ');
      }
    }

    // Remove extra whitespace
    normalized = normalized.replace(/\s+/g, ' ').trim();

    // Remove trailing asterisks and numbers (often transaction IDs)
    normalized = normalized.replace(/\*+\d*$/, '').trim();
    normalized = normalized.replace(/\s+\d{6,}$/, '').trim();

    // Check against known services
    const knownService = this.matchKnownService(normalized);
    if (knownService) {
      return knownService;
    }

    return normalized || 'Unknown Merchant';
  }

  /**
   * Match against known services database
   */
  matchKnownService(merchant: string): string | null {
    const upperMerchant = merchant.toUpperCase();

    for (const [serviceName, config] of Object.entries(KNOWN_SERVICES)) {
      for (const alias of config.aliases) {
        if (upperMerchant.includes(alias) || alias.includes(upperMerchant)) {
          return serviceName.charAt(0).toUpperCase() + serviceName.slice(1);
        }
      }
    }

    return null;
  }

  /**
   * Extract app name from app store descriptions
   */
  extractAppName(description: string | null): string | null {
    if (!description) return null;

    // Common patterns in app store descriptions
    const patterns = [
      /(?:APPLE\.COM\/BILL|GOOGLE\s*\*?\s*PLAY)\s*[:-]?\s*(.+)/i,
      /(.+?)\s*(?:SUBSCRIPTION|PREMIUM|PRO|PLUS)/i,
    ];

    for (const pattern of patterns) {
      const match = description.match(pattern);
      if (match && match[1]) {
        return match[1].trim();
      }
    }

    return null;
  }

  /**
   * Check if merchant is an app store
   */
  isAppStore(merchant: string): boolean {
    const upper = merchant.toUpperCase();
    return APP_STORE_MERCHANTS.some(store => upper.includes(store));
  }

  /**
   * Calculate Levenshtein distance between two strings
   */
  levenshteinDistance(a: string, b: string): number {
    const matrix: number[][] = [];

    for (let i = 0; i <= b.length; i++) {
      matrix[i] = [i];
    }

    for (let j = 0; j <= a.length; j++) {
      matrix[0][j] = j;
    }

    for (let i = 1; i <= b.length; i++) {
      for (let j = 1; j <= a.length; j++) {
        if (b.charAt(i - 1) === a.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }

    return matrix[b.length][a.length];
  }

  /**
   * Check if two merchant names are similar
   */
  isSimilar(a: string, b: string, threshold = 0.3): boolean {
    const normalizedA = this.normalize(a);
    const normalizedB = this.normalize(b);

    if (normalizedA === normalizedB) return true;

    const maxLength = Math.max(normalizedA.length, normalizedB.length);
    if (maxLength === 0) return true;

    const distance = this.levenshteinDistance(normalizedA, normalizedB);
    return distance / maxLength <= threshold;
  }

  /**
   * Cluster similar merchant names
   */
  cluster(merchants: string[]): Map<string, string[]> {
    const clusters = new Map<string, string[]>();
    const assigned = new Set<string>();

    for (const merchant of merchants) {
      if (assigned.has(merchant)) continue;

      const normalized = this.normalize(merchant);
      const similar: string[] = [merchant];
      assigned.add(merchant);

      for (const other of merchants) {
        if (assigned.has(other)) continue;
        if (this.isSimilar(merchant, other)) {
          similar.push(other);
          assigned.add(other);
        }
      }

      clusters.set(normalized, similar);
    }

    return clusters;
  }
}

// =============================================================================
// MODULE 2: CADENCE ANALYZER
// =============================================================================

class CadenceAnalyzer {
  /**
   * Analyze payment dates to detect cadence
   */
  analyzePaymentDates(transactions: TransactionInput[]): CadenceAnalysis {
    if (transactions.length < 2) {
      return {
        cadence: 'irregular',
        confidence: 0,
        averageIntervalDays: 0,
        intervalStdDev: 0,
        nextExpectedDate: new Date(),
        isConsistent: false,
      };
    }

    // Sort by date ascending
    const sorted = [...transactions].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );

    // Calculate intervals between consecutive payments
    const intervals: number[] = [];
    for (let i = 1; i < sorted.length; i++) {
      const diff = new Date(sorted[i].date).getTime() - new Date(sorted[i - 1].date).getTime();
      intervals.push(diff / (1000 * 60 * 60 * 24)); // Convert to days
    }

    const stats = this.calculateIntervalStats(intervals);
    const cadence = this.detectCadence(stats.mean);
    const isConsistent = this.isIntervalConsistent(stats, cadence);

    // Calculate next expected date
    const lastDate = new Date(sorted[sorted.length - 1].date);
    const nextExpected = new Date(lastDate);
    nextExpected.setDate(nextExpected.getDate() + Math.round(stats.mean));

    // Calculate confidence based on consistency
    let confidence = 0;
    if (isConsistent && cadence !== 'irregular') {
      const cadenceRange = CADENCE_RANGES[cadence as keyof typeof CADENCE_RANGES];
      const expectedInterval = cadenceRange?.typicalDays || stats.mean;
      const deviation = Math.abs(stats.mean - expectedInterval) / expectedInterval;
      confidence = Math.max(0, 1 - deviation);
    }

    return {
      cadence,
      confidence,
      averageIntervalDays: stats.mean,
      intervalStdDev: stats.stddev,
      nextExpectedDate: nextExpected,
      isConsistent,
    };
  }

  /**
   * Calculate interval statistics
   */
  calculateIntervalStats(intervals: number[]): { mean: number; stddev: number } {
    if (intervals.length === 0) return { mean: 0, stddev: 0 };

    const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    const variance = intervals.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / intervals.length;
    const stddev = Math.sqrt(variance);

    return { mean, stddev };
  }

  /**
   * Detect cadence from average interval
   */
  detectCadence(averageIntervalDays: number): Cadence {
    for (const [cadence, range] of Object.entries(CADENCE_RANGES)) {
      if (averageIntervalDays >= range.minDays && averageIntervalDays <= range.maxDays) {
        return cadence as Cadence;
      }
    }
    return 'irregular';
  }

  /**
   * Check if intervals are consistent for the detected cadence
   */
  isIntervalConsistent(stats: { mean: number; stddev: number }, cadence: Cadence): boolean {
    if (cadence === 'irregular') return false;

    const range = CADENCE_RANGES[cadence as keyof typeof CADENCE_RANGES];
    if (!range) return false;

    // Allow standard deviation to be within 20% of mean
    const maxStddev = stats.mean * 0.2;
    return stats.stddev <= maxStddev;
  }

  /**
   * Predict next expected date with confidence range
   */
  predictNextDate(dates: Date[], cadence: Cadence): DateRange {
    if (dates.length === 0) {
      const now = new Date();
      return {
        expected: now,
        earliest: now,
        latest: now,
        confidenceDays: 0,
      };
    }

    const sorted = [...dates].sort((a, b) => a.getTime() - b.getTime());
    const lastDate = sorted[sorted.length - 1];

    const cadenceRange = cadence !== 'irregular' ? CADENCE_RANGES[cadence as keyof typeof CADENCE_RANGES] : null;
    const typicalDays = cadenceRange?.typicalDays || 30;
    const range = cadenceRange;

    const expected = new Date(lastDate);
    expected.setDate(expected.getDate() + typicalDays);

    const earliest = new Date(lastDate);
    earliest.setDate(earliest.getDate() + (range?.minDays || typicalDays - 5));

    const latest = new Date(lastDate);
    latest.setDate(latest.getDate() + (range?.maxDays || typicalDays + 5));

    const confidenceDays = Math.ceil((latest.getTime() - earliest.getTime()) / (1000 * 60 * 60 * 24) / 2);

    return { expected, earliest, latest, confidenceDays };
  }
}

// =============================================================================
// MODULE 3: CONFIDENCE SCORER
// =============================================================================

class ConfidenceScorer {
  /**
   * Calculate total confidence score
   */
  calculateScore(breakdown: ConfidenceBreakdown): number {
    const total =
      breakdown.cadenceScore * CONFIDENCE_WEIGHTS.cadenceMatch +
      breakdown.merchantScore * CONFIDENCE_WEIGHTS.merchantMatchQuality +
      breakdown.amountScore * CONFIDENCE_WEIGHTS.amountConsistency +
      breakdown.categoryScore * CONFIDENCE_WEIGHTS.categoryFit +
      breakdown.keywordScore * CONFIDENCE_WEIGHTS.descriptionKeywords;

    return Math.min(1, Math.max(0, total));
  }

  /**
   * Score cadence match quality
   */
  scoreCadenceMatch(cadenceAnalysis: CadenceAnalysis): number {
    if (cadenceAnalysis.cadence === 'irregular') return 0;
    return cadenceAnalysis.confidence;
  }

  /**
   * Score merchant name match quality
   */
  scoreMerchantMatch(normalizedMerchant: string, originalMerchants: string[]): number {
    // Check if it's a known service (high score)
    const lowerNormalized = normalizedMerchant.toLowerCase();
    if (KNOWN_SERVICES[lowerNormalized]) return 1;

    // Check consistency of original merchant names
    const uniqueNames = new Set(originalMerchants.map(m => m.toUpperCase()));
    if (uniqueNames.size === 1) return 0.9;
    if (uniqueNames.size === 2) return 0.7;
    return Math.max(0.3, 1 - uniqueNames.size * 0.1);
  }

  /**
   * Score amount consistency
   */
  scoreAmountConsistency(amounts: number[], category: string | null): number {
    if (amounts.length < 2) return 0.5;

    const avg = amounts.reduce((a, b) => a + b, 0) / amounts.length;
    const maxDeviation = Math.max(...amounts.map(a => Math.abs(a - avg) / avg));

    // Variable categories (utilities) have higher tolerance
    const threshold = VARIABLE_AMOUNT_CATEGORIES.includes(category || '')
      ? AMOUNT_VARIANCE.variable
      : AMOUNT_VARIANCE.stable;

    if (maxDeviation <= threshold * 0.5) return 1;
    if (maxDeviation <= threshold) return 0.8;
    if (maxDeviation <= threshold * 1.5) return 0.5;
    return 0.2;
  }

  /**
   * Score category fit
   */
  scoreCategoryFit(category: string | null): number {
    if (!category) return 0.5;

    const upperCategory = category.toUpperCase();

    // Check against known subscription categories
    for (const subCat of ['SUBSCRIPTION', 'STREAMING', 'SOFTWARE', 'MEMBERSHIP', 'UTILITY', 'TELECOM', 'INSURANCE']) {
      if (upperCategory.includes(subCat)) return 1;
    }

    // Partial matches
    for (const subCat of ['ENTERTAINMENT', 'MUSIC', 'NEWS', 'FITNESS', 'CLOUD']) {
      if (upperCategory.includes(subCat)) return 0.8;
    }

    return 0.4;
  }

  /**
   * Score description keywords
   */
  scoreDescriptionKeywords(descriptions: (string | null)[]): number {
    const allText = descriptions.filter(Boolean).join(' ').toUpperCase();

    let keywordCount = 0;
    for (const keyword of SUBSCRIPTION_KEYWORDS) {
      if (allText.includes(keyword)) keywordCount++;
    }

    if (keywordCount >= 3) return 1;
    if (keywordCount >= 2) return 0.8;
    if (keywordCount >= 1) return 0.5;
    return 0;
  }
}

// =============================================================================
// MODULE 4: RISK ANALYZER
// =============================================================================

class RiskAnalyzer {
  /**
   * Assess renewal risk based on price history
   */
  assessRenewalRisk(amounts: number[]): RiskLevel {
    if (amounts.length < 2) return 'low';

    // Check for price increases
    const sorted = [...amounts];
    const latest = sorted[sorted.length - 1];
    const previous = sorted[sorted.length - 2];

    if (previous > 0) {
      const increase = (latest - previous) / previous;
      if (increase >= RENEWAL_RISK_FACTORS.priceIncreaseThreshold) return 'high';
      if (increase >= RENEWAL_RISK_FACTORS.priceIncreaseThreshold / 2) return 'medium';
    }

    // Check for irregular pattern
    const avg = amounts.reduce((a, b) => a + b, 0) / amounts.length;
    const maxDeviation = Math.max(...amounts.map(a => Math.abs(a - avg) / avg));

    if (maxDeviation > RENEWAL_RISK_FACTORS.irregularPaymentThreshold) return 'medium';

    return 'low';
  }

  /**
   * Assess usage risk (likelihood of being unused)
   */
  assessUsageRisk(
    type: SubscriptionType,
    category: string | null,
    daysSinceLastPayment: number
  ): RiskLevel {
    // Essential services are always low risk
    if ((USAGE_RISK_INDICATORS.essentialCategories as readonly string[]).includes(category || '')) {
      return 'low';
    }

    if (['utility', 'insurance', 'rent', 'emi'].includes(type)) {
      return 'low';
    }

    // Low engagement categories
    if ((USAGE_RISK_INDICATORS.lowEngagementCategories as readonly string[]).includes(category || '')) {
      return 'medium';
    }

    // Check days since last payment
    if (daysSinceLastPayment > USAGE_RISK_INDICATORS.unusedDaysThreshold * 2) {
      return 'high';
    }
    if (daysSinceLastPayment > USAGE_RISK_INDICATORS.unusedDaysThreshold) {
      return 'medium';
    }

    return 'low';
  }

  /**
   * Detect anomalies in payment patterns
   */
  detectAnomalies(payments: DetectedRecurringPayment[]): Anomaly[] {
    const anomalies: Anomaly[] = [];

    for (const payment of payments) {
      // Check for price increases
      const amounts = payment.evidence.amounts;
      if (amounts.length >= 2) {
        const latest = amounts[amounts.length - 1];
        const previous = amounts[amounts.length - 2];
        if (previous > 0 && (latest - previous) / previous > 0.1) {
          anomalies.push({
            type: 'price_increase',
            description: `${payment.name} increased from ${formatAmount(previous)} to ${formatAmount(latest)}`,
            subscriptionName: payment.name,
            severity: 'medium',
            details: { oldAmount: previous, newAmount: latest },
            detectedAt: new Date(),
          });
        }
      }
    }

    // Check for duplicates (same category, similar services)
    const byCategory = new Map<string, DetectedRecurringPayment[]>();
    for (const payment of payments) {
      const cat = payment.category || 'Other';
      if (!byCategory.has(cat)) byCategory.set(cat, []);
      byCategory.get(cat)!.push(payment);
    }

    for (const [category, categoryPayments] of byCategory) {
      if (categoryPayments.length >= 2 && ['Entertainment', 'Streaming', 'Music'].includes(category)) {
        anomalies.push({
          type: 'duplicate_charge',
          description: `Multiple ${category} subscriptions detected: ${categoryPayments.map(p => p.name).join(', ')}`,
          subscriptionName: category,
          severity: 'low',
          details: { services: categoryPayments.map(p => p.name), count: categoryPayments.length },
          detectedAt: new Date(),
        });
      }
    }

    return anomalies;
  }
}

// =============================================================================
// MODULE 5: RECOMMENDATION ENGINE
// =============================================================================

class RecommendationEngine {
  /**
   * Generate recommended action
   */
  generateAction(
    type: SubscriptionType,
    usageRisk: RiskLevel,
    renewalRisk: RiskLevel,
    monthlyAmount: number
  ): RecommendedAction {
    // Essential types should always be kept
    if (ACTION_RULES.keep.essentialTypes.includes(type)) {
      return 'keep';
    }

    // High usage risk = suggest cancel
    if (usageRisk === 'high' && !ACTION_RULES.cancel.excludeTypes.includes(type)) {
      return 'cancel';
    }

    // Medium usage risk + high monthly = suggest review
    if (usageRisk === 'medium' && monthlyAmount > ACTION_RULES.downgrade.minMonthlyAmount) {
      if (ACTION_RULES.downgrade.applicableTypes.includes(type)) {
        return 'downgrade';
      }
      return 'review';
    }

    // Medium usage risk = suggest pause
    if (usageRisk === 'medium' && ACTION_RULES.pause.applicableTypes.includes(type)) {
      return 'pause';
    }

    // High renewal risk = suggest review
    if (renewalRisk === 'high') {
      return 'review';
    }

    return 'keep';
  }

  /**
   * Generate user-facing message
   */
  generateMessage(
    name: string,
    _type: SubscriptionType,
    action: RecommendedAction,
    monthlyAmount: number,
    tone: 'friendly' | 'professional' = 'friendly'
  ): string {
    const amount = formatAmount(monthlyAmount);

    const messages: Record<RecommendedAction, { friendly: string; professional: string }> = {
      keep: {
        friendly: `${name} (${amount}/mo) looks like a keeper! You seem to use it regularly.`,
        professional: `${name} (${amount}/month) shows consistent usage patterns. Recommendation: retain.`,
      },
      cancel: {
        friendly: `Hmm, ${name} (${amount}/mo) hasn't seen much action. Worth canceling?`,
        professional: `${name} (${amount}/month) shows low engagement metrics. Consider cancellation.`,
      },
      downgrade: {
        friendly: `${name} costs ${amount}/mo. There might be a cheaper plan that works for you!`,
        professional: `${name} (${amount}/month) may have lower-cost alternatives available.`,
      },
      pause: {
        friendly: `Taking a break from ${name}? You could pause it and save ${amount}/mo.`,
        professional: `${name} (${amount}/month) usage is moderate. Temporary pause may be beneficial.`,
      },
      review: {
        friendly: `${name} (${amount}/mo) needs a quick review. Is it still worth it to you?`,
        professional: `${name} (${amount}/month) requires evaluation. Please assess continued value.`,
      },
    };

    return messages[action][tone];
  }

  /**
   * Generate engaging questions (max 3)
   */
  generateQuestions(payment: DetectedRecurringPayment): string[] {
    const questions: string[] = [];

    // Find applicable templates
    const applicable = QUESTION_TEMPLATES.filter(t => t.applicableWhen(payment));

    // Pick top 3
    for (const template of applicable.slice(0, 3)) {
      let question = template.template
        .replace('{name}', payment.name)
        .replace('{amount}', formatAmount(payment.monthlyEquivalent).replace('₹', ''))
        .replace('{annual}', formatAmount(payment.monthlyEquivalent * 12).replace('₹', ''));

      questions.push(question);
    }

    // Ensure at least one question
    if (questions.length === 0) {
      questions.push(`Still using ${payment.name}? Quick review takes 20 seconds.`);
    }

    return questions;
  }
}

// =============================================================================
// MODULE 6: NOTIFICATION GENERATOR
// =============================================================================

class NotificationGenerator {
  /**
   * Generate renewal reminder
   */
  renewalReminder(
    payment: DetectedRecurringPayment,
    daysUntil: number
  ): SubscriptionNotification {
    return {
      id: `renewal-${payment.name}-${Date.now()}`,
      type: 'renewal_reminder',
      priority: 'high',
      title: `${payment.name} renews soon`,
      message: NOTIFICATION_CONFIG.renewal_reminder.template
        .replace('{name}', payment.name)
        .replace('{date}', payment.nextExpectedDate.expected.toLocaleDateString('en-IN'))
        .replace('{amount}', formatAmount(payment.monthlyEquivalent)),
      subscriptionName: payment.name,
      scheduledFor: new Date(payment.nextExpectedDate.expected.getTime() - daysUntil * 24 * 60 * 60 * 1000),
      data: { daysUntil, amount: payment.monthlyEquivalent },
    };
  }

  /**
   * Generate price increase alert
   */
  priceIncreaseAlert(
    payment: DetectedRecurringPayment,
    oldAmount: number,
    newAmount: number
  ): SubscriptionNotification {
    const percentIncrease = Math.round(((newAmount - oldAmount) / oldAmount) * 100);

    return {
      id: `price-${payment.name}-${Date.now()}`,
      type: 'price_increase',
      priority: 'high',
      title: `${payment.name} price increased`,
      message: NOTIFICATION_CONFIG.price_increase.template
        .replace('{name}', payment.name)
        .replace('{oldAmount}', formatAmount(oldAmount))
        .replace('{newAmount}', formatAmount(newAmount))
        .replace('{percent}', percentIncrease.toString()),
      subscriptionName: payment.name,
      scheduledFor: new Date(),
      data: { oldAmount, newAmount, percentIncrease },
    };
  }

  /**
   * Generate duplicate alert
   */
  duplicateAlert(payments: DetectedRecurringPayment[]): SubscriptionNotification {
    const category = payments[0]?.category || 'Similar';
    const names = payments.map(p => p.name).join(', ');

    return {
      id: `duplicate-${category}-${Date.now()}`,
      type: 'duplicate_alert',
      priority: 'medium',
      title: `Multiple ${category} services`,
      message: NOTIFICATION_CONFIG.duplicate_alert.template
        .replace('{count}', payments.length.toString())
        .replace('{category}', category),
      subscriptionName: names,
      scheduledFor: new Date(),
      data: { services: payments.map(p => p.name), count: payments.length },
    };
  }

  /**
   * Generate weekly digest
   */
  weeklyDigest(payments: DetectedRecurringPayment[]): SubscriptionNotification {
    const total = payments.reduce((sum, p) => sum + p.monthlyEquivalent, 0);

    return {
      id: `digest-${Date.now()}`,
      type: 'weekly_digest',
      priority: 'low',
      title: 'Your weekly subscription summary',
      message: NOTIFICATION_CONFIG.weekly_digest.template
        .replace('{count}', payments.length.toString())
        .replace('{total}', formatAmount(total)),
      subscriptionName: 'All Subscriptions',
      scheduledFor: new Date(),
      data: { count: payments.length, totalMonthly: total },
    };
  }

  /**
   * Get upcoming notifications for detected payments
   */
  getUpcomingNotifications(payments: DetectedRecurringPayment[]): SubscriptionNotification[] {
    const notifications: SubscriptionNotification[] = [];
    const now = new Date();

    for (const payment of payments) {
      // Renewal reminders (3 days before)
      const daysUntilRenewal = Math.ceil(
        (payment.nextExpectedDate.expected.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
      );

      if (daysUntilRenewal <= NOTIFICATION_CONFIG.renewal_reminder.daysBefore && daysUntilRenewal > 0) {
        notifications.push(this.renewalReminder(payment, daysUntilRenewal));
      }

      // Price increase alerts
      const amounts = payment.evidence.amounts;
      if (amounts.length >= 2) {
        const latest = amounts[amounts.length - 1];
        const previous = amounts[amounts.length - 2];
        const increasePercent = ((latest - previous) / previous) * 100;

        if (increasePercent >= NOTIFICATION_CONFIG.price_increase.thresholdPercent) {
          notifications.push(this.priceIncreaseAlert(payment, previous, latest));
        }
      }
    }

    return notifications;
  }
}

// =============================================================================
// MAIN SUBSCRIPTION AGENT CLASS
// =============================================================================

export class SubscriptionAgent extends BaseAgent {
  readonly name = 'SubscriptionAgent';
  readonly description = 'Detects recurring payments, subscriptions, EMIs, and bills from transaction history';

  private merchantNormalizer: MerchantNormalizer;
  private cadenceAnalyzer: CadenceAnalyzer;
  private confidenceScorer: ConfidenceScorer;
  private riskAnalyzer: RiskAnalyzer;
  private recommendationEngine: RecommendationEngine;
  private notificationGenerator: NotificationGenerator;

  constructor() {
    super('subscription');
    this.merchantNormalizer = new MerchantNormalizer();
    this.cadenceAnalyzer = new CadenceAnalyzer();
    this.confidenceScorer = new ConfidenceScorer();
    this.riskAnalyzer = new RiskAnalyzer();
    this.recommendationEngine = new RecommendationEngine();
    this.notificationGenerator = new NotificationGenerator();
  }

  /**
   * Main detection method - fetches transactions and analyzes
   */
  async detectRecurringPayments(
    userId: string,
    options: DetectionOptions = {}
  ): Promise<SubscriptionAnalysisResult> {
    const startTime = Date.now();

    const months = options.months || 6;
    const fromDate = new Date();
    fromDate.setMonth(fromDate.getMonth() - months);

    // Fetch transactions
    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        type: 'expense',
        occurredAt: { gte: fromDate },
      },
      include: {
        category: { select: { name: true } },
      },
      orderBy: { occurredAt: 'asc' },
    });

    // Convert to TransactionInput format
    const transactionInputs: TransactionInput[] = transactions.map(tx => ({
      id: tx.id,
      userId: tx.userId,
      date: tx.occurredAt,
      merchant: tx.merchant,
      description: tx.notes,
      category: tx.category?.name || null,
      categoryId: tx.categoryId,
      amount: tx.amount.toNumber(),
      currency: tx.currency,
      paymentMethod: tx.paymentMethod,
      platform: tx.platform,
      tags: tx.tags,
    }));

    // Analyze subscriptions
    const detectedPayments = this.analyzeSubscriptions(transactionInputs, options);

    // Generate summary
    const userSummary = this.generateUserSummary(detectedPayments);

    // Generate notifications
    const notifications = options.includeNotifications !== false
      ? this.notificationGenerator.getUpcomingNotifications(detectedPayments)
      : [];

    return {
      detectedRecurringPayments: detectedPayments,
      userSummary,
      notifications,
      metadata: {
        analyzedFrom: fromDate,
        analyzedTo: new Date(),
        transactionCount: transactions.length,
        processingTimeMs: Date.now() - startTime,
      },
      disclaimer: DEFAULT_DISCLAIMER,
    };
  }

  /**
   * Analyze provided transactions (no DB access)
   */
  analyzeSubscriptions(
    transactions: TransactionInput[],
    options: DetectionOptions = {}
  ): DetectedRecurringPayment[] {
    // Group transactions by normalized merchant
    const merchantGroups = this.groupByMerchant(transactions);

    // Analyze each group
    const detectedPayments: DetectedRecurringPayment[] = [];

    for (const [normalizedName, group] of merchantGroups) {
      const payment = this.analyzeGroup(normalizedName, group, options);
      if (payment && payment.confidence >= CONFIDENCE_THRESHOLDS.minimum) {
        detectedPayments.push(payment);
      }
    }

    // Sort by confidence descending
    detectedPayments.sort((a, b) => b.confidence - a.confidence);

    return detectedPayments;
  }

  /**
   * Group transactions by normalized merchant name
   */
  private groupByMerchant(transactions: TransactionInput[]): Map<string, MerchantGroup> {
    const groups = new Map<string, MerchantGroup>();

    for (const tx of transactions) {
      const normalized = this.merchantNormalizer.normalize(tx.merchant);

      if (!groups.has(normalized)) {
        groups.set(normalized, {
          normalizedName: normalized,
          originalNames: [],
          transactions: [],
          totalAmount: 0,
          averageAmount: 0,
          firstSeen: tx.date,
          lastSeen: tx.date,
        });
      }

      const group = groups.get(normalized)!;
      group.transactions.push(tx);
      group.totalAmount += tx.amount;

      if (tx.merchant && !group.originalNames.includes(tx.merchant)) {
        group.originalNames.push(tx.merchant);
      }

      if (new Date(tx.date) < new Date(group.firstSeen)) {
        group.firstSeen = tx.date;
      }
      if (new Date(tx.date) > new Date(group.lastSeen)) {
        group.lastSeen = tx.date;
      }
    }

    // Calculate averages
    for (const group of groups.values()) {
      group.averageAmount = group.totalAmount / group.transactions.length;
    }

    return groups;
  }

  /**
   * Analyze a merchant group to detect recurring payment
   */
  private analyzeGroup(
    normalizedName: string,
    group: MerchantGroup,
    options: DetectionOptions
  ): DetectedRecurringPayment | null {
    const txCount = group.transactions.length;

    // Skip groups with too few transactions
    if (txCount < 2) return null;

    // Analyze cadence
    const cadenceAnalysis = this.cadenceAnalyzer.analyzePaymentDates(group.transactions);

    // Check minimum occurrences
    const cadence = cadenceAnalysis.cadence;
    const minRequired = cadence !== 'irregular' 
      ? MIN_OCCURRENCES[cadence as keyof typeof MIN_OCCURRENCES] || 2 
      : 2;
    if (txCount < minRequired) return null;

    // Get category from first transaction with category
    const category = group.transactions.find(tx => tx.category)?.category || null;

    // Calculate amounts
    const amounts = group.transactions.map(tx => tx.amount);
    const amountRange: AmountRange = {
      min: Math.min(...amounts),
      avg: amounts.reduce((a, b) => a + b, 0) / amounts.length,
      max: Math.max(...amounts),
    };

    // Calculate confidence
    const confidenceBreakdown: ConfidenceBreakdown = {
      cadenceScore: this.confidenceScorer.scoreCadenceMatch(cadenceAnalysis),
      merchantScore: this.confidenceScorer.scoreMerchantMatch(normalizedName, group.originalNames),
      amountScore: this.confidenceScorer.scoreAmountConsistency(amounts, category),
      categoryScore: this.confidenceScorer.scoreCategoryFit(category),
      keywordScore: this.confidenceScorer.scoreDescriptionKeywords(
        group.transactions.map(tx => tx.description)
      ),
      total: 0,
    };
    confidenceBreakdown.total = this.confidenceScorer.calculateScore(confidenceBreakdown);

    // Determine type
    const type = this.determineType(normalizedName, category, group.transactions);

    // Calculate days since last payment
    const daysSinceLastPayment = Math.ceil(
      (Date.now() - new Date(group.lastSeen).getTime()) / (1000 * 60 * 60 * 24)
    );

    // Assess risks
    const renewalRisk = this.riskAnalyzer.assessRenewalRisk(amounts);
    const usageRisk = this.riskAnalyzer.assessUsageRisk(type, category, daysSinceLastPayment);

    // Calculate monthly equivalent
    const monthlyEquivalent = this.calculateMonthlyEquivalent(amountRange.avg, cadenceAnalysis.cadence);

    // Generate recommendation
    const recommendedAction = this.recommendationEngine.generateAction(
      type,
      usageRisk,
      renewalRisk,
      monthlyEquivalent
    );

    // Build evidence
    const evidence: Evidence = {
      transactionIds: group.transactions.map(tx => tx.id),
      dates: group.transactions.map(tx => new Date(tx.date)),
      amounts,
      lastOccurrence: new Date(group.lastSeen),
      occurrenceCount: txCount,
    };

    // Generate message and questions
    const tone = options.userPreferences?.tone || 'friendly';
    const message = this.recommendationEngine.generateMessage(
      normalizedName,
      type,
      recommendedAction,
      monthlyEquivalent,
      tone
    );

    // Build detected payment
    const payment: DetectedRecurringPayment = {
      name: normalizedName,
      merchantVariants: group.originalNames,
      type,
      cadence: cadenceAnalysis.cadence,
      confidence: confidenceBreakdown.total,
      evidence,
      typicalAmountRange: amountRange,
      nextExpectedDate: this.cadenceAnalyzer.predictNextDate(
        evidence.dates,
        cadenceAnalysis.cadence
      ),
      renewalRisk,
      usageRisk,
      recommendedAction,
      messageToUser: message,
      questionsToAsk: [], // Will be filled below
      category,
      monthlyEquivalent,
      isManuallyAdded: false,
    };

    // Generate questions
    payment.questionsToAsk = this.recommendationEngine.generateQuestions(payment);

    return payment;
  }

  /**
   * Determine subscription type from merchant and category
   */
  private determineType(
    merchant: string,
    category: string | null,
    transactions: TransactionInput[]
  ): SubscriptionType {
    const upperMerchant = merchant.toUpperCase();
    const allText = transactions.map(tx => `${tx.merchant || ''} ${tx.description || ''}`).join(' ').toUpperCase();

    // Check for EMI keywords
    for (const keyword of EMI_KEYWORDS) {
      if (upperMerchant.includes(keyword) || allText.includes(keyword)) {
        return 'emi';
      }
    }

    // Check known services
    for (const [serviceName, config] of Object.entries(KNOWN_SERVICES)) {
      if (upperMerchant.includes(serviceName.toUpperCase())) {
        return config.type;
      }
      for (const alias of config.aliases) {
        if (upperMerchant.includes(alias)) {
          return config.type;
        }
      }
    }

    // Infer from category
    if (category) {
      const upperCategory = category.toUpperCase();
      if (upperCategory.includes('UTILITY') || upperCategory.includes('ELECTRIC') || upperCategory.includes('WATER') || upperCategory.includes('GAS')) {
        return 'utility';
      }
      if (upperCategory.includes('INSURANCE')) return 'insurance';
      if (upperCategory.includes('RENT') || upperCategory.includes('HOUSING')) return 'rent';
      if (upperCategory.includes('TELECOM') || upperCategory.includes('MOBILE')) return 'bill';
      if (upperCategory.includes('ENTERTAINMENT') || upperCategory.includes('STREAMING')) return 'subscription';
      if (upperCategory.includes('MEMBERSHIP') || upperCategory.includes('GYM')) return 'membership';
    }

    return 'subscription';
  }

  /**
   * Calculate monthly equivalent amount
   */
  private calculateMonthlyEquivalent(amount: number, cadence: Cadence): number {
    switch (cadence) {
      case 'weekly':
        return amount * 4.33; // Average weeks per month
      case 'monthly':
        return amount;
      case 'quarterly':
        return amount / 3;
      case 'yearly':
        return amount / 12;
      default:
        return amount; // Assume monthly for irregular
    }
  }

  /**
   * Generate user summary
   */
  generateUserSummary(payments: DetectedRecurringPayment[]): UserSummary {
    const totalMonthly = payments.reduce((sum, p) => sum + p.monthlyEquivalent, 0);

    // Top 5 by monthly amount
    const top5 = [...payments]
      .sort((a, b) => b.monthlyEquivalent - a.monthlyEquivalent)
      .slice(0, 5)
      .map(p => ({
        name: p.name,
        amount: p.monthlyEquivalent,
        cadence: p.cadence,
        type: p.type,
      }));

    // Potential savings (from cancel + downgrade recommendations)
    const savingsCandidates = payments.filter(
      p => p.recommendedAction === 'cancel' || p.recommendedAction === 'downgrade'
    );
    const potentialSavings = savingsCandidates.reduce((sum, p) => sum + p.monthlyEquivalent, 0);

    // Recommendation breakdown
    const recommendationBreakdown = {
      keep: payments.filter(p => p.recommendedAction === 'keep').length,
      cancel: payments.filter(p => p.recommendedAction === 'cancel').length,
      downgrade: payments.filter(p => p.recommendedAction === 'downgrade').length,
      pause: payments.filter(p => p.recommendedAction === 'pause').length,
      review: payments.filter(p => p.recommendedAction === 'review').length,
    };

    // Anomalies
    const anomalies = this.riskAnalyzer.detectAnomalies(payments);

    // Average confidence
    const avgConfidence = payments.length > 0
      ? payments.reduce((sum, p) => sum + p.confidence, 0) / payments.length
      : 0;

    // Category breakdown
    const categoryMap = new Map<string, { count: number; totalMonthly: number }>();
    for (const p of payments) {
      const cat = p.category || 'Other';
      if (!categoryMap.has(cat)) {
        categoryMap.set(cat, { count: 0, totalMonthly: 0 });
      }
      const entry = categoryMap.get(cat)!;
      entry.count++;
      entry.totalMonthly += p.monthlyEquivalent;
    }

    const categoryBreakdown = Array.from(categoryMap.entries())
      .map(([category, data]) => ({ category, ...data }))
      .sort((a, b) => b.totalMonthly - a.totalMonthly);

    return {
      totalMonthlyRecurringEstimate: Math.round(totalMonthly),
      top5Recurring: top5,
      potentialSavingsEstimate: Math.round(potentialSavings),
      recommendationBreakdown,
      anomalies,
      totalDetected: payments.length,
      averageConfidence: Math.round(avgConfidence * 100) / 100,
      categoryBreakdown,
    };
  }

  /**
   * Get notifications for a user
   */
  async getNotifications(
    userId: string,
    type: GetSubscriptionNotificationsParams['type'] = 'all'
  ): Promise<SubscriptionNotification[]> {
    const result = await this.detectRecurringPayments(userId, { includeNotifications: true });
    
    if (type === 'all') {
      return result.notifications;
    }

    const typeMap: Record<string, NotificationType> = {
      renewal: 'renewal_reminder',
      price_increase: 'price_increase',
      duplicate: 'duplicate_alert',
      unused: 'unused_alert',
    };

    const notificationType = typeMap[type];
    return result.notifications.filter(n => n.type === notificationType);
  }

  /**
   * Tool execution for OpenAI integration
   */
  async executeTool(
    toolName: string,
    params: unknown,
    userId?: string
  ): Promise<unknown> {
    if (!userId) {
      throw new Error('User ID is required for subscription detection');
    }

    switch (toolName) {
      case 'detect_subscriptions': {
        const p = params as DetectSubscriptionsParams;
        return this.detectRecurringPayments(userId, {
          months: p.months,
          includeNotifications: p.includeNotifications,
        });
      }

      case 'get_subscription_summary': {
        const result = await this.detectRecurringPayments(userId);
        return result.userSummary;
      }

      case 'get_subscription_notifications': {
        const p = params as GetSubscriptionNotificationsParams;
        return this.getNotifications(userId, p.type);
      }

      default:
        throw new Error(`Unknown tool: ${toolName}`);
    }
  }
}

// Export singleton instance
export const subscriptionAgent = new SubscriptionAgent();
