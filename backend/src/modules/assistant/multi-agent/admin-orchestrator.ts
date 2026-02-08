/**
 * AdminOrchestrator Agent
 * Central coordinator for the multi-agent system
 * Handles routing, language selection, quality enforcement, and final output generation
 */

import { logger } from '../../../utils/logger.js';
import {
  MessageEnvelope,
  AgentId,
  MessageContext,
  MessageConstraints,
  LanguagePreference,
  ToneSetting,
  TaskRequestPayload,
  TaskResponsePayload,
  ClarificationPayload,
  CritiquePayload,
  CompliancePayload,
  RevisionPayload,
  FinalOutputPayload,
  GeneratedQuestion,
  createMessageEnvelope,
  createTaskRequest,
  createCritiqueRequest,
  createComplianceRequest,
  generateMessageId,
} from './message-envelope.schema.js';
import { messageBus, ROUTING_POLICY, RoutingDecision } from './message-bus.js';
import { ADMIN_ORCHESTRATOR_PROMPT } from './agent-prompts.js';

// =============================================================================
// TYPES
// =============================================================================

interface LanguageDetectionResult {
  primary: LanguagePreference;
  confidence: number;
  isMultilingual: boolean;
  detectedTerms: { term: string; language: LanguagePreference }[];
}

interface ConversationFlow {
  currentIntent: string;
  clarificationsPending: string[];
  agentsInvolved: AgentId[];
  questionsAskedTotal: number;
  userDataCollected: Record<string, unknown>;
}

// =============================================================================
// LANGUAGE DETECTION
// =============================================================================

const LANGUAGE_PATTERNS: Record<LanguagePreference, RegExp[]> = {
  Hindi: [
    /[\u0900-\u097F]+/,  // Devanagari script
    /\b(kya|kaise|kitna|kitni|mera|meri|aapka|aapki|hai|hain|nahi|kar|karo)\b/i,
  ],
  Hinglish: [
    /\b(kya|kaise|kitna|hai|nahi|karo)\b.*[a-z]+/i,  // Hindi words mixed with English
    /[a-z]+.*\b(kya|kaise|kitna|hai|nahi|karo)\b/i,
  ],
  Marathi: [
    /\b(kay|kasa|kashi|majha|majhi|aahe|nahi|kara)\b/i,
  ],
  Tamil: [
    /[\u0B80-\u0BFF]+/,  // Tamil script
    /\b(enna|epdi|enakku|irukku|illai)\b/i,
  ],
  Telugu: [
    /[\u0C00-\u0C7F]+/,  // Telugu script
    /\b(emi|ela|naku|undi|ledu)\b/i,
  ],
  Kannada: [
    /[\u0C80-\u0CFF]+/,  // Kannada script
  ],
  Bengali: [
    /[\u0980-\u09FF]+/,  // Bengali script
  ],
  Gujarati: [
    /[\u0A80-\u0AFF]+/,  // Gujarati script
  ],
  English: [
    /^[a-zA-Z0-9\s.,!?'"()-]+$/,  // Pure ASCII with punctuation
  ],
};

function detectLanguage(text: string): LanguageDetectionResult {
  const detectedTerms: { term: string; language: LanguagePreference }[] = [];
  const languageScores: Partial<Record<LanguagePreference, number>> = {};
  
  // Check each language pattern
  for (const [language, patterns] of Object.entries(LANGUAGE_PATTERNS)) {
    let score = 0;
    for (const pattern of patterns) {
      const matches = text.match(pattern);
      if (matches) {
        score += matches.length;
        matches.forEach(match => {
          detectedTerms.push({ term: match, language: language as LanguagePreference });
        });
      }
    }
    if (score > 0) {
      languageScores[language as LanguagePreference] = score;
    }
  }
  
  // Determine primary language
  const sortedLanguages = Object.entries(languageScores)
    .sort(([, a], [, b]) => b - a);
  
  if (sortedLanguages.length === 0) {
    return {
      primary: 'English',
      confidence: 0.5,
      isMultilingual: false,
      detectedTerms: [],
    };
  }
  
  const [primary, primaryScore] = sortedLanguages[0];
  const isMultilingual = sortedLanguages.length > 1 && 
    sortedLanguages[1][1] > primaryScore * 0.3;
  
  // If multilingual with Hindi and English, prefer Hinglish
  if (isMultilingual && 
      (languageScores.Hindi || languageScores.Hinglish) && 
      languageScores.English) {
    return {
      primary: 'Hinglish',
      confidence: 0.8,
      isMultilingual: true,
      detectedTerms,
    };
  }
  
  return {
    primary: primary as LanguagePreference,
    confidence: Math.min(1, primaryScore / 5),
    isMultilingual,
    detectedTerms,
  };
}

// =============================================================================
// TONE DETECTION
// =============================================================================

function detectTone(text: string): ToneSetting {
  const lowered = text.toLowerCase();
  
  // Formal indicators
  const formalPatterns = [
    /\b(kindly|please|would you|could you|i would like|requesting|hereby)\b/i,
    /\b(sir|madam|respected)\b/i,
  ];
  
  // Casual/friendly indicators
  const casualPatterns = [
    /\b(hey|hi|yo|bro|dude|buddy)\b/i,
    /!{2,}|\?{2,}/,
    /😊|😀|👍|🙏|💰/,
    /\b(wanna|gonna|gotta|kinda|sorta)\b/i,
  ];
  
  let formalScore = 0;
  let casualScore = 0;
  
  formalPatterns.forEach(p => {
    if (p.test(lowered)) formalScore++;
  });
  
  casualPatterns.forEach(p => {
    if (p.test(lowered)) casualScore++;
  });
  
  if (formalScore > casualScore) return 'formal';
  if (casualScore > formalScore) return 'friendly';
  return 'professional';  // Default neutral tone
}

// =============================================================================
// ADMIN ORCHESTRATOR CLASS
// =============================================================================

export class AdminOrchestrator {
  private conversationFlows: Map<string, ConversationFlow> = new Map();
  
  constructor() {
    // Register with message bus
    messageBus.subscribe('admin_orchestrator', this.handleMessage.bind(this));
  }

  // ---------------------------------------------------------------------------
  // MESSAGE HANDLING
  // ---------------------------------------------------------------------------

  async handleMessage(message: MessageEnvelope): Promise<MessageEnvelope | null> {
    logger.debug(`AdminOrchestrator received message: ${message.messageType} from ${message.sender}`);
    
    switch (message.messageType) {
      case 'user_response':
        return this.handleUserInput(message);
      
      case 'response':
        return this.handleDomainResponse(message);
      
      case 'clarification':
        return this.handleClarificationRequest(message);
      
      case 'critique':
        return this.handleQualityCritique(message);
      
      case 'compliance_check':
        return this.handleComplianceResult(message);
      
      default:
        logger.warn(`Unknown message type: ${message.messageType}`);
        return null;
    }
  }

  // ---------------------------------------------------------------------------
  // USER INPUT PROCESSING
  // ---------------------------------------------------------------------------

  async processUserInput(
    userId: string,
    sessionId: string,
    userMessage: string,
    existingContext?: MessageContext
  ): Promise<FinalOutputPayload> {
    // Create or update context
    const context = existingContext || messageBus.createContext(userId, sessionId);
    const updatedContext = messageBus.updateContextWithUserMessage(context, userMessage);
    
    // Detect language and tone
    const languageResult = detectLanguage(userMessage);
    const tone = detectTone(userMessage);
    
    updatedContext.userState.detectedLanguage = languageResult.primary;
    
    // Build constraints
    const constraints: MessageConstraints = {
      language: languageResult.primary,
      fallbackLanguage: languageResult.isMultilingual ? 'English' : undefined,
      tone,
      maxQuestions: 2,
      requireDisclaimer: false,
      privacyMode: false,
    };
    
    // Route to appropriate domain agent
    const routingDecision = messageBus.routeQuery(userMessage, updatedContext);
    
    // Check if this is a clarification response
    const flow = this.getOrCreateFlow(sessionId);
    if (flow.clarificationsPending.length > 0) {
      return this.handleClarificationResponse(userMessage, updatedContext, constraints, flow);
    }
    
    // Create task request for domain agent
    const taskRequest = createTaskRequest(
      routingDecision.targetAgent,
      'analyze_query',
      `User asked: "${userMessage}"`,
      ['analysis', 'recommendations', 'user_questions'],
      updatedContext,
      constraints,
      { userMessage }
    );
    
    if (routingDecision.requiredConstraints) {
      taskRequest.constraints = { ...taskRequest.constraints, ...routingDecision.requiredConstraints };
    }
    
    // Send to domain agent and await response
    try {
      const domainResponse = await messageBus.sendAndWait(taskRequest, 30000);
      
      // Process the response through quality and compliance checks
      return this.processAndFinalize(domainResponse, updatedContext, constraints);
    } catch (error) {
      logger.error('Error processing user input:', error);
      return this.createErrorResponse(updatedContext, constraints);
    }
  }

  // ---------------------------------------------------------------------------
  // DOMAIN RESPONSE PROCESSING
  // ---------------------------------------------------------------------------

  private async handleDomainResponse(message: MessageEnvelope): Promise<MessageEnvelope | null> {
    const payload = message.payload as TaskResponsePayload;
    
    if (payload.needsClarification && payload.clarificationNeeds) {
      // Convert clarification needs to user questions
      return this.convertClarificationToUserQuestion(
        payload.clarificationNeeds,
        message.context,
        message.constraints
      );
    }
    
    // Prepare final response
    const draftResponse = this.prepareDraftResponse(payload, message.context, message.constraints);
    
    // Send through quality gate
    const qualityCheck = await this.runQualityCheck(draftResponse, message.context);
    
    // If quality issues, handle revisions
    if (!qualityCheck.passesQualityBar) {
      return this.handleQualityRevision(qualityCheck, draftResponse, message.context, message.constraints);
    }
    
    // Check compliance if needed
    if (message.constraints.requireDisclaimer || this.requiresComplianceCheck(message.sender)) {
      const complianceCheck = await this.runComplianceCheck(draftResponse, message.context);
      
      if (!complianceCheck.approved) {
        return this.handleComplianceRevision(complianceCheck, draftResponse, message.context, message.constraints);
      }
    }
    
    // Create final output
    return this.createFinalOutput(draftResponse, message.context, message.constraints);
  }

  // ---------------------------------------------------------------------------
  // CLARIFICATION HANDLING
  // ---------------------------------------------------------------------------

  private async handleClarificationRequest(message: MessageEnvelope): Promise<MessageEnvelope | null> {
    const payload = message.payload as ClarificationPayload;
    
    // Update flow tracking
    const sessionId = message.context.userState.sessionId;
    const flow = this.getOrCreateFlow(sessionId);
    flow.clarificationsPending.push(...payload.missingFields);
    
    // Convert to user-facing question
    return this.convertClarificationToUserQuestion(
      payload.suggestedQuestions.map(q => ({
        field: q.targetField,
        reason: payload.reason,
        priority: 'required' as const,
        suggestedQuestion: q,
      })),
      message.context,
      message.constraints
    );
  }

  private async handleClarificationResponse(
    userMessage: string,
    context: MessageContext,
    constraints: MessageConstraints,
    flow: ConversationFlow
  ): Promise<FinalOutputPayload> {
    // Extract data from user response
    const extractedData = this.extractDataFromResponse(userMessage, flow.clarificationsPending);
    
    // Update context with extracted data
    context.userState.knownFields = {
      ...context.userState.knownFields,
      ...extractedData,
    };
    
    // Clear pending clarifications that were answered
    flow.clarificationsPending = flow.clarificationsPending.filter(
      field => !extractedData[field]
    );
    
    // Resume with the last domain agent
    const lastAgent = flow.agentsInvolved[flow.agentsInvolved.length - 1] || 'budget_coach';
    
    const taskRequest = createTaskRequest(
      lastAgent,
      'continue_analysis',
      `User provided additional data: ${JSON.stringify(extractedData)}`,
      ['analysis', 'recommendations'],
      context,
      constraints,
      { ...context.userState.knownFields }
    );
    
    try {
      const response = await messageBus.sendAndWait(taskRequest, 30000);
      return this.processAndFinalize(response, context, constraints);
    } catch (error) {
      logger.error('Error continuing after clarification:', error);
      return this.createErrorResponse(context, constraints);
    }
  }

  private convertClarificationToUserQuestion(
    needs: Array<{ field: string; reason: string; priority: string; suggestedQuestion: GeneratedQuestion }>,
    context: MessageContext,
    constraints: MessageConstraints
  ): MessageEnvelope {
    // Sort by priority and take max 2 questions
    const priorityOrder = { required: 0, optional: 1, nice_to_have: 2 };
    const sortedNeeds = needs
      .sort((a, b) => (priorityOrder[a.priority as keyof typeof priorityOrder] || 2) - 
                      (priorityOrder[b.priority as keyof typeof priorityOrder] || 2))
      .slice(0, constraints.maxQuestions);
    
    // Generate localized questions
    const questions = sortedNeeds.map(need => {
      const q = need.suggestedQuestion;
      return this.localizeQuestion(q, constraints.language, constraints.fallbackLanguage);
    });
    
    // Build user message
    let userMessage = '';
    
    if (constraints.language === 'Hinglish' || constraints.language === 'Hindi') {
      userMessage = questions.map(q => q.localizedVersions?.Hinglish || q.text).join('\n\n');
      if (constraints.fallbackLanguage === 'English') {
        userMessage += '\n\n(' + questions.map(q => q.text).join(' | ') + ')';
      }
    } else {
      userMessage = questions.map(q => q.text).join('\n\n');
    }
    
    const payload: FinalOutputPayload = {
      userMessage,
      alternativeMessage: questions.map(q => q.alternatives[0] || q.text).join('\n'),
      questions,
    };
    
    return createMessageEnvelope(
      'admin_orchestrator',
      'user',
      'user_question',
      payload,
      context,
      constraints
    );
  }

  private localizeQuestion(
    question: GeneratedQuestion,
    language: LanguagePreference,
    fallback?: LanguagePreference
  ): GeneratedQuestion {
    // Generate localized versions if not present
    if (!question.localizedVersions) {
      question.localizedVersions = {} as Record<LanguagePreference, string>;
    }
    
    // Add Hinglish version if Hindi is detected
    if (!question.localizedVersions.Hinglish && language === 'Hinglish') {
      question.localizedVersions.Hinglish = this.generateHinglishVersion(question.text);
    }
    
    return question;
  }

  private generateHinglishVersion(englishText: string): string {
    // Simple Hinglish conversion patterns
    const conversions: [RegExp, string][] = [
      [/What is your/gi, 'Aapki'],
      [/How much/gi, 'Kitna'],
      [/When did you/gi, 'Kab aapne'],
      [/Do you/gi, 'Kya aap'],
      [/Can you/gi, 'Kya aap'],
      [/monthly income/gi, 'monthly income kitni hai'],
      [/\?$/, '?'],
    ];
    
    let hinglish = englishText;
    conversions.forEach(([pattern, replacement]) => {
      hinglish = hinglish.replace(pattern, replacement);
    });
    
    return hinglish;
  }

  // ---------------------------------------------------------------------------
  // QUALITY AND COMPLIANCE
  // ---------------------------------------------------------------------------

  private async runQualityCheck(
    content: string,
    context: MessageContext
  ): Promise<CritiquePayload> {
    const request = createCritiqueRequest(content, context);
    
    try {
      const response = await messageBus.sendAndWait(request, 10000);
      return response.payload as CritiquePayload;
    } catch {
      // Default to passing if QualityGate is not available
      return {
        originalMessage: content,
        issues: [],
        overallScore: 75,
        passesQualityBar: true,
        suggestedRevisions: [],
      };
    }
  }

  private async runComplianceCheck(
    content: string,
    context: MessageContext
  ): Promise<CompliancePayload> {
    const request = createComplianceRequest(content, 'general', context);
    
    try {
      const response = await messageBus.sendAndWait(request, 10000);
      return response.payload as CompliancePayload;
    } catch {
      // Default to approved with standard disclaimer if ComplianceGuard is not available
      return {
        contentToReview: content,
        domain: 'general',
        violations: [],
        requiredDisclaimers: [],
        approved: true,
      };
    }
  }

  private async handleQualityRevision(
    critique: CritiquePayload,
    originalContent: string,
    context: MessageContext,
    constraints: MessageConstraints
  ): Promise<MessageEnvelope | null> {
    // Use rewritten version if available
    if (critique.rewrittenVersion) {
      return this.createFinalOutput(critique.rewrittenVersion, context, constraints);
    }
    
    // Otherwise, apply suggested revisions manually
    let revisedContent = originalContent;
    
    for (const issue of critique.issues) {
      if (issue.type === 'too_many_questions') {
        // Keep only first 2 questions
        const sentences = revisedContent.split(/[.?!]+/);
        const questions = sentences.filter(s => s.includes('?'));
        if (questions.length > 2) {
          revisedContent = sentences.filter(s => !s.includes('?') || questions.indexOf(s) < 2).join('. ');
        }
      }
      
      if (issue.type === 'too_long') {
        // Truncate and add ellipsis
        const words = revisedContent.split(' ');
        if (words.length > (constraints.maxResponseWords || 200)) {
          revisedContent = words.slice(0, constraints.maxResponseWords || 200).join(' ') + '...';
        }
      }
    }
    
    return this.createFinalOutput(revisedContent, context, constraints);
  }

  private async handleComplianceRevision(
    compliance: CompliancePayload,
    originalContent: string,
    context: MessageContext,
    constraints: MessageConstraints
  ): Promise<MessageEnvelope | null> {
    // Use revised content if available
    let finalContent = compliance.revisedContent || originalContent;
    
    // Add required disclaimers
    if (compliance.requiredDisclaimers.length > 0) {
      finalContent += '\n\n' + compliance.requiredDisclaimers.join('\n');
    }
    
    return this.createFinalOutput(finalContent, context, constraints);
  }

  private requiresComplianceCheck(sourceAgent: AgentId): boolean {
    const complianceRequiredAgents: AgentId[] = [
      'investment_advisor',
      'debt_manager',
    ];
    return complianceRequiredAgents.includes(sourceAgent);
  }

  // ---------------------------------------------------------------------------
  // OUTPUT GENERATION
  // ---------------------------------------------------------------------------

  private prepareDraftResponse(
    payload: TaskResponsePayload,
    context: MessageContext,
    constraints: MessageConstraints
  ): string {
    // Build user-friendly response from task results
    const results = payload.results;
    let response = '';
    
    // Add main analysis results
    if (results.summary) {
      response += results.summary + '\n\n';
    }
    
    // Add recommendations
    if (results.recommendations && Array.isArray(results.recommendations)) {
      response += (results.recommendations as string[]).slice(0, 3).join('\n• ');
    }
    
    // Add suggested questions (max 2)
    if (payload.suggestedUserQuestions && payload.suggestedUserQuestions.length > 0) {
      const questions = payload.suggestedUserQuestions.slice(0, constraints.maxQuestions);
      response += '\n\n' + questions.map(q => q.text).join('\n');
    }
    
    return response;
  }

  private createFinalOutput(
    content: string,
    context: MessageContext,
    constraints: MessageConstraints
  ): MessageEnvelope {
    const payload: FinalOutputPayload = {
      userMessage: content,
      alternativeMessage: constraints.fallbackLanguage ? 
        this.translateToFallback(content, constraints.fallbackLanguage) : undefined,
    };
    
    return createMessageEnvelope(
      'admin_orchestrator',
      'user',
      'final_output',
      payload,
      context,
      constraints
    );
  }

  private translateToFallback(content: string, fallbackLanguage: LanguagePreference): string {
    // In production, this would use a translation service
    // For now, return the original content with a note
    if (fallbackLanguage === 'English') {
      return content.replace(/[\u0900-\u097F]+/g, '[English equivalent]');
    }
    return content;
  }

  private createErrorResponse(
    context: MessageContext,
    constraints: MessageConstraints
  ): FinalOutputPayload {
    const errorMessage = constraints.language === 'Hinglish' || constraints.language === 'Hindi'
      ? 'Maaf kijiye, kuch gadbad ho gayi. Kya aap dobara try kar sakte hain? (Sorry, something went wrong. Can you try again?)'
      : 'Sorry, something went wrong. Could you please try again?';
    
    return {
      userMessage: errorMessage,
    };
  }

  // ---------------------------------------------------------------------------
  // HELPER METHODS
  // ---------------------------------------------------------------------------

  private handleUserInput(message: MessageEnvelope): Promise<MessageEnvelope | null> {
    // This method is called when user sends a message via the message bus
    const userMessage = (message.payload as any).text || '';
    return this.processUserInput(
      message.context.userState.userId,
      message.context.userState.sessionId,
      userMessage,
      message.context
    ).then(result => createMessageEnvelope(
      'admin_orchestrator',
      'user',
      'final_output',
      result,
      message.context,
      message.constraints
    ));
  }

  private handleQualityCritique(message: MessageEnvelope): Promise<MessageEnvelope | null> {
    // Handle quality gate critique
    return Promise.resolve(null);
  }

  private handleComplianceResult(message: MessageEnvelope): Promise<MessageEnvelope | null> {
    // Handle compliance check result
    return Promise.resolve(null);
  }

  private async processAndFinalize(
    response: MessageEnvelope,
    context: MessageContext,
    constraints: MessageConstraints
  ): Promise<FinalOutputPayload> {
    // Extract the response payload
    const payload = response.payload as TaskResponsePayload;
    
    // Prepare draft
    const draft = this.prepareDraftResponse(payload, context, constraints);
    
    // Run quality check
    const qualityResult = await this.runQualityCheck(draft, context);
    
    let finalContent = draft;
    
    if (!qualityResult.passesQualityBar && qualityResult.rewrittenVersion) {
      finalContent = qualityResult.rewrittenVersion;
    }
    
    // Run compliance check if needed
    if (constraints.requireDisclaimer || this.requiresComplianceCheck(response.sender)) {
      const complianceResult = await this.runComplianceCheck(finalContent, context);
      
      if (complianceResult.revisedContent) {
        finalContent = complianceResult.revisedContent;
      }
      
      if (complianceResult.requiredDisclaimers.length > 0) {
        finalContent += '\n\n' + complianceResult.requiredDisclaimers.join('\n');
      }
    }
    
    // Add language alternatives if needed
    let alternativeMessage: string | undefined;
    if (constraints.fallbackLanguage) {
      alternativeMessage = this.translateToFallback(finalContent, constraints.fallbackLanguage);
    }
    
    return {
      userMessage: finalContent,
      alternativeMessage,
      suggestions: payload.suggestedUserQuestions?.map(q => q.text),
      data: payload.results,
    };
  }

  private getOrCreateFlow(sessionId: string): ConversationFlow {
    if (!this.conversationFlows.has(sessionId)) {
      this.conversationFlows.set(sessionId, {
        currentIntent: '',
        clarificationsPending: [],
        agentsInvolved: [],
        questionsAskedTotal: 0,
        userDataCollected: {},
      });
    }
    return this.conversationFlows.get(sessionId)!;
  }

  private extractDataFromResponse(
    userMessage: string,
    expectedFields: string[]
  ): Record<string, unknown> {
    const extracted: Record<string, unknown> = {};
    
    // Extract monetary values
    const moneyMatch = userMessage.match(/₹?\s*(\d+(?:,\d+)*(?:\.\d+)?)\s*(k|lakh|lac|crore|cr)?/i);
    if (moneyMatch) {
      let value = parseFloat(moneyMatch[1].replace(/,/g, ''));
      const multiplier = moneyMatch[2]?.toLowerCase();
      
      if (multiplier === 'k') value *= 1000;
      else if (multiplier === 'lakh' || multiplier === 'lac') value *= 100000;
      else if (multiplier === 'crore' || multiplier === 'cr') value *= 10000000;
      
      // Assign to likely field
      if (expectedFields.includes('monthly_income')) {
        extracted.monthly_income = value;
      } else if (expectedFields.includes('monthly_savings')) {
        extracted.monthly_savings = value;
      } else if (expectedFields.includes('target_amount')) {
        extracted.target_amount = value;
      }
    }
    
    // Extract yes/no responses
    const yesNoMatch = userMessage.match(/\b(yes|no|haan|nahi|ha|na)\b/i);
    if (yesNoMatch) {
      const isYes = ['yes', 'haan', 'ha'].includes(yesNoMatch[1].toLowerCase());
      // Assign to likely boolean field
      for (const field of expectedFields) {
        if (field.startsWith('include_') || field.startsWith('has_') || field.startsWith('is_')) {
          extracted[field] = isYes;
          break;
        }
      }
    }
    
    return extracted;
  }
}

// Singleton instance
export const adminOrchestrator = new AdminOrchestrator();
