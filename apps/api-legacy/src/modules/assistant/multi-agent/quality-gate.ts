/**
 * QualityGate Agent
 * Reviews all user-facing messages for clarity, brevity, and appropriate tone
 */

import { logger } from '../../../utils/logger.js';
import {
  MessageEnvelope,
  MessageContext,
  CritiquePayload,
  QualityIssue,
  createMessageEnvelope,
  ToneSetting,
  LanguagePreference,
} from './message-envelope.schema.js';
import { messageBus } from './message-bus.js';

// =============================================================================
// QUALITY CRITERIA
// =============================================================================

interface QualityScores {
  clarity: number;
  brevity: number;
  toneMatch: number;
  questionLoad: number;
  languageConsistency: number;
  actionability: number;
}

interface QualityWeights {
  clarity: number;
  brevity: number;
  toneMatch: number;
  questionLoad: number;
  languageConsistency: number;
  actionability: number;
}

const DEFAULT_WEIGHTS: QualityWeights = {
  clarity: 0.30,
  brevity: 0.20,
  toneMatch: 0.20,
  questionLoad: 0.15,
  languageConsistency: 0.10,
  actionability: 0.05,
};

const PASS_THRESHOLD = 70;

// =============================================================================
// QUALITY PATTERNS
// =============================================================================

const JARGON_PATTERNS: { pattern: RegExp; simple: string }[] = [
  { pattern: /amortization/gi, simple: 'EMI breakdown' },
  { pattern: /asset allocation/gi, simple: 'investment mix' },
  { pattern: /compound annual growth rate|CAGR/gi, simple: 'annual returns' },
  { pattern: /net asset value|NAV/gi, simple: 'fund value' },
  { pattern: /expense ratio/gi, simple: 'fund fees' },
  { pattern: /systematic investment plan|SIP/gi, simple: 'SIP (monthly investment)' },
  { pattern: /diversification/gi, simple: 'spreading investments' },
  { pattern: /liquidity/gi, simple: 'ease of withdrawal' },
  { pattern: /principal/gi, simple: 'original amount' },
  { pattern: /tenure/gi, simple: 'time period' },
  { pattern: /collateral/gi, simple: 'security/guarantee' },
];

const OVERWHELMING_INDICATORS = [
  { pattern: /\d{6,}/g, max: 2, issue: 'Too many large numbers' },
  { pattern: /[,;:]/g, max: 10, issue: 'Too many punctuation marks indicating complex sentences' },
  { pattern: /\n\n/g, max: 5, issue: 'Too many paragraphs' },
];

// =============================================================================
// QUALITY GATE CLASS
// =============================================================================

export class QualityGate {
  constructor() {
    messageBus.subscribe('quality_gate', this.handleMessage.bind(this));
  }

  async handleMessage(message: MessageEnvelope): Promise<MessageEnvelope | null> {
    if (message.messageType !== 'critique') {
      return null;
    }

    const contentToReview = (message.payload as any).contentToReview as string;
    const targetLanguage = message.constraints.language;
    const targetTone = message.constraints.tone;
    const maxQuestions = message.constraints.maxQuestions;
    const maxWords = message.constraints.maxResponseWords || 200;

    // Perform quality analysis
    const critique = this.analyzeQuality(
      contentToReview,
      targetLanguage,
      targetTone,
      maxQuestions,
      maxWords
    );

    return createMessageEnvelope(
      'quality_gate',
      message.sender,
      'response',
      critique,
      message.context,
      message.constraints
    );
  }

  /**
   * Main quality analysis method
   */
  analyzeQuality(
    content: string,
    targetLanguage: LanguagePreference,
    targetTone: ToneSetting,
    maxQuestions: number,
    maxWords: number
  ): CritiquePayload {
    const issues: QualityIssue[] = [];
    const scores: QualityScores = {
      clarity: 100,
      brevity: 100,
      toneMatch: 100,
      questionLoad: 100,
      languageConsistency: 100,
      actionability: 100,
    };

    // Check clarity (jargon, complex sentences)
    const clarityIssues = this.checkClarity(content);
    issues.push(...clarityIssues);
    scores.clarity -= clarityIssues.length * 10;

    // Check brevity
    const brevityIssues = this.checkBrevity(content, maxWords);
    issues.push(...brevityIssues);
    scores.brevity -= brevityIssues.length * 15;

    // Check tone
    const toneIssues = this.checkTone(content, targetTone);
    issues.push(...toneIssues);
    scores.toneMatch -= toneIssues.length * 20;

    // Check question count
    const questionIssues = this.checkQuestionCount(content, maxQuestions);
    issues.push(...questionIssues);
    scores.questionLoad -= questionIssues.length * 25;

    // Check language consistency
    const languageIssues = this.checkLanguageConsistency(content, targetLanguage);
    issues.push(...languageIssues);
    scores.languageConsistency -= languageIssues.length * 15;

    // Check actionability
    const actionIssues = this.checkActionability(content);
    issues.push(...actionIssues);
    scores.actionability -= actionIssues.length * 10;

    // Calculate weighted average
    const overallScore = this.calculateOverallScore(scores);
    const passesQualityBar = overallScore >= PASS_THRESHOLD;

    // Generate suggestions
    const suggestedRevisions = this.generateSuggestions(issues);

    // Generate rewritten version if needed
    let rewrittenVersion: string | undefined;
    if (!passesQualityBar) {
      rewrittenVersion = this.rewriteContent(content, issues, targetLanguage, targetTone);
    }

    return {
      originalMessage: content,
      issues,
      overallScore,
      passesQualityBar,
      suggestedRevisions,
      rewrittenVersion,
    };
  }

  // ---------------------------------------------------------------------------
  // QUALITY CHECKS
  // ---------------------------------------------------------------------------

  private checkClarity(content: string): QualityIssue[] {
    const issues: QualityIssue[] = [];

    // Check for jargon
    for (const { pattern, simple } of JARGON_PATTERNS) {
      const matches = content.match(pattern);
      if (matches) {
        issues.push({
          type: 'jargon',
          severity: 'medium',
          location: `word: ${matches[0]}`,
          suggestion: `Replace '${matches[0]}' with simpler term: '${simple}'`,
        });
      }
    }

    // Check sentence complexity
    const sentences = content.split(/[.!?]+/);
    for (const sentence of sentences) {
      const words = sentence.trim().split(/\s+/);
      if (words.length > 30) {
        issues.push({
          type: 'unclear',
          severity: 'medium',
          location: sentence.substring(0, 50) + '...',
          suggestion: 'Break this sentence into shorter sentences',
        });
      }
    }

    return issues;
  }

  private checkBrevity(content: string, maxWords: number): QualityIssue[] {
    const issues: QualityIssue[] = [];
    
    const words = content.split(/\s+/);
    if (words.length > maxWords) {
      issues.push({
        type: 'too_long',
        severity: 'high',
        location: `${words.length} words (max: ${maxWords})`,
        suggestion: `Reduce content by ${words.length - maxWords} words`,
      });
    }

    // Check for overwhelming patterns
    for (const { pattern, max, issue } of OVERWHELMING_INDICATORS) {
      const matches = content.match(pattern);
      if (matches && matches.length > max) {
        issues.push({
          type: 'overwhelming',
          severity: 'medium',
          suggestion: issue,
        });
      }
    }

    return issues;
  }

  private checkTone(content: string, targetTone: ToneSetting): QualityIssue[] {
    const issues: QualityIssue[] = [];
    
    const hasEmoji = /[\u{1F300}-\u{1F9FF}]/u.test(content);
    const hasFormalLanguage = /\b(kindly|hereby|therefore|furthermore)\b/i.test(content);
    const hasCasualLanguage = /\b(hey|hi|cool|awesome|btw)\b/i.test(content);

    if (targetTone === 'friendly' && !hasEmoji && hasFormalLanguage) {
      issues.push({
        type: 'wrong_tone',
        severity: 'medium',
        suggestion: 'Add friendly elements like emojis and casual language',
      });
    }

    if (targetTone === 'formal' && (hasEmoji || hasCasualLanguage)) {
      issues.push({
        type: 'wrong_tone',
        severity: 'medium',
        suggestion: 'Remove casual elements and use professional language',
      });
    }

    return issues;
  }

  private checkQuestionCount(content: string, maxQuestions: number): QualityIssue[] {
    const issues: QualityIssue[] = [];
    
    const questionCount = (content.match(/\?/g) || []).length;
    if (questionCount > maxQuestions) {
      issues.push({
        type: 'too_many_questions',
        severity: 'high',
        location: `${questionCount} questions (max: ${maxQuestions})`,
        suggestion: `Remove ${questionCount - maxQuestions} questions. Keep only the most important ones.`,
      });
    }

    return issues;
  }

  private checkLanguageConsistency(content: string, targetLanguage: LanguagePreference): QualityIssue[] {
    const issues: QualityIssue[] = [];
    
    const hasDevanagari = /[\u0900-\u097F]/.test(content);
    const hasEnglish = /[a-zA-Z]{3,}/.test(content);

    if (targetLanguage === 'English' && hasDevanagari) {
      issues.push({
        type: 'inconsistent',
        severity: 'medium',
        suggestion: 'Convert Hindi text to English or use Hinglish consistently',
      });
    }

    if (targetLanguage === 'Hindi' && !hasDevanagari && hasEnglish) {
      issues.push({
        type: 'inconsistent',
        severity: 'medium',
        suggestion: 'Use Hindi script or switch to Hinglish',
      });
    }

    // Hinglish should have both - no issue

    return issues;
  }

  private checkActionability(content: string): QualityIssue[] {
    const issues: QualityIssue[] = [];
    
    const hasCallToAction = /\b(please|would you|can you|try|click|tap|enter|select|choose)\b/i.test(content);
    const hasQuestion = /\?/.test(content);
    const hasSuggestion = /\b(should|could|recommend|suggest|consider)\b/i.test(content);

    if (!hasCallToAction && !hasQuestion && !hasSuggestion) {
      issues.push({
        type: 'missing_context',
        severity: 'low',
        suggestion: 'Add a clear next step or call to action',
      });
    }

    return issues;
  }

  // ---------------------------------------------------------------------------
  // SCORE CALCULATION
  // ---------------------------------------------------------------------------

  private calculateOverallScore(scores: QualityScores): number {
    let weightedSum = 0;
    
    for (const [key, weight] of Object.entries(DEFAULT_WEIGHTS)) {
      const score = Math.max(0, scores[key as keyof QualityScores]);
      weightedSum += score * weight;
    }

    return Math.round(weightedSum);
  }

  // ---------------------------------------------------------------------------
  // REVISION HELPERS
  // ---------------------------------------------------------------------------

  private generateSuggestions(issues: QualityIssue[]): string[] {
    return issues
      .filter(i => i.severity === 'high' || i.severity === 'medium')
      .map(i => i.suggestion);
  }

  private rewriteContent(
    content: string,
    issues: QualityIssue[],
    targetLanguage: LanguagePreference,
    targetTone: ToneSetting
  ): string {
    let rewritten = content;

    // Fix jargon
    for (const { pattern, simple } of JARGON_PATTERNS) {
      rewritten = rewritten.replace(pattern, simple);
    }

    // Reduce questions if too many
    const questionIssue = issues.find(i => i.type === 'too_many_questions');
    if (questionIssue) {
      const sentences = rewritten.split(/(?<=[.!?])\s+/);
      const questions = sentences.filter(s => s.includes('?'));
      const nonQuestions = sentences.filter(s => !s.includes('?'));
      
      // Keep first 2 questions
      rewritten = [...nonQuestions, ...questions.slice(0, 2)].join(' ');
    }

    // Truncate if too long
    const lengthIssue = issues.find(i => i.type === 'too_long');
    if (lengthIssue) {
      const words = rewritten.split(/\s+/);
      if (words.length > 200) {
        rewritten = words.slice(0, 180).join(' ') + '...';
      }
    }

    // Add tone elements
    if (targetTone === 'friendly' && !rewritten.includes('😊') && !rewritten.includes('!')) {
      rewritten = rewritten.replace(/\.$/, '! 😊');
    }

    // Add language alternative if needed
    if (targetLanguage === 'Hinglish') {
      // Check if English alternative is present
      if (!rewritten.includes('(') && !rewritten.includes('[')) {
        // Add a generic alternative prompt
        rewritten += '\n(Let me know if you need this in English!)';
      }
    }

    return rewritten;
  }
}

// Singleton instance
export const qualityGate = new QualityGate();
