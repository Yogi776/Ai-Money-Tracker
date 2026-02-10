/**
 * Multi-Agent Message Bus
 * Handles routing, delivery, and tracking of inter-agent messages
 */

import { logger } from '../../../utils/logger.js';
import {
  MessageEnvelope,
  AgentId,
  MessageType,
  MessageContext,
  MessageConstraints,
  generateTraceId,
  validateMessageEnvelope,
} from './message-envelope.schema.js';

// =============================================================================
// TYPES
// =============================================================================

/**
 * Agent handler function type
 */
export type AgentHandler = (message: MessageEnvelope) => Promise<MessageEnvelope | null>;

/**
 * Message subscription
 */
interface Subscription {
  agentId: AgentId;
  handler: AgentHandler;
  messageTypes?: MessageType[];
}

/**
 * Message trace for debugging
 */
interface MessageTrace {
  traceId: string;
  messages: MessageEnvelope[];
  startTime: string;
  endTime?: string;
  status: 'pending' | 'completed' | 'failed' | 'timeout';
}

/**
 * Routing decision
 */
export interface RoutingDecision {
  targetAgent: AgentId;
  confidence: number;
  reason: string;
  fallbackAgent?: AgentId;
  requiredConstraints?: Partial<MessageConstraints>;
}

// =============================================================================
// ROUTING POLICY
// =============================================================================

/**
 * Routing rules configuration
 */
export const ROUTING_POLICY = {
  // Intent to agent mapping with confidence thresholds
  intentRouting: {
    subscription_detection: {
      primaryAgent: 'subscription_detector' as AgentId,
      minConfidence: 0.6,
      fallbackAgent: 'budget_coach' as AgentId,
      keywords: ['subscription', 'recurring', 'netflix', 'spotify', 'emi', 'bill', 'renewal'],
    },
    budget_planning: {
      primaryAgent: 'budget_coach' as AgentId,
      minConfidence: 0.6,
      fallbackAgent: 'goal_planner' as AgentId,
      keywords: ['budget', 'spending', 'limit', 'plan', 'save', 'reduce'],
    },
    goal_tracking: {
      primaryAgent: 'goal_planner' as AgentId,
      minConfidence: 0.6,
      fallbackAgent: 'budget_coach' as AgentId,
      keywords: ['goal', 'target', 'save for', 'afford', 'milestone', 'achieve'],
    },
    investment_advice: {
      primaryAgent: 'investment_advisor' as AgentId,
      minConfidence: 0.7,  // Higher threshold for investment
      fallbackAgent: 'budget_coach' as AgentId,
      keywords: ['invest', 'sip', 'mutual fund', 'returns', 'portfolio', 'equity', 'debt'],
      requiresCompliance: true,
    },
    debt_management: {
      primaryAgent: 'debt_manager' as AgentId,
      minConfidence: 0.6,
      fallbackAgent: 'budget_coach' as AgentId,
      keywords: ['loan', 'emi', 'debt', 'credit', 'payoff', 'interest'],
    },
  },

  // Quality check thresholds
  qualityThresholds: {
    minScore: 70,
    maxQuestionsPerTurn: 2,
    maxResponseWords: 200,
    requireClarityCheck: true,
  },

  // Compliance requirements by domain
  complianceRequirements: {
    investment: {
      requiresDisclaimer: true,
      blockedClaims: ['guaranteed returns', 'risk-free', 'best fund'],
      requiredPhrases: ['not financial advice', 'consult advisor'],
    },
    credit: {
      requiresDisclaimer: true,
      blockedClaims: ['instant approval', 'guaranteed loan'],
      requiredPhrases: ['terms and conditions apply'],
    },
  },

  // Confidence thresholds
  confidenceThresholds: {
    high: 0.8,      // Route directly without fallback consideration
    medium: 0.6,    // Route with fallback ready
    low: 0.4,       // Ask for clarification first
    uncertain: 0.2, // Show help menu
  },
} as const;

// =============================================================================
// MESSAGE BUS CLASS
// =============================================================================

/**
 * Central message bus for inter-agent communication
 */
export class MessageBus {
  private subscriptions: Map<AgentId, Subscription> = new Map();
  private messageTraces: Map<string, MessageTrace> = new Map();
  private pendingResponses: Map<string, {
    resolve: (msg: MessageEnvelope) => void;
    reject: (error: Error) => void;
    timeout: NodeJS.Timeout;
  }> = new Map();

  constructor() {
    // Cleanup old traces periodically
    setInterval(() => this.cleanupOldTraces(), 60000);
  }

  // ---------------------------------------------------------------------------
  // SUBSCRIPTION MANAGEMENT
  // ---------------------------------------------------------------------------

  /**
   * Register an agent handler
   */
  subscribe(agentId: AgentId, handler: AgentHandler, messageTypes?: MessageType[]): void {
    this.subscriptions.set(agentId, { agentId, handler, messageTypes });
    logger.debug(`Agent ${agentId} subscribed to message bus`);
  }

  /**
   * Unregister an agent handler
   */
  unsubscribe(agentId: AgentId): void {
    this.subscriptions.delete(agentId);
    logger.debug(`Agent ${agentId} unsubscribed from message bus`);
  }

  // ---------------------------------------------------------------------------
  // MESSAGE DELIVERY
  // ---------------------------------------------------------------------------

  /**
   * Send a message to an agent
   */
  async send(message: MessageEnvelope): Promise<MessageEnvelope | null> {
    if (!validateMessageEnvelope(message)) {
      throw new Error('Invalid message envelope');
    }

    // Track message in trace
    this.trackMessage(message);

    const subscription = this.subscriptions.get(message.recipient);
    if (!subscription) {
      logger.error(`No handler registered for agent: ${message.recipient}`);
      return null;
    }

    // Check if handler accepts this message type
    if (subscription.messageTypes && !subscription.messageTypes.includes(message.messageType)) {
      logger.warn(`Agent ${message.recipient} does not handle message type: ${message.messageType}`);
      return null;
    }

    try {
      const startTime = Date.now();
      const response = await subscription.handler(message);
      
      if (response) {
        response.metadata = {
          ...response.metadata,
          processingTimeMs: Date.now() - startTime,
        };
        this.trackMessage(response);
      }

      return response;
    } catch (error) {
      logger.error({ err: error }, `Error processing message for agent ${message.recipient}`);
      throw error;
    }
  }

  /**
   * Send a message and wait for response
   */
  async sendAndWait(
    message: MessageEnvelope,
    timeoutMs: number = 30000
  ): Promise<MessageEnvelope> {
    return new Promise(async (resolve, reject) => {
      // Set up timeout
      const timeout = setTimeout(() => {
        this.pendingResponses.delete(message.messageId);
        reject(new Error(`Response timeout for message ${message.messageId}`));
      }, timeoutMs);

      // Store pending response handler
      this.pendingResponses.set(message.messageId, { resolve, reject, timeout });

      try {
        const response = await this.send(message);
        clearTimeout(timeout);
        this.pendingResponses.delete(message.messageId);
        
        if (response) {
          resolve(response);
        } else {
          reject(new Error('No response received'));
        }
      } catch (error) {
        clearTimeout(timeout);
        this.pendingResponses.delete(message.messageId);
        reject(error);
      }
    });
  }

  /**
   * Broadcast a message to multiple agents
   */
  async broadcast(
    message: Omit<MessageEnvelope, 'recipient'>,
    recipients: AgentId[]
  ): Promise<Map<AgentId, MessageEnvelope | null>> {
    const results = new Map<AgentId, MessageEnvelope | null>();
    
    await Promise.all(
      recipients.map(async (recipient) => {
        const fullMessage = { ...message, recipient } as MessageEnvelope;
        const response = await this.send(fullMessage);
        results.set(recipient, response);
      })
    );

    return results;
  }

  // ---------------------------------------------------------------------------
  // ROUTING
  // ---------------------------------------------------------------------------

  /**
   * Determine which agent should handle a query
   */
  routeQuery(query: string, _context: MessageContext): RoutingDecision {
    const lowerQuery = query.toLowerCase();
    let bestMatch: RoutingDecision | null = null;
    let highestScore = 0;

    for (const [intent, config] of Object.entries(ROUTING_POLICY.intentRouting)) {
      const score = this.calculateIntentScore(lowerQuery, config.keywords);
      
      if (score > highestScore && score >= config.minConfidence) {
        highestScore = score;
        bestMatch = {
          targetAgent: config.primaryAgent,
          confidence: score,
          reason: `Matched intent: ${intent}`,
          fallbackAgent: config.fallbackAgent,
          requiredConstraints: (config as any).requiresCompliance ? {
            requireDisclaimer: true,
          } : undefined,
        };
      }
    }

    // Default to budget_coach if no strong match
    if (!bestMatch || highestScore < ROUTING_POLICY.confidenceThresholds.low) {
      return {
        targetAgent: 'budget_coach',
        confidence: 0.3,
        reason: 'No strong intent match, defaulting to budget coach',
        fallbackAgent: 'admin_orchestrator',
      };
    }

    return bestMatch;
  }

  /**
   * Calculate intent score based on keyword matching
   */
  private calculateIntentScore(query: string, keywords: readonly string[]): number {
    let matchCount = 0;
    let totalWeight = 0;

    for (const keyword of keywords) {
      if (query.includes(keyword)) {
        matchCount++;
        // Longer keywords get more weight
        totalWeight += keyword.length / 5;
      }
    }

    if (matchCount === 0) return 0;
    
    // Normalize score between 0 and 1
    return Math.min(1, (matchCount / keywords.length) * 0.5 + (totalWeight / keywords.length) * 0.5);
  }

  // ---------------------------------------------------------------------------
  // TRACING
  // ---------------------------------------------------------------------------

  /**
   * Track a message in the trace
   */
  private trackMessage(message: MessageEnvelope): void {
    const traceId = message.context.traceId;
    
    if (!this.messageTraces.has(traceId)) {
      this.messageTraces.set(traceId, {
        traceId,
        messages: [],
        startTime: message.timestamp,
        status: 'pending',
      });
    }

    const trace = this.messageTraces.get(traceId)!;
    trace.messages.push(message);
  }

  /**
   * Get trace for a conversation
   */
  getTrace(traceId: string): MessageTrace | undefined {
    return this.messageTraces.get(traceId);
  }

  /**
   * Complete a trace
   */
  completeTrace(traceId: string, status: 'completed' | 'failed' = 'completed'): void {
    const trace = this.messageTraces.get(traceId);
    if (trace) {
      trace.endTime = new Date().toISOString();
      trace.status = status;
    }
  }

  /**
   * Clean up old traces
   */
  private cleanupOldTraces(): void {
    const cutoff = Date.now() - 3600000; // 1 hour
    
    for (const [traceId, trace] of this.messageTraces) {
      if (new Date(trace.startTime).getTime() < cutoff) {
        this.messageTraces.delete(traceId);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // UTILITIES
  // ---------------------------------------------------------------------------

  /**
   * Create a new conversation context
   */
  createContext(userId: string, sessionId: string): MessageContext {
    return {
      userState: {
        userId,
        sessionId,
        knownFields: {},
        missingFields: [],
        conversationTurn: 0,
        questionsAskedThisTurn: 0,
      },
      conversationSummary: {
        intentSummary: '',
        currentStage: 'onboarding',
        previousAgents: [],
        keyTopics: [],
        pendingClarifications: [],
        lastUserMessage: '',
      },
      timestamp: new Date().toISOString(),
      traceId: generateTraceId(),
    };
  }

  /**
   * Update context with user message
   */
  updateContextWithUserMessage(
    context: MessageContext,
    message: string,
    detectedLanguage?: string
  ): MessageContext {
    return {
      ...context,
      userState: {
        ...context.userState,
        detectedLanguage: detectedLanguage as any,
        conversationTurn: context.userState.conversationTurn + 1,
        questionsAskedThisTurn: 0,
      },
      conversationSummary: {
        ...context.conversationSummary,
        lastUserMessage: message,
      },
      timestamp: new Date().toISOString(),
    };
  }
}

// Singleton instance
export const messageBus = new MessageBus();
