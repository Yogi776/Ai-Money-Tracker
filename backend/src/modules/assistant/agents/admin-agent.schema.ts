/**
 * Admin Agent Schema
 * TypeScript interfaces for conversation analysis and multi-agent orchestration
 */

// =============================================================================
// LANGUAGE TYPES
// =============================================================================

/**
 * Supported languages for responses
 */
export type SupportedLanguage = 
  | 'English' 
  | 'Hindi' 
  | 'Hinglish' 
  | 'Marathi' 
  | 'Tamil' 
  | 'Telugu' 
  | 'Kannada' 
  | 'Bengali'
  | 'Gujarati';

// =============================================================================
// INPUT TYPES
// =============================================================================

/**
 * Message from conversation transcript
 */
export interface TranscriptMessage {
  role: 'user' | 'assistant';
  text: string;
  timestamp?: Date | string;  // Made optional, accepts Date or ISO string
}

/**
 * User profile for personalization
 */
export interface UserProfile {
  /** Locale hint (e.g., 'en-IN', 'hi-IN') */
  localeHint?: string;
  /** Preferred language for responses */
  preferredLanguage?: SupportedLanguage;
  /** Age band for demographic context */
  ageBand?: '18-25' | '26-35' | '36-45' | '46-55' | '55+';
  /** Risk tolerance for financial decisions */
  riskTolerance?: 'low' | 'medium' | 'high';
  /** Income range for context - can be descriptive string (e.g., "50k-1L", "1L-2L") */
  incomeRange?: string;
}

/**
 * Application state for context
 */
export interface AppState {
  /** Currently active agent (if any) */
  activeAgent?: string;
  /** Detected intent from previous analysis */
  detectedIntent?: string;
  /** Fields already known about the user */
  knownFields: Record<string, unknown>;
  /** Fields still needed */
  missingFields: string[];
  /** Outputs from previous agent calls */
  lastAgentOutputs?: Record<string, unknown>;
  /** Constraints for the conversation */
  constraints?: string[];  // 'no_fund_names', 'privacy_mode', etc.
}

/**
 * Agent catalog entry for routing decisions
 */
export interface AgentCatalogEntry {
  /** Agent identifier */
  id: string;
  /** Display name */
  name: string;
  /** Agent purpose/description */
  purpose: string;
  /** Required fields to invoke this agent */
  requiredFields: string[];
  /** Optional fields that enhance the response */
  optionalFields: string[];
  /** Intents this agent can handle */
  canAnswerIntents: string[];
}

/**
 * Admin agent input
 */
export interface AdminAgentInput {
  /** Conversation transcript */
  transcript: TranscriptMessage[];
  /** User profile (optional) */
  userProfile?: UserProfile;
  /** Current application state (optional - will use defaults if not provided) */
  appState?: AppState;
  /** Available agent catalog (auto-generated if not provided) */
  agentCatalog?: AgentCatalogEntry[];
}

// =============================================================================
// OUTPUT TYPES
// =============================================================================

/**
 * Conversation stage in the interaction flow
 */
export type ConversationStage = 
  | 'onboarding'        // New user, getting started
  | 'data_collection'   // Gathering information
  | 'insight_delivery'  // Presenting analysis
  | 'action'            // User taking action
  | 'follow_up';        // Continuing conversation

/**
 * Language recommendation with alternatives
 */
export interface LanguageRecommendation {
  /** Primary recommended language */
  recommended: SupportedLanguage;
  /** Alternative languages */
  alternatives: SupportedLanguage[];
  /** Short reason tag (not chain-of-thought) */
  reasonTag: string;  // e.g., "User uses mixed Hindi+English"
}

/**
 * Next step recommendation for routing
 */
export interface NextStepRecommendation {
  /** Recommended next agent */
  nextAgent: string;
  /** Confidence score (0-1) */
  confidence: number;
  /** Fallback agent if user refuses/unclear */
  fallbackAgent: string;
}

/**
 * Question recommendation
 */
export interface QuestionRecommendation {
  /** The question text (<= 18 words) */
  text: string;
  /** Target field this question aims to collect */
  targetField: string;
  /** Goal of asking this question */
  goal: string;
  /** Why this question matters */
  why: string;
}

/**
 * Question rephrases for different tones
 */
export interface QuestionRephrases {
  /** Simple/direct version */
  simple: string;
  /** Friendly/casual version */
  friendly: string;
  /** Formal/professional version */
  formal: string;
}

/**
 * Questions output structure
 */
export interface QuestionsOutput {
  /** Primary question */
  primary: QuestionRecommendation;
  /** Alternative questions */
  alternatives: QuestionRecommendation[];
  /** Rephrases of primary question */
  rephrases: QuestionRephrases;
}

/**
 * Admin notes for debugging and context
 */
export interface AdminNotes {
  /** Fields still missing */
  missingFields: string[];
  /** Detected user preferences */
  detectedPreferences: string[];
  /** Disclaimer suggestion if needed */
  disclaimerSuggestion?: string;
}

/**
 * Full admin agent output
 */
export interface AdminAgentOutput {
  /** One-line summary of user intent */
  intentSummary: string;
  /** Current conversation stage */
  conversationStage: ConversationStage;
  /** Language recommendation */
  language: LanguageRecommendation;
  /** Next step/routing recommendation */
  nextStep: NextStepRecommendation;
  /** Questions to ask */
  questions: QuestionsOutput;
  /** Admin notes */
  adminNotes: AdminNotes;
}

// =============================================================================
// INTERNAL TYPES
// =============================================================================

/**
 * Language detection result
 */
export interface LanguageDetectionResult {
  detected: SupportedLanguage;
  confidence: number;
  evidence: string[];  // Keywords/patterns that led to detection
}

/**
 * Flow analysis result
 */
export interface FlowAnalysisResult {
  intentSummary: string;
  stage: ConversationStage;
  knownFields: Record<string, unknown>;
  missingFields: string[];
  lastUserMessage: string;
}

/**
 * Routing decision context
 */
export interface RoutingContext {
  intentSummary: string;
  stage: ConversationStage;
  missingFields: string[];
  catalog: AgentCatalogEntry[];
}

/**
 * Question generation context
 */
export interface QuestionContext {
  intentSummary: string;
  stage: ConversationStage;
  missingFields: string[];
  language: SupportedLanguage;
  constraints?: string[];
}

// =============================================================================
// TOOL PARAMETER TYPES
// =============================================================================

/**
 * Parameters for analyze_conversation_flow tool
 */
export interface AnalyzeConversationFlowParams {
  conversationId?: string;
  transcript?: TranscriptMessage[];
  userProfile?: UserProfile;
  constraints?: string[];
}
