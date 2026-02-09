/**
 * Multi-Agent Message Envelope Schema
 * Defines structured JSON communication protocol between agents
 */

// =============================================================================
// MESSAGE TYPES
// =============================================================================

/**
 * Types of messages that can be exchanged between agents
 */
export type MessageType = 
  | 'request'           // Task assignment from Admin to Domain agent
  | 'response'          // Domain agent returning results
  | 'critique'          // QualityGate feedback on proposed output
  | 'clarification'     // Domain agent asking Admin for missing data
  | 'revision'          // Admin requesting changes from Domain agent
  | 'compliance_check'  // ComplianceGuard review request/response
  | 'tool_call_request' // Request to execute external tool
  | 'tool_call_result'  // Result from tool execution
  | 'user_question'     // Generated question for the user
  | 'user_response'     // User's response to a question
  | 'final_output';     // Final user-facing message

/**
 * Agent identifiers
 */
export type AgentId = 
  | 'admin_orchestrator'
  | 'subscription_detector'
  | 'budget_coach'
  | 'goal_planner'
  | 'investment_advisor'
  | 'debt_manager'
  | 'quality_gate'
  | 'compliance_guard'
  | 'user';  // Represents the end user

/**
 * Priority levels for messages
 */
export type MessagePriority = 'low' | 'normal' | 'high' | 'critical';

/**
 * Language preferences
 */
export type LanguagePreference = 
  | 'English'
  | 'Hindi'
  | 'Hinglish'
  | 'Marathi'
  | 'Tamil'
  | 'Telugu'
  | 'Kannada'
  | 'Bengali'
  | 'Gujarati';

/**
 * Tone settings for responses
 */
export type ToneSetting = 
  | 'formal'
  | 'friendly'
  | 'simple'
  | 'professional'
  | 'empathetic';

// =============================================================================
// CONTEXT TYPES
// =============================================================================

/**
 * User state context
 */
export interface UserState {
  userId: string;
  sessionId: string;
  preferredLanguage?: LanguagePreference;
  detectedLanguage?: LanguagePreference;
  riskTolerance?: 'low' | 'medium' | 'high';
  ageBand?: '18-25' | '26-35' | '36-45' | '46-55' | '55+';
  incomeRange?: string;
  knownFields: Record<string, unknown>;
  missingFields: string[];
  conversationTurn: number;
  questionsAskedThisTurn: number;
}

/**
 * Conversation summary
 */
export interface ConversationSummary {
  intentSummary: string;
  currentStage: 'onboarding' | 'data_collection' | 'analysis' | 'insight_delivery' | 'action' | 'follow_up';
  previousAgents: AgentId[];
  keyTopics: string[];
  pendingClarifications: string[];
  lastUserMessage: string;
  lastAgentResponse?: string;
}

/**
 * Full context passed with messages
 */
export interface MessageContext {
  userState: UserState;
  conversationSummary: ConversationSummary;
  timestamp: string;
  traceId: string;
  parentMessageId?: string;
}

// =============================================================================
// CONSTRAINTS
// =============================================================================

/**
 * Constraints for agent behavior
 */
export interface MessageConstraints {
  /** Language to use in user-facing content */
  language: LanguagePreference;
  /** Fallback language if primary not suitable */
  fallbackLanguage?: LanguagePreference;
  /** Tone for communication */
  tone: ToneSetting;
  /** Maximum questions to ask user (1-2 recommended) */
  maxQuestions: number;
  /** Maximum words in user-facing response */
  maxResponseWords?: number;
  /** Whether disclaimers are required */
  requireDisclaimer: boolean;
  /** Specific disclaimers to include */
  requiredDisclaimers?: string[];
  /** Topics to avoid */
  avoidTopics?: string[];
  /** Privacy mode - avoid specific names/amounts */
  privacyMode: boolean;
  /** Custom constraints */
  custom?: Record<string, unknown>;
}

// =============================================================================
// PAYLOAD TYPES
// =============================================================================

/**
 * Task request payload (Admin → Domain)
 */
export interface TaskRequestPayload {
  taskType: string;
  taskDescription: string;
  requiredOutputs: string[];
  inputData?: Record<string, unknown>;
  deadline?: string;
}

/**
 * Task response payload (Domain → Admin)
 */
export interface TaskResponsePayload {
  taskType: string;
  success: boolean;
  results: Record<string, unknown>;
  confidence: number;
  suggestedUserQuestions?: GeneratedQuestion[];
  needsClarification: boolean;
  clarificationNeeds?: ClarificationNeed[];
  warnings?: string[];
}

/**
 * Clarification request payload (Domain → Admin)
 */
export interface ClarificationPayload {
  missingFields: string[];
  reason: string;
  suggestedQuestions: GeneratedQuestion[];
  canProceedWithDefaults: boolean;
  defaultAssumptions?: Record<string, unknown>;
}

/**
 * Generated question for user
 */
export interface GeneratedQuestion {
  questionId: string;
  targetField: string;
  text: string;
  alternatives: string[];
  rephrases: {
    simple: string;
    friendly: string;
    formal: string;
  };
  localizedVersions?: Record<LanguagePreference, string>;
  validationRules?: string[];
  exampleAnswers?: string[];
}

/**
 * Clarification need from domain agent
 */
export interface ClarificationNeed {
  field: string;
  reason: string;
  priority: 'required' | 'optional' | 'nice_to_have';
  suggestedQuestion: GeneratedQuestion;
}

/**
 * Critique payload (QualityGate → Admin)
 */
export interface CritiquePayload {
  originalMessage: string;
  issues: QualityIssue[];
  overallScore: number;  // 0-100
  passesQualityBar: boolean;
  suggestedRevisions: string[];
  rewrittenVersion?: string;
}

/**
 * Quality issue identified
 */
export interface QualityIssue {
  type: 'too_long' | 'unclear' | 'too_many_questions' | 'wrong_tone' | 'inconsistent' | 'missing_context' | 'jargon' | 'overwhelming';
  severity: 'low' | 'medium' | 'high';
  location?: string;
  suggestion: string;
}

/**
 * Compliance check payload
 */
export interface CompliancePayload {
  contentToReview: string;
  domain: 'investment' | 'credit' | 'insurance' | 'tax' | 'general';
  violations: ComplianceViolation[];
  requiredDisclaimers: string[];
  approved: boolean;
  revisedContent?: string;
}

/**
 * Compliance violation
 */
export interface ComplianceViolation {
  type: 'guarantee_claim' | 'specific_recommendation' | 'privacy_risk' | 'regulated_advice' | 'overconfidence' | 'missing_disclaimer';
  severity: 'warning' | 'block';
  description: string;
  location: string;
  remediation: string;
}

/**
 * Revision request payload (Admin → Domain)
 */
export interface RevisionPayload {
  originalResponse: Record<string, unknown>;
  revisionInstructions: string[];
  specificChanges: {
    field: string;
    currentValue: unknown;
    requiredChange: string;
  }[];
  qualityIssues?: QualityIssue[];
  complianceIssues?: ComplianceViolation[];
}

/**
 * Final output payload (Admin → User)
 */
export interface FinalOutputPayload {
  userMessage: string;
  alternativeMessage?: string;
  questions?: GeneratedQuestion[];
  data?: Record<string, unknown>;
  visualizations?: {
    type: string;
    data: unknown;
  }[];
  suggestions?: string[];
  disclaimers?: string[];
}

/**
 * Union type for all payloads
 */
export type MessagePayload = 
  | TaskRequestPayload
  | TaskResponsePayload
  | ClarificationPayload
  | CritiquePayload
  | CompliancePayload
  | RevisionPayload
  | FinalOutputPayload
  | Record<string, unknown>;

// =============================================================================
// MESSAGE ENVELOPE
// =============================================================================

/**
 * The main message envelope for all inter-agent communication
 * This is the ONLY format for agent-to-agent messages
 */
export interface MessageEnvelope {
  /** Unique message identifier */
  messageId: string;
  
  /** Timestamp of message creation */
  timestamp: string;
  
  /** Agent sending the message */
  sender: AgentId;
  
  /** Agent receiving the message */
  recipient: AgentId;
  
  /** Type of message */
  messageType: MessageType;
  
  /** Priority level */
  priority: MessagePriority;
  
  /** Context for the message */
  context: MessageContext;
  
  /** Constraints for processing */
  constraints: MessageConstraints;
  
  /** The actual payload */
  payload: MessagePayload;
  
  /** Chain of message IDs this is responding to */
  replyChain?: string[];
  
  /** Expected response type */
  expectsResponse: boolean;
  
  /** Timeout for response (ms) */
  responseTimeout?: number;
  
  /** Metadata for tracing and debugging */
  metadata?: {
    processingTimeMs?: number;
    retryCount?: number;
    source?: string;
    version?: string;
  };
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Generate a unique message ID
 */
export function generateMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Generate a unique trace ID
 */
export function generateTraceId(): string {
  return `trace_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Create a base message envelope
 */
export function createMessageEnvelope(
  sender: AgentId,
  recipient: AgentId,
  messageType: MessageType,
  payload: MessagePayload,
  context: MessageContext,
  constraints: Partial<MessageConstraints> = {}
): MessageEnvelope {
  const defaultConstraints: MessageConstraints = {
    language: 'English',
    tone: 'friendly',
    maxQuestions: 2,
    requireDisclaimer: false,
    privacyMode: false,
    ...constraints,
  };

  return {
    messageId: generateMessageId(),
    timestamp: new Date().toISOString(),
    sender,
    recipient,
    messageType,
    priority: 'normal',
    context,
    constraints: defaultConstraints,
    payload,
    expectsResponse: messageType !== 'final_output',
  };
}

/**
 * Create a clarification request
 */
export function createClarificationRequest(
  sender: AgentId,
  missingFields: string[],
  reason: string,
  suggestedQuestions: GeneratedQuestion[],
  context: MessageContext
): MessageEnvelope {
  const payload: ClarificationPayload = {
    missingFields,
    reason,
    suggestedQuestions,
    canProceedWithDefaults: false,
  };

  return createMessageEnvelope(
    sender,
    'admin_orchestrator',
    'clarification',
    payload,
    context
  );
}

/**
 * Create a task request
 */
export function createTaskRequest(
  recipient: AgentId,
  taskType: string,
  taskDescription: string,
  requiredOutputs: string[],
  context: MessageContext,
  constraints: Partial<MessageConstraints> = {},
  inputData?: Record<string, unknown>
): MessageEnvelope {
  const payload: TaskRequestPayload = {
    taskType,
    taskDescription,
    requiredOutputs,
    inputData,
  };

  return createMessageEnvelope(
    'admin_orchestrator',
    recipient,
    'request',
    payload,
    context,
    constraints
  );
}

/**
 * Create a critique request
 */
export function createCritiqueRequest(
  contentToReview: string,
  context: MessageContext
): MessageEnvelope {
  return createMessageEnvelope(
    'admin_orchestrator',
    'quality_gate',
    'critique',
    { contentToReview },
    context
  );
}

/**
 * Create a compliance check request
 */
export function createComplianceRequest(
  contentToReview: string,
  domain: CompliancePayload['domain'],
  context: MessageContext
): MessageEnvelope {
  return createMessageEnvelope(
    'admin_orchestrator',
    'compliance_guard',
    'compliance_check',
    { contentToReview, domain, violations: [], requiredDisclaimers: [], approved: false },
    context
  );
}

// =============================================================================
// VALIDATION
// =============================================================================

/**
 * Validate a message envelope
 */
export function validateMessageEnvelope(envelope: unknown): envelope is MessageEnvelope {
  if (typeof envelope !== 'object' || envelope === null) return false;
  
  const msg = envelope as Record<string, unknown>;
  
  return (
    typeof msg.messageId === 'string' &&
    typeof msg.timestamp === 'string' &&
    typeof msg.sender === 'string' &&
    typeof msg.recipient === 'string' &&
    typeof msg.messageType === 'string' &&
    typeof msg.context === 'object' &&
    typeof msg.constraints === 'object' &&
    typeof msg.payload === 'object'
  );
}
