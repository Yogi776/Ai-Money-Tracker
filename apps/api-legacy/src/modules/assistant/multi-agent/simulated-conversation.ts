/**
 * Simulated Multi-Agent Conversation
 * Demonstrates end-to-end flow with internal agent messages
 * 
 * Scenario: User asks about subscription cleanup
 * Shows 6 turns with all inter-agent communication
 */

import {
  MessageEnvelope,
  MessageContext,
  AgentId,
  createMessageEnvelope,
  generateMessageId,
  generateTraceId,
} from './message-envelope.schema.js';

// =============================================================================
// SIMULATED CONVERSATION DATA
// =============================================================================

const SIMULATED_TRANSACTIONS = [
  { id: 't1', amount: -499, description: 'Netflix India', date: '2025-12-01', category: 'Entertainment', type: 'debit' as const },
  { id: 't2', amount: -499, description: 'Netflix India', date: '2025-11-01', category: 'Entertainment', type: 'debit' as const },
  { id: 't3', amount: -499, description: 'Netflix India', date: '2025-10-01', category: 'Entertainment', type: 'debit' as const },
  { id: 't4', amount: -199, description: 'Spotify Premium', date: '2025-12-05', category: 'Entertainment', type: 'debit' as const },
  { id: 't5', amount: -199, description: 'Spotify Premium', date: '2025-11-05', category: 'Entertainment', type: 'debit' as const },
  { id: 't6', amount: -199, description: 'Spotify Premium', date: '2025-10-05', category: 'Entertainment', type: 'debit' as const },
  { id: 't7', amount: -1499, description: 'Amazon Prime Annual', date: '2025-06-15', category: 'Entertainment', type: 'debit' as const },
  { id: 't8', amount: -299, description: 'Hotstar VIP', date: '2025-12-10', category: 'Entertainment', type: 'debit' as const },
  { id: 't9', amount: -299, description: 'Hotstar VIP', date: '2025-11-10', category: 'Entertainment', type: 'debit' as const },
  { id: 't10', amount: -599, description: 'Gym Membership', date: '2025-12-01', category: 'Health', type: 'debit' as const },
  { id: 't11', amount: -599, description: 'Gym Membership', date: '2025-11-01', category: 'Health', type: 'debit' as const },
  { id: 't12', amount: -599, description: 'Gym Membership', date: '2025-10-01', category: 'Health', type: 'debit' as const },
];

// =============================================================================
// SIMULATED CONVERSATION
// =============================================================================

export interface SimulatedTurn {
  turnNumber: number;
  description: string;
  userMessage?: string;
  internalMessages: MessageEnvelope[];
  finalUserOutput: string;
}

/**
 * Generate a complete simulated conversation with all internal messages
 */
export function generateSimulatedConversation(): SimulatedTurn[] {
  const traceId = generateTraceId();
  const baseContext: MessageContext = {
    userState: {
      userId: 'user_123',
      sessionId: 'session_456',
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
    traceId,
  };

  return [
    // TURN 1: User asks about subscription cleanup
    generateTurn1(baseContext),
    
    // TURN 2: Admin routes to SubscriptionDetector
    generateTurn2(baseContext),
    
    // TURN 3: SubscriptionDetector asks for missing data
    generateTurn3(baseContext),
    
    // TURN 4: Admin asks user in Hinglish
    generateTurn4(baseContext),
    
    // TURN 5: User replies and domain processes
    generateTurn5(baseContext),
    
    // TURN 6: Final output with quality and compliance checks
    generateTurn6(baseContext),
  ];
}

// =============================================================================
// TURN 1: User Initial Query
// =============================================================================

function generateTurn1(baseContext: MessageContext): SimulatedTurn {
  const context = updateContext(baseContext, 1);
  
  // User message arrives
  const userInput = createMessageEnvelope(
    'user',
    'admin_orchestrator',
    'user_response',
    { text: 'Mera paisa subscription mein ja raha hai, help karo cleanup mein' },
    context,
    { language: 'Hinglish', tone: 'friendly', maxQuestions: 2, requireDisclaimer: false, privacyMode: false }
  );

  return {
    turnNumber: 1,
    description: 'User asks about subscription cleanup in Hinglish',
    userMessage: 'Mera paisa subscription mein ja raha hai, help karo cleanup mein',
    internalMessages: [userInput],
    finalUserOutput: '(Processing...)',
  };
}

// =============================================================================
// TURN 2: Admin Routes to SubscriptionDetector
// =============================================================================

function generateTurn2(baseContext: MessageContext): SimulatedTurn {
  const context = updateContext(baseContext, 2);
  
  // Admin analyzes and routes
  const routingAnalysis = createMessageEnvelope(
    'admin_orchestrator',
    'subscription_detector',
    'request',
    {
      taskType: 'detect_subscriptions',
      taskDescription: 'User asked: "Mera paisa subscription mein ja raha hai, help karo cleanup mein"',
      requiredOutputs: ['recurring_payments', 'savings_opportunities', 'user_questions'],
      inputData: {
        userMessage: 'Mera paisa subscription mein ja raha hai, help karo cleanup mein',
        // Note: transactions not provided yet
      },
    },
    context,
    {
      language: 'Hinglish',
      fallbackLanguage: 'English',
      tone: 'friendly',
      maxQuestions: 2,
      requireDisclaimer: false,
      privacyMode: false,
    }
  );

  return {
    turnNumber: 2,
    description: 'Admin Orchestrator routes query to SubscriptionDetector',
    internalMessages: [routingAnalysis],
    finalUserOutput: '(Routing to SubscriptionDetector...)',
  };
}

// =============================================================================
// TURN 3: SubscriptionDetector Asks for Data
// =============================================================================

function generateTurn3(baseContext: MessageContext): SimulatedTurn {
  const context = updateContext(baseContext, 3);
  
  // SubscriptionDetector needs transaction data
  const clarificationRequest = createMessageEnvelope(
    'subscription_detector',
    'admin_orchestrator',
    'clarification',
    {
      missingFields: ['transactions'],
      reason: 'Need transaction history to detect subscriptions',
      suggestedQuestions: [
        {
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
        },
      ],
      canProceedWithDefaults: false,
    },
    context,
    { language: 'Hinglish', tone: 'friendly', maxQuestions: 2, requireDisclaimer: false, privacyMode: false }
  );

  return {
    turnNumber: 3,
    description: 'SubscriptionDetector requests transaction data from Admin',
    internalMessages: [clarificationRequest],
    finalUserOutput: '(SubscriptionDetector needs more data...)',
  };
}

// =============================================================================
// TURN 4: Admin Asks User in Hinglish
// =============================================================================

function generateTurn4(baseContext: MessageContext): SimulatedTurn {
  const context = updateContext(baseContext, 4);
  context.conversationSummary.pendingClarifications = ['transactions'];
  
  // Admin converts clarification to user question
  const userQuestion = createMessageEnvelope(
    'admin_orchestrator',
    'user',
    'user_question',
    {
      userMessage: 'Subscriptions detect karne ke liye aapke transactions dekhne padenge. Last 6 months analyze kar sakte hain? 🔍\n(Can I analyze your last 6 months of transactions to find subscriptions?)',
      questions: [
        {
          questionId: 'q_transactions',
          targetField: 'transactions',
          text: 'Can I analyze your last 6 months of transactions?',
          alternatives: ['Last 6 months transactions dekh sakta hoon?'],
          rephrases: {
            simple: 'Check transactions?',
            friendly: 'Let me find those subscriptions! 🔍',
            formal: 'Permission to analyze transactions.',
          },
        },
      ],
    },
    context,
    { language: 'Hinglish', fallbackLanguage: 'English', tone: 'friendly', maxQuestions: 2, requireDisclaimer: false, privacyMode: false }
  );

  // Quality check on the question
  const qualityCheck = createMessageEnvelope(
    'admin_orchestrator',
    'quality_gate',
    'critique',
    {
      contentToReview: 'Subscriptions detect karne ke liye aapke transactions dekhne padenge. Last 6 months analyze kar sakte hain? 🔍\n(Can I analyze your last 6 months of transactions to find subscriptions?)',
    },
    context,
    { language: 'Hinglish', tone: 'friendly', maxQuestions: 2, requireDisclaimer: false, privacyMode: false }
  );

  const qualityResponse = createMessageEnvelope(
    'quality_gate',
    'admin_orchestrator',
    'response',
    {
      originalMessage: 'Subscriptions detect karne ke liye aapke transactions dekhne padenge. Last 6 months analyze kar sakte hain? 🔍\n(Can I analyze your last 6 months of transactions to find subscriptions?)',
      issues: [],
      overallScore: 85,
      passesQualityBar: true,
      suggestedRevisions: [],
    },
    context,
    { language: 'Hinglish', tone: 'friendly', maxQuestions: 2, requireDisclaimer: false, privacyMode: false }
  );

  return {
    turnNumber: 4,
    description: 'Admin asks user for permission in Hinglish (with English fallback)',
    internalMessages: [userQuestion, qualityCheck, qualityResponse],
    finalUserOutput: 'Subscriptions detect karne ke liye aapke transactions dekhne padenge. Last 6 months analyze kar sakte hain? 🔍\n(Can I analyze your last 6 months of transactions to find subscriptions?)',
  };
}

// =============================================================================
// TURN 5: User Replies, Domain Processes
// =============================================================================

function generateTurn5(baseContext: MessageContext): SimulatedTurn {
  const context = updateContext(baseContext, 5);
  context.userState.knownFields = { transactions_permission: true };
  
  // User grants permission
  const userReply = createMessageEnvelope(
    'user',
    'admin_orchestrator',
    'user_response',
    { text: 'Haan, dekh lo' },
    context,
    { language: 'Hinglish', tone: 'friendly', maxQuestions: 2, requireDisclaimer: false, privacyMode: false }
  );

  // Admin sends transactions to SubscriptionDetector
  const analysisRequest = createMessageEnvelope(
    'admin_orchestrator',
    'subscription_detector',
    'request',
    {
      taskType: 'detect_subscriptions',
      taskDescription: 'Analyze transactions for recurring payments',
      requiredOutputs: ['recurring_payments', 'savings_opportunities', 'user_questions'],
      inputData: {
        transactions: SIMULATED_TRANSACTIONS,
        months: 6,
      },
    },
    context,
    { language: 'Hinglish', fallbackLanguage: 'English', tone: 'friendly', maxQuestions: 2, requireDisclaimer: false, privacyMode: false }
  );

  // SubscriptionDetector returns results
  const analysisResponse = createMessageEnvelope(
    'subscription_detector',
    'admin_orchestrator',
    'response',
    {
      taskType: 'detect_subscriptions',
      success: true,
      results: {
        recurringPayments: [
          { id: 'sub_netflix', merchantName: 'Netflix India', amount: 499, cadence: 'monthly', confidence: 95, category: 'Entertainment' },
          { id: 'sub_spotify', merchantName: 'Spotify Premium', amount: 199, cadence: 'monthly', confidence: 92, category: 'Entertainment' },
          { id: 'sub_hotstar', merchantName: 'Hotstar VIP', amount: 299, cadence: 'monthly', confidence: 90, category: 'Entertainment' },
          { id: 'sub_gym', merchantName: 'Gym Membership', amount: 599, cadence: 'monthly', confidence: 88, category: 'Health' },
        ],
        totalMonthlyRecurring: 1596,
        savingsOpportunities: [
          { subscriptionId: 'sub_streaming', merchantName: 'Multiple streaming services', monthlyAmount: 997, reason: 'You have 3 streaming subscriptions - consider keeping only the ones you use', potentialSavings: 498, confidence: 75 },
        ],
        anomalies: [],
        categoryBreakdown: { Entertainment: 997, Health: 599 },
        summary: 'Found 4 recurring payments totaling ₹1,596/month. Potential savings: ₹498/month.',
        recommendations: [
          'Review your streaming subscriptions - you have Netflix, Spotify, and Hotstar',
          'Consider keeping only the services you use regularly',
          'Your gym membership looks active - great job staying fit! 💪',
        ],
      },
      confidence: 90,
      suggestedUserQuestions: [
        {
          questionId: 'q_netflix',
          targetField: 'netflix_usage',
          text: 'You\'re paying ₹499/month for Netflix. When did you last use it?',
          alternatives: ['Netflix ke liye ₹499/month de rahe ho. Last time kab dekha?'],
          rephrases: {
            simple: 'Still using Netflix?',
            friendly: 'Netflix active hai? Last time kab dekha? 📺',
            formal: 'Please confirm Netflix usage status.',
          },
        },
      ],
      needsClarification: false,
    },
    context,
    { language: 'Hinglish', tone: 'friendly', maxQuestions: 2, requireDisclaimer: false, privacyMode: false }
  );

  return {
    turnNumber: 5,
    description: 'User grants permission, SubscriptionDetector analyzes and returns results',
    userMessage: 'Haan, dekh lo',
    internalMessages: [userReply, analysisRequest, analysisResponse],
    finalUserOutput: '(Processing subscription analysis...)',
  };
}

// =============================================================================
// TURN 6: Final Output with Quality & Compliance
// =============================================================================

function generateTurn6(baseContext: MessageContext): SimulatedTurn {
  const context = updateContext(baseContext, 6);
  
  // Admin prepares draft response
  const draftResponse = `Maine aapke transactions dekhe! 📊

**4 subscriptions mili, total ₹1,596/month:**
• Netflix: ₹499/month
• Spotify: ₹199/month
• Hotstar: ₹299/month
• Gym: ₹599/month

**₹498/month bacha sakte ho!** 💰
3 streaming services hain - kya sab use karte ho?

Netflix ke liye ₹499/month de rahe ho. Last time kab dekha? 📺
(You're paying ₹499/month for Netflix. When did you last watch?)`;

  // Quality check
  const qualityRequest = createMessageEnvelope(
    'admin_orchestrator',
    'quality_gate',
    'critique',
    { contentToReview: draftResponse },
    context,
    { language: 'Hinglish', tone: 'friendly', maxQuestions: 2, requireDisclaimer: false, privacyMode: false }
  );

  const qualityResponse = createMessageEnvelope(
    'quality_gate',
    'admin_orchestrator',
    'response',
    {
      originalMessage: draftResponse,
      issues: [],
      overallScore: 88,
      passesQualityBar: true,
      suggestedRevisions: [],
    },
    context,
    { language: 'Hinglish', tone: 'friendly', maxQuestions: 2, requireDisclaimer: false, privacyMode: false }
  );

  // Compliance check (not strictly needed for subscriptions, but good practice)
  const complianceRequest = createMessageEnvelope(
    'admin_orchestrator',
    'compliance_guard',
    'compliance_check',
    { contentToReview: draftResponse, domain: 'general' },
    context,
    { language: 'Hinglish', tone: 'friendly', maxQuestions: 2, requireDisclaimer: false, privacyMode: false }
  );

  const complianceResponse = createMessageEnvelope(
    'compliance_guard',
    'admin_orchestrator',
    'response',
    {
      contentToReview: draftResponse,
      domain: 'general',
      violations: [],
      requiredDisclaimers: [],
      approved: true,
    },
    context,
    { language: 'Hinglish', tone: 'friendly', maxQuestions: 2, requireDisclaimer: false, privacyMode: false }
  );

  // Final output
  const finalOutput = createMessageEnvelope(
    'admin_orchestrator',
    'user',
    'final_output',
    {
      userMessage: draftResponse,
      alternativeMessage: `I found 4 subscriptions totaling ₹1,596/month:\n• Netflix: ₹499\n• Spotify: ₹199\n• Hotstar: ₹299\n• Gym: ₹599\n\nPotential savings: ₹498/month by reviewing your streaming services.\n\nWhen did you last use Netflix?`,
      suggestions: ['Review streaming services', 'Cancel unused subscriptions', 'Set renewal reminders'],
    },
    context,
    { language: 'Hinglish', tone: 'friendly', maxQuestions: 2, requireDisclaimer: false, privacyMode: false }
  );

  return {
    turnNumber: 6,
    description: 'Admin finalizes response with QualityGate and ComplianceGuard checks',
    internalMessages: [qualityRequest, qualityResponse, complianceRequest, complianceResponse, finalOutput],
    finalUserOutput: draftResponse,
  };
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function updateContext(base: MessageContext, turn: number): MessageContext {
  return {
    ...base,
    userState: {
      ...base.userState,
      conversationTurn: turn,
      questionsAskedThisTurn: 0,
    },
    conversationSummary: {
      ...base.conversationSummary,
      currentStage: turn <= 2 ? 'data_collection' : turn <= 4 ? 'analysis' : 'insight_delivery',
    },
    timestamp: new Date().toISOString(),
  };
}

// =============================================================================
// PRINT CONVERSATION
// =============================================================================

export function printSimulatedConversation(): void {
  const conversation = generateSimulatedConversation();
  
  console.log('\n' + '='.repeat(80));
  console.log('SIMULATED MULTI-AGENT CONVERSATION');
  console.log('='.repeat(80));
  
  for (const turn of conversation) {
    console.log(`\n${'─'.repeat(80)}`);
    console.log(`TURN ${turn.turnNumber}: ${turn.description}`);
    console.log('─'.repeat(80));
    
    if (turn.userMessage) {
      console.log(`\n👤 USER: "${turn.userMessage}"`);
    }
    
    console.log(`\n📨 INTERNAL MESSAGES (${turn.internalMessages.length}):`);
    for (const msg of turn.internalMessages) {
      console.log(`\n  [${msg.sender} → ${msg.recipient}] ${msg.messageType}`);
      console.log(`  ${JSON.stringify(msg.payload, null, 2).split('\n').map(l => '    ' + l).join('\n')}`);
    }
    
    console.log(`\n💬 FINAL OUTPUT TO USER:\n${turn.finalUserOutput}`);
  }
  
  console.log('\n' + '='.repeat(80));
  console.log('END OF CONVERSATION');
  console.log('='.repeat(80) + '\n');
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  printSimulatedConversation();
}
