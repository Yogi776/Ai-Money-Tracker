/**
 * Admin Agent
 * Meta-orchestrator for multi-agent conversation flow analysis
 */

import { BaseAgent } from './base-agent.js';
import { AGENT_ROLES } from '../agent-registry.js';
import type {
  TranscriptMessage,
  UserProfile,
  AppState,
  AgentCatalogEntry,
  AdminAgentInput,
  AdminAgentOutput,
  SupportedLanguage,
  ConversationStage,
  LanguageRecommendation,
  NextStepRecommendation,
  QuestionRecommendation,
  QuestionsOutput,
  QuestionRephrases,
  AdminNotes,
  LanguageDetectionResult,
  RoutingContext,
  QuestionContext,
} from './admin-agent.schema.js';
import {
  LANGUAGE_SCRIPT_PATTERNS,
  HINGLISH_KEYWORDS,
  STAGE_INDICATORS,
  DISCLAIMERS,
  DISCLAIMER_TRIGGERS,
  QUESTION_RULES,
  QUESTION_TEMPLATES,
  FALLBACK_AGENTS,
  LANGUAGE_ALTERNATIVES,
  enforceWordLimit,
} from './admin-agent.constants.js';

// =============================================================================
// MODULE 1: FLOW ANALYZER
// =============================================================================

class FlowAnalyzer {
  /**
   * Summarize user intent from transcript (1 line)
   */
  summarizeIntent(transcript: TranscriptMessage[]): string {
    if (transcript.length === 0) {
      return 'No conversation history available';
    }

    // Get last user message
    const lastUserMsg = this.getLastUserMessage(transcript);
    if (!lastUserMsg) {
      return 'Waiting for user input';
    }

    // Simple intent extraction based on keywords
    const lower = lastUserMsg.toLowerCase();

    if (/(?:how much|total|spent|spending)/.test(lower)) {
      return 'User wants to know their spending';
    }
    if (/(?:forecast|predict|will spend|next month)/.test(lower)) {
      return 'User wants spending predictions';
    }
    if (/(?:subscription|recurring|emi|bills)/.test(lower)) {
      return 'User wants to review subscriptions';
    }
    if (/(?:invest|sip|mutual fund|where to invest)/.test(lower)) {
      return 'User wants investment suggestions';
    }
    if (/(?:save|savings|reduce|cut)/.test(lower)) {
      return 'User wants to find savings opportunities';
    }
    if (/(?:afford|can i buy|goal|target)/.test(lower)) {
      return 'User wants to check affordability or goals';
    }
    if (/(?:advice|recommend|should i|help)/.test(lower)) {
      return 'User wants financial advice';
    }
    if (/(?:compare|benchmark|too much|average)/.test(lower)) {
      return 'User wants to compare spending';
    }
    if (/(?:what if|simulate|scenario)/.test(lower)) {
      return 'User wants to simulate scenarios';
    }

    // Default: summarize the question
    const words = lastUserMsg.split(/\s+/).slice(0, 10);
    return `User asked: "${words.join(' ')}${words.length >= 10 ? '...' : ''}"`;
  }

  /**
   * Detect conversation stage
   */
  detectStage(transcript: TranscriptMessage[], appState: AppState): ConversationStage {
    if (transcript.length === 0) {
      return 'onboarding';
    }

    const lastUserMsg = this.getLastUserMessage(transcript)?.toLowerCase() || '';
    const allUserMsgs = transcript
      .filter(m => m.role === 'user')
      .map(m => m.text.toLowerCase())
      .join(' ');

    // Check each stage's indicators
    for (const [stage, indicators] of Object.entries(STAGE_INDICATORS)) {
      for (const indicator of indicators) {
        if (lastUserMsg.includes(indicator)) {
          return stage as ConversationStage;
        }
      }
    }

    // Fallback logic based on conversation length and context
    if (transcript.length <= 2) {
      return 'onboarding';
    }

    if (appState.missingFields.length > 0) {
      return 'data_collection';
    }

    if (appState.lastAgentOutputs && Object.keys(appState.lastAgentOutputs).length > 0) {
      // Check if user is asking follow-up
      if (/(?:also|more|what else|anything)/.test(lastUserMsg)) {
        return 'follow_up';
      }
      return 'insight_delivery';
    }

    // Check for action intent
    if (/(?:cancel|invest|save|start|stop|reduce)/.test(allUserMsgs)) {
      return 'action';
    }

    return 'data_collection';
  }

  /**
   * Identify missing fields needed to proceed
   */
  identifyMissingFields(
    appState: AppState,
    targetAgent: string,
    catalog: AgentCatalogEntry[]
  ): string[] {
    const agent = catalog.find(a => a.id === targetAgent);
    if (!agent) return appState.missingFields;

    const missing: string[] = [];

    for (const field of agent.requiredFields) {
      if (!appState.knownFields[field]) {
        missing.push(field);
      }
    }

    return missing;
  }

  /**
   * Extract known fields from transcript
   */
  extractKnownFields(transcript: TranscriptMessage[]): Record<string, unknown> {
    const fields: Record<string, unknown> = {};
    const allText = transcript
      .filter(m => m.role === 'user')
      .map(m => m.text)
      .join(' ');
    const lower = allText.toLowerCase();

    // Extract amount/income
    const amountMatch = allText.match(/(?:₹|rs\.?|inr)?\s*(\d+(?:,\d+)*(?:\.\d+)?)\s*(?:per month|monthly|\/month)?/i);
    if (amountMatch) {
      const amount = parseFloat(amountMatch[1].replace(/,/g, ''));
      if (lower.includes('earn') || lower.includes('salary') || lower.includes('income')) {
        fields.monthly_income = amount;
      } else if (lower.includes('invest') || lower.includes('save')) {
        fields.monthly_investable_amount = amount;
      }
    }

    // Extract age
    const ageMatch = allText.match(/(\d+)\s*(?:years?\s*old|yo|age)/i);
    if (ageMatch) {
      fields.age = parseInt(ageMatch[1]);
    }

    // Extract risk tolerance
    if (lower.includes('low risk') || lower.includes('conservative') || lower.includes('safe')) {
      fields.risk_tolerance = 'low';
    } else if (lower.includes('high risk') || lower.includes('aggressive')) {
      fields.risk_tolerance = 'high';
    } else if (lower.includes('medium risk') || lower.includes('moderate') || lower.includes('balanced')) {
      fields.risk_tolerance = 'medium';
    }

    return fields;
  }

  /**
   * Get last user message from transcript
   */
  getLastUserMessage(transcript: TranscriptMessage[]): string | null {
    for (let i = transcript.length - 1; i >= 0; i--) {
      if (transcript[i].role === 'user') {
        return transcript[i].text;
      }
    }
    return null;
  }
}

// =============================================================================
// MODULE 2: LANGUAGE DETECTOR
// =============================================================================

class LanguageDetector {
  /**
   * Detect language from transcript
   */
  detectFromTranscript(transcript: TranscriptMessage[]): LanguageDetectionResult {
    const userMessages = transcript
      .filter(m => m.role === 'user')
      .map(m => m.text)
      .join(' ');

    return this.detectFromText(userMessages);
  }

  /**
   * Detect language from text
   */
  detectFromText(text: string): LanguageDetectionResult {
    if (!text || text.trim().length === 0) {
      return { detected: 'English', confidence: 0.5, evidence: ['Default language'] };
    }

    const evidence: string[] = [];

    // Check for non-Latin scripts first
    for (const [lang, pattern] of Object.entries(LANGUAGE_SCRIPT_PATTERNS)) {
      if (pattern.test(text)) {
        const langName = lang.charAt(0).toUpperCase() + lang.slice(1);
        evidence.push(`${langName} script detected`);
        return {
          detected: langName as SupportedLanguage,
          confidence: 0.95,
          evidence,
        };
      }
    }

    // Check for Hinglish (Hindi words in Latin script)
    const words = text.toLowerCase().split(/\s+/);
    const hinglishMatches = words.filter(w => HINGLISH_KEYWORDS.includes(w));

    if (hinglishMatches.length >= 2) {
      evidence.push(`Found Hinglish words: ${hinglishMatches.slice(0, 3).join(', ')}`);
      return {
        detected: 'Hinglish',
        confidence: 0.8 + Math.min(0.15, hinglishMatches.length * 0.03),
        evidence,
      };
    }

    if (hinglishMatches.length === 1) {
      evidence.push(`Found one Hinglish word: ${hinglishMatches[0]}`);
      // Could be either English or Hinglish
      return {
        detected: 'English',
        confidence: 0.7,
        evidence,
      };
    }

    // Default to English
    evidence.push('No non-English patterns detected');
    return {
      detected: 'English',
      confidence: 0.85,
      evidence,
    };
  }

  /**
   * Get language recommendation with alternatives
   */
  recommend(
    transcript: TranscriptMessage[],
    userProfile?: UserProfile
  ): LanguageRecommendation {
    // Check user preference first
    if (userProfile?.preferredLanguage) {
      return {
        recommended: userProfile.preferredLanguage,
        alternatives: LANGUAGE_ALTERNATIVES[userProfile.preferredLanguage] || ['English'],
        reasonTag: 'User preference set',
      };
    }

    // Detect from transcript
    const detection = this.detectFromTranscript(transcript);

    return {
      recommended: detection.detected,
      alternatives: LANGUAGE_ALTERNATIVES[detection.detected] || ['English'],
      reasonTag: detection.evidence[0] || 'Auto-detected',
    };
  }
}

// =============================================================================
// MODULE 3: QUESTION GENERATOR
// =============================================================================

class QuestionGenerator {
  /**
   * Generate primary question
   */
  generatePrimary(context: QuestionContext): QuestionRecommendation {
    const { missingFields, language } = context;

    // Find the highest priority missing field
    let targetField = missingFields[0] || 'general_help';

    for (const preferredField of QUESTION_RULES.preferredFields) {
      if (missingFields.includes(preferredField)) {
        targetField = preferredField;
        break;
      }
    }

    // Check if field is sensitive
    const sensitiveFields = QUESTION_RULES.sensitiveFields as readonly string[];
    if (sensitiveFields.includes(targetField)) {
      // Skip sensitive fields or use a softer approach
      const nonSensitive = missingFields.filter(
        f => !sensitiveFields.includes(f)
      );
      if (nonSensitive.length > 0) {
        targetField = nonSensitive[0];
      }
    }

    // Get question template
    const template = QUESTION_TEMPLATES[targetField];
    const tone = language === 'English' ? 'formal' : 'friendly';
    const text = template 
      ? template[tone as keyof typeof template] 
      : `Could you tell me about your ${targetField.replace(/_/g, ' ')}?`;

    return {
      text: enforceWordLimit(this.localizeForIndia(text), QUESTION_RULES.maxWords),
      targetField,
      goal: this.getFieldGoal(targetField),
      why: this.getFieldImportance(targetField),
    };
  }

  /**
   * Generate alternative questions
   */
  generateAlternatives(
    primary: QuestionRecommendation,
    missingFields: string[]
  ): QuestionRecommendation[] {
    const alternatives: QuestionRecommendation[] = [];

    // Get other missing fields (excluding primary's target)
    const otherFields = missingFields.filter(f => f !== primary.targetField);

    for (const field of otherFields.slice(0, 2)) {
      const template = QUESTION_TEMPLATES[field];
      const text = template
        ? template.simple
        : `What about your ${field.replace(/_/g, ' ')}?`;

      alternatives.push({
        text: enforceWordLimit(text, QUESTION_RULES.maxWords),
        targetField: field,
        goal: this.getFieldGoal(field),
        why: this.getFieldImportance(field),
      });
    }

    return alternatives;
  }

  /**
   * Generate rephrases of primary question
   */
  generateRephrases(
    primary: QuestionRecommendation,
    _language: SupportedLanguage
  ): QuestionRephrases {
    const template = QUESTION_TEMPLATES[primary.targetField];

    if (template) {
      return {
        simple: enforceWordLimit(template.simple, QUESTION_RULES.maxWords),
        friendly: enforceWordLimit(template.friendly, QUESTION_RULES.maxWords),
        formal: enforceWordLimit(template.formal, QUESTION_RULES.maxWords),
      };
    }

    // Generate generic rephrases
    const field = primary.targetField.replace(/_/g, ' ');
    return {
      simple: `What's your ${field}?`,
      friendly: `Quick one - what's your ${field}?`,
      formal: `May I know your ${field}?`,
    };
  }

  /**
   * Apply Indian localization to text
   */
  localizeForIndia(text: string): string {
    return text
      .replace(/\$/g, '₹')
      .replace(/dollars?/gi, 'rupees')
      .replace(/USD/gi, 'INR');
  }

  /**
   * Get the goal of collecting a field
   */
  private getFieldGoal(field: string): string {
    const goals: Record<string, string> = {
      monthly_income: 'Budget baseline',
      monthly_investable_amount: 'Investment capacity',
      age: 'Risk-adjusted recommendations',
      risk_tolerance: 'Portfolio allocation',
      financial_goal: 'Goal-based planning',
      emergency_fund_status: 'Financial safety check',
    };
    return goals[field] || 'Personalized recommendations';
  }

  /**
   * Get why a field is important
   */
  private getFieldImportance(field: string): string {
    const importance: Record<string, string> = {
      monthly_income: 'Needed to compute safe subscription cap and investment capacity',
      monthly_investable_amount: 'Required for investment allocation suggestions',
      age: 'Affects recommended equity-debt ratio',
      risk_tolerance: 'Determines investment strategy',
      financial_goal: 'Helps prioritize recommendations',
      emergency_fund_status: 'Important for financial health assessment',
    };
    return importance[field] || 'Helps provide better recommendations';
  }
}

// =============================================================================
// MODULE 4: AGENT ROUTER
// =============================================================================

class AgentRouter {
  /**
   * Recommend next agent based on context
   */
  recommendNextAgent(context: RoutingContext): NextStepRecommendation {
    const { intentSummary, catalog } = context;
    const lower = intentSummary.toLowerCase();

    // Find best matching agent
    let bestAgent = 'advisor';
    let bestConfidence = 0.3;

    for (const agent of catalog) {
      const confidence = this.calculateConfidence(lower, agent);
      if (confidence > bestConfidence) {
        bestConfidence = confidence;
        bestAgent = agent.id;
      }
    }

    // Get fallback
    const fallbackAgent = FALLBACK_AGENTS[bestAgent] || 'advisor';

    return {
      nextAgent: bestAgent,
      confidence: Math.min(1, bestConfidence),
      fallbackAgent,
    };
  }

  /**
   * Calculate routing confidence
   */
  calculateConfidence(intent: string, agent: AgentCatalogEntry): number {
    let score = 0;

    // Check if any canAnswerIntents match
    for (const answerIntent of agent.canAnswerIntents) {
      if (intent.includes(answerIntent.replace(/_/g, ' '))) {
        score += 0.4;
        break;
      }
    }

    // Check purpose match
    const purposeWords = agent.purpose.toLowerCase().split(/\s+/);
    for (const word of purposeWords) {
      if (word.length > 4 && intent.includes(word)) {
        score += 0.1;
      }
    }

    // Check name match
    if (intent.includes(agent.name.toLowerCase())) {
      score += 0.3;
    }

    return Math.min(1, score);
  }
}

// =============================================================================
// MODULE 5: COMPLIANCE CHECKER
// =============================================================================

class ComplianceChecker {
  /**
   * Check if disclaimer needed
   */
  needsDisclaimer(intentSummary: string, nextAgent: string): boolean {
    const lower = intentSummary.toLowerCase();

    // Check agent-based triggers
    if (['investment', 'advisor'].includes(nextAgent)) {
      return true;
    }
    if (nextAgent === 'subscription' && lower.includes('cancel')) {
      return true;
    }

    // Check keyword triggers
    for (const [_topic, keywords] of Object.entries(DISCLAIMER_TRIGGERS)) {
      for (const keyword of keywords) {
        if (lower.includes(keyword)) {
          return true;
        }
      }
    }

    return false;
  }

  /**
   * Get appropriate disclaimer
   */
  getDisclaimer(intentSummary: string, nextAgent: string): string | null {
    const lower = intentSummary.toLowerCase();

    // Check each trigger
    for (const [topic, keywords] of Object.entries(DISCLAIMER_TRIGGERS)) {
      for (const keyword of keywords) {
        if (lower.includes(keyword) && DISCLAIMERS[topic]) {
          return DISCLAIMERS[topic];
        }
      }
    }

    // Agent-based disclaimers
    if (nextAgent === 'investment') {
      return DISCLAIMERS.investment;
    }
    if (nextAgent === 'subscription') {
      return DISCLAIMERS.subscription_cancel;
    }

    return null;
  }

  /**
   * Check for sensitive data collection
   */
  checkSensitiveFields(missingFields: string[]): string[] {
    const sensitiveFields = QUESTION_RULES.sensitiveFields as readonly string[];
    return missingFields.filter(f => sensitiveFields.includes(f));
  }
}

// =============================================================================
// MAIN ADMIN AGENT CLASS
// =============================================================================

export class AdminAgent extends BaseAgent {
  readonly name = 'AdminAgent';
  readonly description = 'Meta-orchestrator for multi-agent conversation flow with language detection and dynamic question generation';

  private flowAnalyzer: FlowAnalyzer;
  private languageDetector: LanguageDetector;
  private questionGenerator: QuestionGenerator;
  private agentRouter: AgentRouter;
  private complianceChecker: ComplianceChecker;

  constructor() {
    super('admin');
    this.flowAnalyzer = new FlowAnalyzer();
    this.languageDetector = new LanguageDetector();
    this.questionGenerator = new QuestionGenerator();
    this.agentRouter = new AgentRouter();
    this.complianceChecker = new ComplianceChecker();
  }

  /**
   * Main analysis method - returns structured JSON
   */
  async analyze(input: AdminAgentInput): Promise<AdminAgentOutput> {
    // Generate agent catalog if not provided
    const catalog = input.agentCatalog || this.generateAgentCatalog();

    // Use default appState if not provided
    const appState: AppState = input.appState || {
      knownFields: {},
      missingFields: [],
    };

    // 1. Analyze flow
    const intentSummary = this.flowAnalyzer.summarizeIntent(input.transcript);
    const stage = this.flowAnalyzer.detectStage(input.transcript, appState);
    const extractedFields = this.flowAnalyzer.extractKnownFields(input.transcript);

    // Merge known fields
    const knownFields = { ...appState.knownFields, ...extractedFields };

    // 2. Detect language
    const language = this.languageDetector.recommend(input.transcript, input.userProfile);

    // 3. Route to agent
    const nextStep = this.agentRouter.recommendNextAgent({
      intentSummary,
      stage,
      missingFields: appState.missingFields,
      catalog,
    });

    // 4. Identify missing fields for target agent
    const missingFields = this.flowAnalyzer.identifyMissingFields(
      { ...appState, knownFields },
      nextStep.nextAgent,
      catalog
    );

    // 5. Generate questions
    const questionContext: QuestionContext = {
      intentSummary,
      stage,
      missingFields: missingFields.length > 0 ? missingFields : appState.missingFields,
      language: language.recommended,
      constraints: appState.constraints,
    };

    const primary = this.questionGenerator.generatePrimary(questionContext);
    const alternatives = this.questionGenerator.generateAlternatives(
      primary,
      questionContext.missingFields
    );
    const rephrases = this.questionGenerator.generateRephrases(primary, language.recommended);

    const questions: QuestionsOutput = {
      primary,
      alternatives,
      rephrases,
    };

    // 6. Check compliance
    const disclaimerSuggestion = this.complianceChecker.getDisclaimer(intentSummary, nextStep.nextAgent);
    const sensitiveFields = this.complianceChecker.checkSensitiveFields(missingFields);

    // 7. Build admin notes
    const adminNotes: AdminNotes = {
      missingFields,
      detectedPreferences: this.extractPreferences(input),
      disclaimerSuggestion: disclaimerSuggestion || undefined,
    };

    if (sensitiveFields.length > 0) {
      adminNotes.detectedPreferences.push(`Sensitive fields requested: ${sensitiveFields.join(', ')}`);
    }

    return {
      intentSummary,
      conversationStage: stage,
      language,
      nextStep,
      questions,
      adminNotes,
    };
  }

  /**
   * Generate agent catalog from registry
   */
  generateAgentCatalog(): AgentCatalogEntry[] {
    return AGENT_ROLES
      .filter(agent => agent.priority < 10)  // Exclude internal agents
      .map(agent => ({
        id: agent.id,
        name: agent.name,
        purpose: agent.description,
        requiredFields: (agent as any).requiredFields || [],
        optionalFields: (agent as any).optionalFields || [],
        canAnswerIntents: (agent as any).canAnswerIntents || [],
      }));
  }

  /**
   * Extract user preferences from input
   */
  private extractPreferences(input: AdminAgentInput): string[] {
    const preferences: string[] = [];

    if (input.userProfile?.preferredLanguage) {
      preferences.push(`Language: ${input.userProfile.preferredLanguage}`);
    }
    if (input.userProfile?.riskTolerance) {
      preferences.push(`Risk: ${input.userProfile.riskTolerance}`);
    }
    if (input.appState?.constraints && input.appState.constraints.length > 0) {
      preferences.push(`Constraints: ${input.appState.constraints.join(', ')}`);
    }

    return preferences;
  }

  /**
   * Tool execution for OpenAI integration
   */
  async executeTool(
    toolName: string,
    params: unknown
  ): Promise<unknown> {
    switch (toolName) {
      case 'analyze_conversation_flow': {
        const p = params as {
          transcript?: TranscriptMessage[];
          userProfile?: UserProfile;
          constraints?: string[];
        };

        return this.analyze({
          transcript: p.transcript || [],
          userProfile: p.userProfile,
          appState: {
            knownFields: {},
            missingFields: [],
            constraints: p.constraints,
          },
        });
      }

      default:
        throw new Error(`Unknown tool: ${toolName}`);
    }
  }
}

// Export singleton instance
export const adminAgent = new AdminAgent();
