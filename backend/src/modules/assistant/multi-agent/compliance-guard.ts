/**
 * ComplianceGuard Agent
 * Ensures all user-facing content complies with financial regulations and safety guidelines
 */

import { logger } from '../../../utils/logger.js';
import {
  MessageEnvelope,
  CompliancePayload,
  ComplianceViolation,
  createMessageEnvelope,
} from './message-envelope.schema.js';
import { messageBus } from './message-bus.js';

// =============================================================================
// COMPLIANCE RULES
// =============================================================================

type ComplianceDomain = 'investment' | 'credit' | 'insurance' | 'tax' | 'general';

interface ComplianceRule {
  id: string;
  domain: ComplianceDomain[];
  type: ComplianceViolation['type'];
  pattern: RegExp;
  severity: 'warning' | 'block';
  description: string;
  remediation: string;
}

const COMPLIANCE_RULES: ComplianceRule[] = [
  // Investment rules
  {
    id: 'INV001',
    domain: ['investment'],
    type: 'guarantee_claim',
    pattern: /\b(guaranteed|assured|definite|certain|sure|100%)\s*(returns?|profit|growth|gains?)/gi,
    severity: 'block',
    description: 'Claims guaranteed returns on investments',
    remediation: 'Replace with historical or projected returns with disclaimer',
  },
  {
    id: 'INV002',
    domain: ['investment'],
    type: 'guarantee_claim',
    pattern: /\b(risk[\s-]?free|no[\s-]?risk|safe[\s-]?investment|zero[\s-]?risk)/gi,
    severity: 'block',
    description: 'Claims investment is risk-free',
    remediation: 'All investments carry risk. Add appropriate risk disclosure.',
  },
  {
    id: 'INV003',
    domain: ['investment'],
    type: 'specific_recommendation',
    pattern: /\b(best|top|#1|number[\s-]?one|recommended)\s*(fund|stock|share|scheme|investment)/gi,
    severity: 'warning',
    description: 'Makes specific fund recommendations',
    remediation: 'Suggest fund categories instead of specific funds',
  },
  {
    id: 'INV004',
    domain: ['investment'],
    type: 'overconfidence',
    pattern: /\b(will|definitely|surely|must|certainly)\s*(grow|increase|appreciate|double|triple)/gi,
    severity: 'warning',
    description: 'Overconfident prediction about returns',
    remediation: 'Use conditional language: "may", "could", "historically"',
  },
  {
    id: 'INV005',
    domain: ['investment'],
    type: 'missing_disclaimer',
    pattern: /\b(invest|sip|mutual\s*fund|equity|portfolio)/gi,
    severity: 'warning',
    description: 'Investment content without disclaimer',
    remediation: 'Add SEBI disclaimer',
  },
  
  // Credit/Loan rules
  {
    id: 'CRE001',
    domain: ['credit'],
    type: 'guarantee_claim',
    pattern: /\b(instant|guaranteed|assured)\s*(approval|sanction|loan)/gi,
    severity: 'block',
    description: 'Claims guaranteed loan approval',
    remediation: 'Loan approval subject to eligibility criteria',
  },
  {
    id: 'CRE002',
    domain: ['credit'],
    type: 'overconfidence',
    pattern: /\b(lowest|cheapest|best)\s*(interest|rate|emi)/gi,
    severity: 'warning',
    description: 'Claims best interest rates',
    remediation: 'Add "based on current offers" or "rates may vary"',
  },
  
  // Privacy rules
  {
    id: 'PRI001',
    domain: ['general', 'investment', 'credit', 'insurance', 'tax'],
    type: 'privacy_risk',
    pattern: /\b(pan|aadhaar|passport)\s*:?\s*[A-Z0-9]{8,12}/gi,
    severity: 'block',
    description: 'Exposes sensitive ID numbers',
    remediation: 'Mask sensitive information: XXXX1234',
  },
  {
    id: 'PRI002',
    domain: ['general', 'investment', 'credit', 'insurance', 'tax'],
    type: 'privacy_risk',
    pattern: /\b(account|a\/c)\s*:?\s*\d{10,18}/gi,
    severity: 'block',
    description: 'Exposes full bank account numbers',
    remediation: 'Show only last 4 digits: XXXXXX1234',
  },
  
  // Regulated advice rules
  {
    id: 'REG001',
    domain: ['tax'],
    type: 'regulated_advice',
    pattern: /\b(you\s+should|you\s+must)\s*(file|pay|claim|deduct)\s*(tax|itr|gst)/gi,
    severity: 'warning',
    description: 'Gives specific tax advice',
    remediation: 'Add "consult a tax professional" disclaimer',
  },
  {
    id: 'REG002',
    domain: ['insurance'],
    type: 'regulated_advice',
    pattern: /\b(must|should)\s*(buy|take|get)\s*(insurance|policy|cover)/gi,
    severity: 'warning',
    description: 'Specific insurance purchase advice',
    remediation: 'Add "based on your individual needs" qualifier',
  },
];

// =============================================================================
// STANDARD DISCLAIMERS
// =============================================================================

const STANDARD_DISCLAIMERS: Record<ComplianceDomain, string[]> = {
  investment: [
    '⚠️ Disclaimer: This is educational information, not financial advice.',
    'Please consult a SEBI-registered Investment Advisor before making investment decisions.',
    'Mutual fund investments are subject to market risks. Read all scheme documents carefully.',
  ],
  credit: [
    '💳 Loan/credit approval is subject to eligibility criteria.',
    'Terms and conditions apply. Interest rates may vary.',
    'Please read all terms before applying.',
  ],
  insurance: [
    '🛡️ Insurance is subject to policy terms and conditions.',
    'Please read the policy document carefully before buying.',
    'Past claims history does not guarantee future benefits.',
  ],
  tax: [
    '📋 Tax information provided is for general guidance only.',
    'Tax laws are subject to change. Consult a qualified tax professional.',
    'Individual tax liability may vary based on specific circumstances.',
  ],
  general: [
    'ℹ️ The information provided is for reference only.',
    'Please verify with official sources before taking action.',
  ],
};

// =============================================================================
// COMPLIANCE GUARD CLASS
// =============================================================================

export class ComplianceGuard {
  constructor() {
    messageBus.subscribe('compliance_guard', this.handleMessage.bind(this));
  }

  async handleMessage(message: MessageEnvelope): Promise<MessageEnvelope | null> {
    if (message.messageType !== 'compliance_check') {
      return null;
    }

    const payload = message.payload as CompliancePayload;
    const contentToReview = payload.contentToReview;
    const domain = payload.domain;

    // Perform compliance check
    const result = this.checkCompliance(contentToReview, domain);

    return createMessageEnvelope(
      'compliance_guard',
      message.sender,
      'response',
      result,
      message.context,
      message.constraints
    );
  }

  /**
   * Main compliance check method
   */
  checkCompliance(content: string, domain: ComplianceDomain): CompliancePayload {
    const violations: ComplianceViolation[] = [];
    const requiredDisclaimers: string[] = [];

    // Check against all applicable rules
    for (const rule of COMPLIANCE_RULES) {
      if (!rule.domain.includes(domain) && !rule.domain.includes('general')) {
        continue;
      }

      const matches = content.match(rule.pattern);
      if (matches) {
        violations.push({
          type: rule.type,
          severity: rule.severity,
          description: rule.description,
          location: matches[0],
          remediation: rule.remediation,
        });
      }
    }

    // Check if disclaimer is needed
    const needsDisclaimer = this.needsDisclaimer(content, domain, violations);
    if (needsDisclaimer) {
      requiredDisclaimers.push(...this.getRequiredDisclaimers(domain));
    }

    // Check if there's a missing disclaimer violation but content has disclaimers
    const hasDisclaimer = this.hasDisclaimer(content);
    if (hasDisclaimer) {
      // Remove missing disclaimer violations if content already has disclaimers
      const filteredViolations = violations.filter(v => v.type !== 'missing_disclaimer');
      violations.length = 0;
      violations.push(...filteredViolations);
    }

    // Determine approval status
    const hasBlockingViolation = violations.some(v => v.severity === 'block');
    const approved = !hasBlockingViolation;

    // Generate revised content if violations exist
    let revisedContent: string | undefined;
    if (!approved || violations.length > 0) {
      revisedContent = this.generateRevisedContent(content, violations, requiredDisclaimers);
    }

    return {
      contentToReview: content,
      domain,
      violations,
      requiredDisclaimers,
      approved,
      revisedContent,
    };
  }

  // ---------------------------------------------------------------------------
  // HELPER METHODS
  // ---------------------------------------------------------------------------

  private needsDisclaimer(
    content: string,
    domain: ComplianceDomain,
    violations: ComplianceViolation[]
  ): boolean {
    // Always add disclaimer for investment content
    if (domain === 'investment') {
      return true;
    }

    // Add disclaimer if there are any violations
    if (violations.length > 0) {
      return true;
    }

    // Check if content discusses sensitive topics
    const sensitivePatterns: Record<ComplianceDomain, RegExp> = {
      investment: /\b(invest|fund|sip|returns|portfolio|equity|debt)\b/i,
      credit: /\b(loan|emi|credit|interest|borrow)\b/i,
      insurance: /\b(insurance|policy|premium|claim|cover)\b/i,
      tax: /\b(tax|itr|deduction|80c|exemption)\b/i,
      general: /$/,  // Never matches
    };

    const pattern = sensitivePatterns[domain];
    return pattern.test(content);
  }

  private hasDisclaimer(content: string): boolean {
    const disclaimerPatterns = [
      /disclaimer/i,
      /not\s+(financial|investment|tax)\s+advice/i,
      /consult\s+(a|your)\s+(advisor|professional)/i,
      /subject\s+to\s+market\s+risks/i,
      /terms\s+and\s+conditions\s+apply/i,
      /⚠️|💳|🛡️|📋|ℹ️/,
    ];

    return disclaimerPatterns.some(p => p.test(content));
  }

  private getRequiredDisclaimers(domain: ComplianceDomain): string[] {
    return STANDARD_DISCLAIMERS[domain] || STANDARD_DISCLAIMERS.general;
  }

  private generateRevisedContent(
    content: string,
    violations: ComplianceViolation[],
    disclaimers: string[]
  ): string {
    let revised = content;

    // Fix violations
    for (const violation of violations) {
      if (violation.severity === 'block') {
        revised = this.fixViolation(revised, violation);
      }
    }

    // Add disclaimers if not present
    if (!this.hasDisclaimer(revised) && disclaimers.length > 0) {
      revised += '\n\n' + disclaimers.join('\n');
    }

    return revised;
  }

  private fixViolation(content: string, violation: ComplianceViolation): string {
    let fixed = content;

    switch (violation.type) {
      case 'guarantee_claim':
        // Replace guarantee language with conditional language
        fixed = fixed
          .replace(/guaranteed\s+returns?/gi, 'historical returns')
          .replace(/assured\s+returns?/gi, 'projected returns')
          .replace(/definite\s+returns?/gi, 'expected returns')
          .replace(/risk[\s-]?free/gi, 'relatively lower risk')
          .replace(/no[\s-]?risk/gi, 'managed risk')
          .replace(/zero[\s-]?risk/gi, 'risk-managed');
        break;

      case 'specific_recommendation':
        // Replace specific recommendations with general guidance
        fixed = fixed
          .replace(/best\s+fund/gi, 'suitable fund category')
          .replace(/top\s+fund/gi, 'well-performing fund category')
          .replace(/#1\s+fund/gi, 'leading fund category')
          .replace(/recommended\s+fund/gi, 'fund category to consider');
        break;

      case 'overconfidence':
        // Replace certain language with conditional
        fixed = fixed
          .replace(/will\s+grow/gi, 'may grow')
          .replace(/will\s+increase/gi, 'could increase')
          .replace(/definitely\s+grow/gi, 'historically has grown')
          .replace(/surely\s+appreciate/gi, 'may appreciate');
        break;

      case 'privacy_risk':
        // Mask sensitive data
        fixed = fixed
          .replace(/([A-Z]{5}\d{4}[A-Z])/g, 'XXXXX$1'.slice(-4))  // PAN
          .replace(/(\d{12})/g, 'XXXXXXXX' + '$1'.slice(-4))  // Aadhaar
          .replace(/(\d{10,18})/g, 'XXXXXX' + '$1'.slice(-4));  // Account
        break;

      case 'regulated_advice':
        // Add qualifiers
        fixed = fixed
          .replace(/you\s+should\s+file/gi, 'you may consider filing')
          .replace(/you\s+must\s+pay/gi, 'you might need to pay')
          .replace(/must\s+buy\s+insurance/gi, 'may benefit from insurance');
        break;
    }

    return fixed;
  }

  // ---------------------------------------------------------------------------
  // PUBLIC UTILITY METHODS
  // ---------------------------------------------------------------------------

  /**
   * Quick check if content needs compliance review
   */
  needsReview(content: string): { needsReview: boolean; domains: ComplianceDomain[] } {
    const domains: ComplianceDomain[] = [];

    if (/\b(invest|fund|sip|returns|portfolio)\b/i.test(content)) {
      domains.push('investment');
    }
    if (/\b(loan|emi|credit|interest|borrow)\b/i.test(content)) {
      domains.push('credit');
    }
    if (/\b(insurance|policy|premium|claim)\b/i.test(content)) {
      domains.push('insurance');
    }
    if (/\b(tax|itr|deduction|exemption)\b/i.test(content)) {
      domains.push('tax');
    }

    return {
      needsReview: domains.length > 0,
      domains,
    };
  }

  /**
   * Get disclaimer for specific domain
   */
  getDisclaimer(domain: ComplianceDomain): string {
    return STANDARD_DISCLAIMERS[domain].join('\n');
  }

  /**
   * Validate content before sending to user
   */
  validateForUser(content: string, domain: ComplianceDomain): {
    isValid: boolean;
    issues: string[];
    suggestedContent: string;
  } {
    const result = this.checkCompliance(content, domain);
    
    return {
      isValid: result.approved,
      issues: result.violations.map(v => v.description),
      suggestedContent: result.revisedContent || content,
    };
  }
}

// Singleton instance
export const complianceGuard = new ComplianceGuard();
