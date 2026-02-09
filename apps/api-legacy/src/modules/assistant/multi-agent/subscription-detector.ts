/**
 * SubscriptionDetector Agent (Multi-Agent Version)
 * Detects recurring payments, subscriptions, and provides savings opportunities
 * Implements two-way communication with AdminOrchestrator
 */

import { logger } from '../../../utils/logger.js';
import {
  MessageEnvelope,
  MessageContext,
  TaskRequestPayload,
  TaskResponsePayload,
  ClarificationPayload,
  GeneratedQuestion,
  ClarificationNeed,
  createMessageEnvelope,
  createClarificationRequest,
} from './message-envelope.schema.js';
import { messageBus } from './message-bus.js';

// =============================================================================
// TYPES
// =============================================================================

interface Transaction {
  id: string;
  amount: number;
  description: string;
  merchant?: string;
  date: string | Date;
  category?: string;
  type: 'credit' | 'debit';
}

interface DetectedSubscription {
  id: string;
  merchantName: string;
  normalizedName: string;
  amount: number;
  cadence: 'weekly' | 'monthly' | 'quarterly' | 'yearly';
  confidence: number;
  category: string;
  occurrences: number;
  totalSpent: number;
  nextExpectedDate?: string;
  savingsPotential?: number;
  riskLevel: 'low' | 'medium' | 'high';
}

interface SubscriptionAnalysis {
  recurringPayments: DetectedSubscription[];
  totalMonthlyRecurring: number;
  savingsOpportunities: SavingsOpportunity[];
  anomalies: Anomaly[];
  categoryBreakdown: Record<string, number>;
}

interface SavingsOpportunity {
  subscriptionId: string;
  merchantName: string;
  monthlyAmount: number;
  reason: string;
  potentialSavings: number;
  confidence: number;
}

interface Anomaly {
  subscriptionId: string;
  type: 'price_increase' | 'duplicate_charge' | 'unexpected_charge' | 'missed_payment';
  description: string;
  amount?: number;
  date?: string;
}

// =============================================================================
// DETECTION CONFIGURATION
// =============================================================================

const CADENCE_PATTERNS = {
  weekly: { minDays: 5, maxDays: 9, label: 'weekly' },
  monthly: { minDays: 25, maxDays: 35, label: 'monthly' },
  quarterly: { minDays: 85, maxDays: 100, label: 'quarterly' },
  yearly: { minDays: 350, maxDays: 380, label: 'yearly' },
} as const;

const SUBSCRIPTION_KEYWORDS = [
  'netflix', 'spotify', 'prime', 'hotstar', 'zee5', 'sonyliv', 'jiocinema',
  'youtube', 'apple', 'google', 'microsoft', 'adobe', 'dropbox', 'notion',
  'gym', 'fitness', 'health', 'insurance', 'emi', 'loan', 'membership',
  'club', 'subscription', 'premium', 'pro', 'plus', 'annual', 'monthly',
  'swiggy', 'zomato', 'uber', 'ola', 'airtel', 'jio', 'vodafone', 'vi',
];

const CATEGORY_MAPPINGS: Record<string, string[]> = {
  'Entertainment': ['netflix', 'spotify', 'prime', 'hotstar', 'zee5', 'youtube', 'sonyliv', 'jiocinema'],
  'Software': ['adobe', 'microsoft', 'google', 'notion', 'dropbox', 'github', 'slack'],
  'Health & Fitness': ['gym', 'fitness', 'cult', 'health', 'yoga', 'meditation'],
  'Utilities': ['airtel', 'jio', 'vodafone', 'vi', 'tata', 'reliance', 'electricity', 'gas', 'water'],
  'Food & Delivery': ['swiggy', 'zomato', 'uber', 'ola', 'dunzo'],
  'Finance': ['emi', 'loan', 'insurance', 'sip', 'mutual'],
  'Other': [],
};

// =============================================================================
// SUBSCRIPTION DETECTOR CLASS
// =============================================================================

export class SubscriptionDetectorAgent {
  private pendingTasks: Map<string, MessageContext> = new Map();

  constructor() {
    messageBus.subscribe('subscription_detector', this.handleMessage.bind(this));
  }

  async handleMessage(message: MessageEnvelope): Promise<MessageEnvelope | null> {
    logger.debug(`SubscriptionDetector received message: ${message.messageType}`);

    if (message.messageType === 'request') {
      return this.handleTaskRequest(message);
    }

    if (message.messageType === 'revision') {
      return this.handleRevisionRequest(message);
    }

    return null;
  }

  // ---------------------------------------------------------------------------
  // TASK HANDLING
  // ---------------------------------------------------------------------------

  private async handleTaskRequest(message: MessageEnvelope): Promise<MessageEnvelope> {
    const payload = message.payload as TaskRequestPayload;
    const inputData = payload.inputData || {};

    // Check if we have required data
    const transactions = inputData.transactions as Transaction[] | undefined;
    const months = (inputData.months as number) || 6;

    if (!transactions || transactions.length === 0) {
      // Request transactions from Admin
      return this.requestMissingData(message.context, ['transactions'], 'Need transaction history to detect subscriptions');
    }

    // Perform subscription analysis
    try {
      const analysis = this.analyzeSubscriptions(transactions, months);
      
      // Generate user questions based on findings
      const userQuestions = this.generateUserQuestions(analysis, message.constraints.language);

      // Build response
      const responsePayload: TaskResponsePayload = {
        taskType: 'detect_subscriptions',
        success: true,
        results: {
          recurringPayments: analysis.recurringPayments,
          totalMonthlyRecurring: analysis.totalMonthlyRecurring,
          savingsOpportunities: analysis.savingsOpportunities,
          anomalies: analysis.anomalies,
          categoryBreakdown: analysis.categoryBreakdown,
          summary: this.generateSummary(analysis),
          recommendations: this.generateRecommendations(analysis),
        },
        confidence: this.calculateOverallConfidence(analysis),
        suggestedUserQuestions: userQuestions,
        needsClarification: false,
      };

      return createMessageEnvelope(
        'subscription_detector',
        'admin_orchestrator',
        'response',
        responsePayload,
        message.context,
        message.constraints
      );
    } catch (error) {
      logger.error('Error in subscription detection:', error);
      
      // Return error response
      return createMessageEnvelope(
        'subscription_detector',
        'admin_orchestrator',
        'response',
        {
          taskType: 'detect_subscriptions',
          success: false,
          results: {},
          confidence: 0,
          needsClarification: true,
          clarificationNeeds: [{
            field: 'transaction_format',
            reason: 'Could not parse transaction data',
            priority: 'required' as const,
            suggestedQuestion: {
              questionId: 'q_format',
              targetField: 'transaction_format',
              text: 'There was an issue reading your transactions. Could you try again?',
              alternatives: ['Transaction data mein problem hai. Kya aap dobara try kar sakte hain?'],
              rephrases: {
                simple: 'Please try again',
                friendly: 'Oops! Let me try reading your transactions again 🔄',
                formal: 'Please retry the transaction analysis.',
              },
            },
          }],
        },
        message.context,
        message.constraints
      );
    }
  }

  private handleRevisionRequest(message: MessageEnvelope): MessageEnvelope {
    // Handle revision requests from Admin (e.g., simplify language, reduce questions)
    const payload = message.payload as any;
    const revisionInstructions = payload.revisionInstructions || [];

    // Apply revisions to the original response
    // For now, just acknowledge
    return createMessageEnvelope(
      'subscription_detector',
      'admin_orchestrator',
      'response',
      {
        taskType: 'revision_acknowledgment',
        success: true,
        results: { acknowledged: true, revisions: revisionInstructions },
        confidence: 100,
        needsClarification: false,
      },
      message.context,
      message.constraints
    );
  }

  // ---------------------------------------------------------------------------
  // SUBSCRIPTION DETECTION
  // ---------------------------------------------------------------------------

  private analyzeSubscriptions(transactions: Transaction[], months: number): SubscriptionAnalysis {
    // Filter to debit transactions only
    const debits = transactions.filter(t => t.type === 'debit' || t.amount < 0);

    // Group by normalized merchant name
    const merchantGroups = this.groupByMerchant(debits);

    // Detect recurring patterns
    const recurringPayments: DetectedSubscription[] = [];

    for (const [merchantName, txns] of Object.entries(merchantGroups)) {
      if (txns.length < 2) continue; // Need at least 2 occurrences

      const detection = this.detectRecurringPattern(merchantName, txns);
      if (detection && detection.confidence >= 50) {
        recurringPayments.push(detection);
      }
    }

    // Calculate totals
    const totalMonthlyRecurring = this.calculateMonthlyTotal(recurringPayments);

    // Find savings opportunities
    const savingsOpportunities = this.identifySavingsOpportunities(recurringPayments, transactions);

    // Detect anomalies
    const anomalies = this.detectAnomalies(recurringPayments, transactions);

    // Category breakdown
    const categoryBreakdown = this.calculateCategoryBreakdown(recurringPayments);

    return {
      recurringPayments,
      totalMonthlyRecurring,
      savingsOpportunities,
      anomalies,
      categoryBreakdown,
    };
  }

  private groupByMerchant(transactions: Transaction[]): Record<string, Transaction[]> {
    const groups: Record<string, Transaction[]> = {};

    for (const txn of transactions) {
      const normalized = this.normalizeMerchantName(txn.merchant || txn.description);
      if (!groups[normalized]) {
        groups[normalized] = [];
      }
      groups[normalized].push(txn);
    }

    return groups;
  }

  private normalizeMerchantName(name: string): string {
    return name
      .toLowerCase()
      .replace(/^(upi[-\s]?|imps[-\s]?|neft[-\s]?)/i, '')  // Remove payment prefixes
      .replace(/\s*(pvt|ltd|private|limited|inc|llp|llc)\s*/gi, '')  // Remove company suffixes
      .replace(/[0-9]{4,}/g, '')  // Remove long numbers
      .replace(/[\s\-_]+/g, ' ')  // Normalize whitespace
      .trim();
  }

  private detectRecurringPattern(merchantName: string, transactions: Transaction[]): DetectedSubscription | null {
    // Sort by date
    const sorted = [...transactions].sort((a, b) => 
      new Date(a.date).getTime() - new Date(b.date).getTime()
    );

    // Calculate intervals between transactions
    const intervals: number[] = [];
    for (let i = 1; i < sorted.length; i++) {
      const daysDiff = Math.abs(
        (new Date(sorted[i].date).getTime() - new Date(sorted[i-1].date).getTime()) / (1000 * 60 * 60 * 24)
      );
      intervals.push(daysDiff);
    }

    if (intervals.length === 0) return null;

    // Determine cadence
    const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    const cadence = this.determineCadence(avgInterval);

    if (!cadence) return null;

    // Calculate amount consistency
    const amounts = sorted.map(t => Math.abs(t.amount));
    const avgAmount = amounts.reduce((a, b) => a + b, 0) / amounts.length;
    const amountVariance = Math.max(...amounts) - Math.min(...amounts);
    const amountConsistency = amountVariance <= avgAmount * 0.1 ? 30 : (amountVariance <= avgAmount * 0.2 ? 20 : 10);

    // Calculate confidence score
    let confidence = 0;
    
    // Regular cadence: +40
    const intervalVariance = Math.max(...intervals) - Math.min(...intervals);
    if (intervalVariance <= 5) confidence += 40;
    else if (intervalVariance <= 10) confidence += 30;
    else confidence += 15;

    // Amount consistency: +30
    confidence += amountConsistency;

    // Known subscription keyword: +20
    const hasKeyword = SUBSCRIPTION_KEYWORDS.some(kw => merchantName.includes(kw));
    if (hasKeyword) confidence += 20;

    // Multiple occurrences: +10
    if (sorted.length >= 3) confidence += 10;

    // Categorize
    const category = this.categorizeSubscription(merchantName);

    // Calculate total spent
    const totalSpent = amounts.reduce((a, b) => a + b, 0);

    // Calculate next expected date
    const lastDate = new Date(sorted[sorted.length - 1].date);
    const nextDate = new Date(lastDate);
    nextDate.setDate(nextDate.getDate() + avgInterval);

    return {
      id: `sub_${merchantName.replace(/\s+/g, '_')}_${Date.now()}`,
      merchantName: transactions[0].merchant || transactions[0].description,
      normalizedName: merchantName,
      amount: avgAmount,
      cadence,
      confidence,
      category,
      occurrences: sorted.length,
      totalSpent,
      nextExpectedDate: nextDate.toISOString(),
      riskLevel: this.assessRiskLevel(avgAmount, category, sorted.length),
    };
  }

  private determineCadence(avgDays: number): 'weekly' | 'monthly' | 'quarterly' | 'yearly' | null {
    for (const [cadence, pattern] of Object.entries(CADENCE_PATTERNS)) {
      if (avgDays >= pattern.minDays && avgDays <= pattern.maxDays) {
        return cadence as 'weekly' | 'monthly' | 'quarterly' | 'yearly';
      }
    }
    return null;
  }

  private categorizeSubscription(merchantName: string): string {
    for (const [category, keywords] of Object.entries(CATEGORY_MAPPINGS)) {
      if (keywords.some(kw => merchantName.includes(kw))) {
        return category;
      }
    }
    return 'Other';
  }

  private assessRiskLevel(amount: number, category: string, occurrences: number): 'low' | 'medium' | 'high' {
    // High cost subscriptions
    if (amount > 1000) return 'high';
    
    // Non-essential categories with medium cost
    if (['Entertainment', 'Food & Delivery'].includes(category) && amount > 500) return 'medium';
    
    // Subscriptions with few occurrences (might be forgotten)
    if (occurrences <= 2) return 'medium';
    
    return 'low';
  }

  // ---------------------------------------------------------------------------
  // SAVINGS & ANOMALY DETECTION
  // ---------------------------------------------------------------------------

  private identifySavingsOpportunities(
    subscriptions: DetectedSubscription[],
    allTransactions: Transaction[]
  ): SavingsOpportunity[] {
    const opportunities: SavingsOpportunity[] = [];

    for (const sub of subscriptions) {
      // Check for low-usage subscriptions (entertainment with low transaction frequency)
      if (sub.category === 'Entertainment' && sub.occurrences < 3) {
        opportunities.push({
          subscriptionId: sub.id,
          merchantName: sub.merchantName,
          monthlyAmount: this.toMonthlyAmount(sub.amount, sub.cadence),
          reason: 'Subscription with potentially low usage',
          potentialSavings: this.toMonthlyAmount(sub.amount, sub.cadence),
          confidence: 70,
        });
      }

      // Check for duplicate services
      const similarSubs = subscriptions.filter(s => 
        s.id !== sub.id && 
        s.category === sub.category && 
        s.category !== 'Utilities' && 
        s.category !== 'Finance'
      );
      
      if (similarSubs.length > 0) {
        const totalForCategory = similarSubs.reduce(
          (sum, s) => sum + this.toMonthlyAmount(s.amount, s.cadence), 
          this.toMonthlyAmount(sub.amount, sub.cadence)
        );
        
        opportunities.push({
          subscriptionId: sub.id,
          merchantName: `${sub.category} subscriptions`,
          monthlyAmount: totalForCategory,
          reason: `Multiple ${sub.category} subscriptions - consider consolidating`,
          potentialSavings: totalForCategory * 0.5,  // Estimate 50% savings
          confidence: 60,
        });
      }

      // Check for price increases
      // This would require historical data comparison
    }

    // Deduplicate and sort by savings potential
    const unique = this.deduplicateOpportunities(opportunities);
    return unique.sort((a, b) => b.potentialSavings - a.potentialSavings);
  }

  private deduplicateOpportunities(opportunities: SavingsOpportunity[]): SavingsOpportunity[] {
    const seen = new Set<string>();
    return opportunities.filter(op => {
      const key = `${op.merchantName}_${op.reason}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  private detectAnomalies(
    subscriptions: DetectedSubscription[],
    allTransactions: Transaction[]
  ): Anomaly[] {
    const anomalies: Anomaly[] = [];

    for (const sub of subscriptions) {
      // Find all transactions for this subscription
      const subTxns = allTransactions.filter(t => 
        this.normalizeMerchantName(t.merchant || t.description) === sub.normalizedName
      );

      // Check for duplicate charges in same month
      const monthGroups: Record<string, Transaction[]> = {};
      for (const txn of subTxns) {
        const monthKey = new Date(txn.date).toISOString().slice(0, 7);
        if (!monthGroups[monthKey]) monthGroups[monthKey] = [];
        monthGroups[monthKey].push(txn);
      }

      for (const [month, txns] of Object.entries(monthGroups)) {
        if (txns.length > 1 && sub.cadence === 'monthly') {
          anomalies.push({
            subscriptionId: sub.id,
            type: 'duplicate_charge',
            description: `Multiple charges for ${sub.merchantName} in ${month}`,
            amount: txns.reduce((sum, t) => sum + Math.abs(t.amount), 0),
            date: month,
          });
        }
      }

      // Check for price increases
      const amounts = subTxns.map(t => Math.abs(t.amount)).sort((a, b) => a - b);
      if (amounts.length >= 2) {
        const increase = amounts[amounts.length - 1] - amounts[0];
        if (increase > amounts[0] * 0.1) {  // More than 10% increase
          anomalies.push({
            subscriptionId: sub.id,
            type: 'price_increase',
            description: `${sub.merchantName} price increased from ₹${amounts[0]} to ₹${amounts[amounts.length - 1]}`,
            amount: increase,
          });
        }
      }
    }

    return anomalies;
  }

  // ---------------------------------------------------------------------------
  // USER QUESTIONS
  // ---------------------------------------------------------------------------

  private generateUserQuestions(
    analysis: SubscriptionAnalysis,
    language: string
  ): GeneratedQuestion[] {
    const questions: GeneratedQuestion[] = [];

    // Question about high-risk subscriptions
    const highRisk = analysis.recurringPayments.filter(s => s.riskLevel === 'high');
    if (highRisk.length > 0) {
      const sub = highRisk[0];
      questions.push({
        questionId: `q_usage_${sub.id}`,
        targetField: 'subscription_usage',
        text: `You're paying ₹${Math.round(sub.amount)}/month for ${sub.merchantName}. When did you last use it?`,
        alternatives: [
          `${sub.merchantName} ke liye ₹${Math.round(sub.amount)}/month de rahe ho. Last time kab use kiya?`,
        ],
        rephrases: {
          simple: `Still using ${sub.merchantName}?`,
          friendly: `Hey! Noticed ${sub.merchantName} - still watching/using? 📺`,
          formal: `Kindly confirm your ${sub.merchantName} subscription usage status.`,
        },
        localizedVersions: {
          English: `You're paying ₹${Math.round(sub.amount)}/month for ${sub.merchantName}. When did you last use it?`,
          Hinglish: `${sub.merchantName} ke liye ₹${Math.round(sub.amount)}/month de rahe ho. Last time kab use kiya?`,
          Hindi: `आप ${sub.merchantName} के लिए ₹${Math.round(sub.amount)}/महीना दे रहे हैं। आखिरी बार कब इस्तेमाल किया?`,
        } as any,
        exampleAnswers: ['Last week', 'Kal', 'Not using anymore', 'Daily'],
      });
    }

    // Question about savings opportunities
    if (analysis.savingsOpportunities.length > 0) {
      const opp = analysis.savingsOpportunities[0];
      questions.push({
        questionId: `q_savings_${opp.subscriptionId}`,
        targetField: 'savings_preference',
        text: `You could save ₹${Math.round(opp.potentialSavings)}/month. Want me to show how?`,
        alternatives: [
          `₹${Math.round(opp.potentialSavings)}/month bacha sakte ho. Bataaun kaise?`,
        ],
        rephrases: {
          simple: `Save ₹${Math.round(opp.potentialSavings)}/month?`,
          friendly: `Found a way to save ₹${Math.round(opp.potentialSavings)}/month! Want to know? 💰`,
          formal: `A potential monthly saving of ₹${Math.round(opp.potentialSavings)} has been identified.`,
        },
        exampleAnswers: ['Yes', 'Haan', 'Show me', 'Not interested'],
      });
    }

    return questions.slice(0, 2);  // Max 2 questions
  }

  // ---------------------------------------------------------------------------
  // CLARIFICATION REQUESTS
  // ---------------------------------------------------------------------------

  private requestMissingData(
    context: MessageContext,
    missingFields: string[],
    reason: string
  ): MessageEnvelope {
    const suggestedQuestions: GeneratedQuestion[] = [];

    if (missingFields.includes('transactions')) {
      suggestedQuestions.push({
        questionId: 'q_transactions',
        targetField: 'transactions',
        text: 'I need access to your transaction history to detect subscriptions. Can I analyze your last 6 months?',
        alternatives: [
          'Subscriptions detect karne ke liye transaction history chahiye. Last 6 months analyze kar sakte hain?',
        ],
        rephrases: {
          simple: 'Can I check your transactions?',
          friendly: 'Let me peek at your transaction history to find those sneaky subscriptions! 🔍',
          formal: 'Permission requested to analyze transaction history for subscription detection.',
        },
        exampleAnswers: ['Yes, go ahead', 'Haan', 'Sure', 'No'],
      });
    }

    if (missingFields.includes('include_business_accounts')) {
      suggestedQuestions.push({
        questionId: 'q_business',
        targetField: 'include_business_accounts',
        text: 'Should I include business account transactions too?',
        alternatives: [
          'Business account bhi include karein?',
        ],
        rephrases: {
          simple: 'Include business accounts?',
          friendly: 'Got any business subscriptions I should look at too? 💼',
          formal: 'Please specify whether to include business account transactions.',
        },
        exampleAnswers: ['Yes', 'No', 'Only personal'],
      });
    }

    return createClarificationRequest(
      'subscription_detector',
      missingFields,
      reason,
      suggestedQuestions,
      context
    );
  }

  // ---------------------------------------------------------------------------
  // HELPER METHODS
  // ---------------------------------------------------------------------------

  private toMonthlyAmount(amount: number, cadence: string): number {
    switch (cadence) {
      case 'weekly': return amount * 4.33;
      case 'monthly': return amount;
      case 'quarterly': return amount / 3;
      case 'yearly': return amount / 12;
      default: return amount;
    }
  }

  private calculateMonthlyTotal(subscriptions: DetectedSubscription[]): number {
    return subscriptions.reduce(
      (sum, sub) => sum + this.toMonthlyAmount(sub.amount, sub.cadence),
      0
    );
  }

  private calculateOverallConfidence(analysis: SubscriptionAnalysis): number {
    if (analysis.recurringPayments.length === 0) return 50;
    
    const avgConfidence = analysis.recurringPayments.reduce(
      (sum, sub) => sum + sub.confidence, 0
    ) / analysis.recurringPayments.length;
    
    return Math.round(avgConfidence);
  }

  private calculateCategoryBreakdown(subscriptions: DetectedSubscription[]): Record<string, number> {
    const breakdown: Record<string, number> = {};
    
    for (const sub of subscriptions) {
      const monthlyAmount = this.toMonthlyAmount(sub.amount, sub.cadence);
      breakdown[sub.category] = (breakdown[sub.category] || 0) + monthlyAmount;
    }
    
    return breakdown;
  }

  private generateSummary(analysis: SubscriptionAnalysis): string {
    const { recurringPayments, totalMonthlyRecurring, savingsOpportunities } = analysis;
    
    if (recurringPayments.length === 0) {
      return 'No recurring payments detected in your transaction history.';
    }
    
    let summary = `Found ${recurringPayments.length} recurring payments totaling ₹${Math.round(totalMonthlyRecurring)}/month.`;
    
    if (savingsOpportunities.length > 0) {
      const totalSavings = savingsOpportunities.reduce((sum, op) => sum + op.potentialSavings, 0);
      summary += ` Potential savings: ₹${Math.round(totalSavings)}/month.`;
    }
    
    return summary;
  }

  private generateRecommendations(analysis: SubscriptionAnalysis): string[] {
    const recommendations: string[] = [];
    
    // High-risk subscriptions
    const highRisk = analysis.recurringPayments.filter(s => s.riskLevel === 'high');
    if (highRisk.length > 0) {
      recommendations.push(`Review your ${highRisk.map(s => s.merchantName).join(', ')} subscription(s) - they're on the pricier side.`);
    }
    
    // Multiple entertainment subscriptions
    const entertainment = analysis.recurringPayments.filter(s => s.category === 'Entertainment');
    if (entertainment.length > 2) {
      recommendations.push(`You have ${entertainment.length} entertainment subscriptions. Consider keeping only the ones you use regularly.`);
    }
    
    // Anomalies
    if (analysis.anomalies.length > 0) {
      recommendations.push(`Check for unusual charges - found ${analysis.anomalies.length} anomaly(ies) in your subscriptions.`);
    }
    
    // General savings
    if (analysis.savingsOpportunities.length > 0) {
      recommendations.push('Review the savings opportunities identified - small cuts can add up!');
    }
    
    return recommendations;
  }
}

// Singleton instance
export const subscriptionDetectorAgent = new SubscriptionDetectorAgent();
