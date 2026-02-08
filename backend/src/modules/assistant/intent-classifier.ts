/**
 * Intent Classifier
 * Enhanced intent classification with keyword scoring, entity extraction, and multi-intent detection
 */

import { AGENT_ROLES, AgentRole, getActiveAgents } from './agent-registry.js';

// Simple in-memory LRU cache for intent classification (synchronous, no Redis overhead)
const INTENT_CACHE_SIZE = 100;
const INTENT_CACHE_TTL_MS = 3600000; // 1 hour

interface CacheEntry<T> {
  value: T;
  timestamp: number;
}

class IntentCache<T> {
  private cache = new Map<string, CacheEntry<T>>();
  private maxSize: number;
  private ttlMs: number;

  constructor(maxSize: number = INTENT_CACHE_SIZE, ttlMs: number = INTENT_CACHE_TTL_MS) {
    this.maxSize = maxSize;
    this.ttlMs = ttlMs;
  }

  get(key: string): T | undefined {
    const entry = this.cache.get(key);
    if (!entry) return undefined;
    
    // Check TTL
    if (Date.now() - entry.timestamp > this.ttlMs) {
      this.cache.delete(key);
      return undefined;
    }
    
    return entry.value;
  }

  set(key: string, value: T): void {
    // Evict oldest entries if at capacity
    if (this.cache.size >= this.maxSize) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) this.cache.delete(oldestKey);
    }
    
    this.cache.set(key, { value, timestamp: Date.now() });
  }
}

// =============================================================================
// INTERFACES
// =============================================================================

export interface ExtractedEntities {
  amount?: number;
  category?: string;
  period?: string;
  percentage?: number;
  timeframe?: 'now' | 'next_month' | 'next_quarter' | 'this_month' | 'last_month';
  numberOfMonths?: number;
}

export interface AgentScore {
  agentId: string;
  agentName: string;
  score: number;
  matchedKeywords: string[];
  confidence: number; // 0-100
}

export interface ClassifiedIntent {
  primaryAgent: string;
  primaryAgentName: string;
  confidence: number;
  alternativeAgents: AgentScore[];
  extractedEntities: ExtractedEntities;
  isMultiIntent: boolean;
  detectedIntents: string[];
  rawQuery: string;
  normalizedQuery: string;
}

// =============================================================================
// INTENT CLASSIFIER CLASS
// =============================================================================

export class IntentClassifier {
  private agents: AgentRole[];
  private classificationCache: IntentCache<ClassifiedIntent>;

  constructor() {
    this.agents = getActiveAgents();
    this.classificationCache = new IntentCache<ClassifiedIntent>();
  }

  /**
   * Main classification method - analyzes query and returns best matching agent
   * Uses in-memory caching for repeated queries (1 hour TTL)
   */
  classify(query: string): ClassifiedIntent {
    // Check cache first (O(1) lookup)
    const cached = this.classificationCache.get(query);
    if (cached) {
      return cached;
    }

    const normalizedQuery = this.normalizeQuery(query);
    const entities = this.extractEntities(query);
    const agentScores = this.calculateAllAgentScores(normalizedQuery);
    const intents = this.detectIntentTypes(normalizedQuery);
    const isMultiIntent = intents.length > 1;

    // Sort by score descending
    agentScores.sort((a, b) => b.score - a.score);

    const primaryAgent = agentScores[0];
    const alternatives = agentScores.slice(1).filter(a => a.score > 0);

    const result: ClassifiedIntent = {
      primaryAgent: primaryAgent?.agentId || 'general',
      primaryAgentName: primaryAgent?.agentName || 'General',
      confidence: primaryAgent?.confidence || 0,
      alternativeAgents: alternatives,
      extractedEntities: entities,
      isMultiIntent,
      detectedIntents: intents,
      rawQuery: query,
      normalizedQuery,
    };

    // Cache the result
    this.classificationCache.set(query, result);

    return result;
  }

  /**
   * Normalize query for better matching
   */
  private normalizeQuery(query: string): string {
    return query
      .toLowerCase()
      .replace(/[?!.,]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Extract entities from query (amounts, categories, dates, percentages)
   */
  extractEntities(query: string): ExtractedEntities {
    const entities: ExtractedEntities = {};
    const lowerQuery = query.toLowerCase();

    // Extract amount (₹10,000 or 10000 or 10,000)
    const amountPatterns = [
      /₹\s*([\d,]+(?:\.\d+)?)/,
      /rs\.?\s*([\d,]+(?:\.\d+)?)/i,
      /rupees?\s*([\d,]+(?:\.\d+)?)/i,
      /([\d,]+(?:\.\d+)?)\s*(?:rupees?|rs\.?|₹)/i,
      /(?:afford|save|spend|cost|budget|purchase)\s*(?:of\s*)?([\d,]+(?:\.\d+)?)/i,
    ];
    
    for (const pattern of amountPatterns) {
      const match = query.match(pattern);
      if (match) {
        entities.amount = parseFloat(match[1].replace(/,/g, ''));
        break;
      }
    }

    // Extract percentage
    const percentMatch = query.match(/(\d+(?:\.\d+)?)\s*%/);
    if (percentMatch) {
      entities.percentage = parseFloat(percentMatch[1]);
    }

    // Extract number of months
    const monthsMatch = lowerQuery.match(/(?:next|coming)\s*(\d+)\s*months?/);
    if (monthsMatch) {
      entities.numberOfMonths = parseInt(monthsMatch[1]);
    } else if (lowerQuery.includes('quarter')) {
      entities.numberOfMonths = 3;
    }

    // Extract timeframe
    if (lowerQuery.includes('this month')) {
      entities.timeframe = 'this_month';
    } else if (lowerQuery.includes('last month') || lowerQuery.includes('previous month')) {
      entities.timeframe = 'last_month';
    } else if (lowerQuery.includes('next month')) {
      entities.timeframe = 'next_month';
    } else if (lowerQuery.includes('next quarter') || lowerQuery.includes('next 3 months')) {
      entities.timeframe = 'next_quarter';
    } else if (lowerQuery.includes('right now') || lowerQuery.includes('currently')) {
      entities.timeframe = 'now';
    }

    // Extract period descriptions
    const periodPatterns = [
      /(?:in|for|during)\s+(\w+\s+\d{4})/i, // "in January 2024"
      /(?:last|this|next)\s+(week|month|year|quarter)/i,
      /(?:past|last)\s+(\d+)\s+(days?|weeks?|months?)/i,
    ];
    
    for (const pattern of periodPatterns) {
      const match = query.match(pattern);
      if (match) {
        entities.period = match[0];
        break;
      }
    }

    // Extract category
    const categories = [
      'food', 'dining', 'groceries', 'transport', 'transportation',
      'shopping', 'entertainment', 'bills', 'utilities', 'healthcare',
      'education', 'rent', 'housing', 'subscriptions', 'travel',
    ];
    
    for (const category of categories) {
      if (lowerQuery.includes(category)) {
        entities.category = category;
        break;
      }
    }

    return entities;
  }

  /**
   * Calculate scores for all agents
   */
  private calculateAllAgentScores(query: string): AgentScore[] {
    return this.agents.map(agent => this.calculateAgentScore(query, agent));
  }

  /**
   * Check if a keyword matches using word boundaries (prevents false positives)
   * e.g., "unsaved" won't match "save"
   */
  private matchesWithWordBoundary(query: string, keyword: string): boolean {
    // Escape special regex characters in keyword
    const escapedKeyword = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`\\b${escapedKeyword}\\b`, 'i');
    return pattern.test(query);
  }

  /**
   * Detect if there's negation before a keyword
   * e.g., "I don't want to save" should not trigger savings intent
   */
  private hasNegationBefore(query: string, keyword: string): boolean {
    const negationPatterns = [
      new RegExp(`(?:don't|do not|cannot|can't|won't|will not|no|not|never|without)\\s+(?:\\w+\\s+){0,3}${keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i'),
      new RegExp(`(?:don't|do not|cannot|can't|won't|no|not|never)\\s+(?:want|need|wish|have)\\s+(?:to\\s+)?(?:\\w+\\s+){0,2}${keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i'),
    ];
    return negationPatterns.some(p => p.test(query));
  }

  /**
   * Calculate score for a single agent based on keyword matching
   * IMPROVED: Uses word boundaries and negation detection
   */
  calculateAgentScore(query: string, agent: AgentRole): AgentScore {
    let score = 0;
    const matchedKeywords: string[] = [];

    // Check weighted keywords with word boundary matching
    for (const [keyword, weight] of Object.entries(agent.keywordWeights)) {
      // Use word boundary matching for more accurate results
      if (this.matchesWithWordBoundary(query, keyword.toLowerCase())) {
        // Reduce score if negation is detected
        if (this.hasNegationBefore(query, keyword.toLowerCase())) {
          score += Math.round(weight * 0.2); // Heavily reduce score for negated keywords
        } else {
          score += weight;
        }
        matchedKeywords.push(keyword);
      }
    }

    // Check regular keywords with word boundary matching (lower weight)
    for (const keyword of agent.keywords) {
      if (!matchedKeywords.includes(keyword) && this.matchesWithWordBoundary(query, keyword.toLowerCase())) {
        // Check for negation
        if (this.hasNegationBefore(query, keyword.toLowerCase())) {
          score += 1; // Minimal score for negated keywords
        } else {
          score += 3;
        }
        matchedKeywords.push(keyword);
      }
    }

    // Bonus for multiple keyword matches (indicates stronger intent)
    if (matchedKeywords.length > 2) {
      score += matchedKeywords.length * 2;
    }

    // Calculate confidence (0-100)
    const maxPossibleScore = Object.values(agent.keywordWeights).reduce((a, b) => a + b, 0) || 50;
    const confidence = Math.min(100, Math.round((score / maxPossibleScore) * 100));

    return {
      agentId: agent.id,
      agentName: agent.name,
      score,
      matchedKeywords,
      confidence,
    };
  }

  /**
   * Detect intent types in the query
   */
  detectIntentTypes(query: string): string[] {
    const intents: string[] = [];
    const lowerQuery = query.toLowerCase();

    // Data query intent
    if (/(?:how much|total|spent|spending|breakdown|trend)/.test(lowerQuery)) {
      intents.push('data_query');
    }

    // Forecast intent
    if (/(?:forecast|predict|will spend|next month|future|expect)/.test(lowerQuery)) {
      intents.push('forecast');
    }

    // Savings intent
    if (/(?:save|saving|reduce|cut|opportunities)/.test(lowerQuery)) {
      intents.push('savings');
    }

    // Goal intent
    if (/(?:afford|goal|target|how long|reach|can i buy)/.test(lowerQuery)) {
      intents.push('goal');
    }

    // Scenario intent
    if (/(?:what if|what happens|if i|simulate|scenario)/.test(lowerQuery)) {
      intents.push('scenario');
    }

    // Advice intent
    if (/(?:advice|recommend|should i|help me|guidance)/.test(lowerQuery)) {
      intents.push('advice');
    }

    // Benchmark intent
    if (/(?:compare|benchmark|too much|average|reasonable|normal)/.test(lowerQuery)) {
      intents.push('benchmark');
    }

    // Plan intent
    if (/(?:plan|optimize|budget|weekly|action|strategy)/.test(lowerQuery)) {
      intents.push('plan');
    }

    // Investment intent
    if (/(?:invest|investment|sip|mutual fund|portfolio|allocation|equity|debt fund|gold etf|returns|nifty|index fund|wealth building|retirement corpus|where should i invest|grow my money)/.test(lowerQuery)) {
      intents.push('investment');
    }

    // Subscription intent
    if (/(?:subscription|subscriptions|recurring|emi|auto-debit|autodebit|monthly charge|bill payment|renewal|cancel.*subscription|my.*subscriptions|streaming service|membership fee|netflix|spotify|amazon prime|hotstar|youtube premium)/.test(lowerQuery)) {
      intents.push('subscription');
    }

    // Anomaly / Fraud detection intent
    if (/(?:unusual|suspicious|anomaly|fraud|unexpected charge|weird transaction|strange|unfamiliar|what is this charge|duplicate charge|wrong charge)/.test(lowerQuery)) {
      intents.push('anomaly');
    }

    // Debt intent
    if (/(?:debt|loan|emi|credit card balance|payoff|pay off|snowball|avalanche|interest rate|minimum payment|debt free|mortgage|student loan|personal loan)/.test(lowerQuery)) {
      intents.push('debt');
    }

    // Income intent
    if (/(?:income|salary|paycheck|freelance|invoice|earning|payment received|deposit|when.*paid|income source|cash flow|low balance)/.test(lowerQuery)) {
      intents.push('income');
    }

    // Emotional coaching intent
    if (/(?:anxious|stressed|worried|overwhelmed|scared|frustrated|guilty|happy|proud|motivated|feel|feeling|emotion|support|encourage|celebrate|discouraged|hopeless)/.test(lowerQuery)) {
      intents.push('coaching');
    }

    // Education intent
    if (/(?:learn|teach|explain|what is|how does|quiz|lesson|education|financial literacy|credit score|compound interest|emergency fund|50.30.20|budgeting rule|tax planning)/.test(lowerQuery)) {
      intents.push('education');
    }

    // Expense tracking intent (two-way conversational flow)
    if (/(?:add expense|log expense|record expense|spent|paid|bought|food\s*=|transport\s*=|lunch\s+\d|dinner\s+\d|breakfast\s+\d|coffee\s+\d|uber\s+\d|auto\s+\d|metro\s+\d|\d+\s+on\s+|₹\d+|rs\.?\s*\d+|today'?s?\s*expense|log\s+\d|save\s+expense)/.test(lowerQuery)) {
      intents.push('expense_tracking');
    }

    // If no intent detected, mark as general
    if (intents.length === 0) {
      intents.push('general');
    }

    return intents;
  }

  /**
   * Get detailed explanation of classification
   */
  explainClassification(result: ClassifiedIntent): string {
    let explanation = `## Intent Classification\n\n`;
    explanation += `**Query:** "${result.rawQuery}"\n\n`;
    explanation += `**Primary Agent:** ${result.primaryAgentName} (${result.confidence}% confidence)\n`;
    
    if (result.alternativeAgents.length > 0) {
      explanation += `**Alternative Agents:**\n`;
      for (const alt of result.alternativeAgents.slice(0, 3)) {
        explanation += `- ${alt.agentName}: ${alt.confidence}% (matched: ${alt.matchedKeywords.join(', ')})\n`;
      }
    }

    explanation += `\n**Detected Intents:** ${result.detectedIntents.join(', ')}\n`;
    
    if (Object.keys(result.extractedEntities).length > 0) {
      explanation += `\n**Extracted Entities:**\n`;
      for (const [key, value] of Object.entries(result.extractedEntities)) {
        if (value !== undefined) {
          explanation += `- ${key}: ${value}\n`;
        }
      }
    }

    return explanation;
  }

  /**
   * Suggest follow-up questions based on classification
   */
  suggestFollowUps(result: ClassifiedIntent): string[] {
    const suggestions: string[] = [];
    const agent = AGENT_ROLES.find(a => a.id === result.primaryAgent);

    if (agent && agent.exampleQueries.length > 0) {
      // Add related queries from the same agent
      suggestions.push(...agent.exampleQueries.slice(0, 2));
    }

    // Add suggestions from alternative agents
    for (const alt of result.alternativeAgents.slice(0, 2)) {
      const altAgent = AGENT_ROLES.find(a => a.id === alt.agentId);
      if (altAgent && altAgent.exampleQueries.length > 0) {
        suggestions.push(altAgent.exampleQueries[0]);
      }
    }

    return suggestions.slice(0, 4);
  }
}

// =============================================================================
// SINGLETON EXPORT
// =============================================================================

export const intentClassifier = new IntentClassifier();
