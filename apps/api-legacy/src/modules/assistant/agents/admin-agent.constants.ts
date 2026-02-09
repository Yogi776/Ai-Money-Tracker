/**
 * Admin Agent Constants
 * Language patterns, stage indicators, disclaimers, and configuration
 */

import type { SupportedLanguage, ConversationStage } from './admin-agent.schema.js';

// =============================================================================
// LANGUAGE DETECTION PATTERNS
// =============================================================================

/**
 * Script-based language detection patterns
 */
export const LANGUAGE_SCRIPT_PATTERNS: Record<string, RegExp> = {
  hindi: /[\u0900-\u097F]/,           // Devanagari script
  marathi: /[\u0900-\u097F].*(?:आहे|करा|पैसे|माझे|तुमचे)/,
  tamil: /[\u0B80-\u0BFF]/,           // Tamil script
  telugu: /[\u0C00-\u0C7F]/,          // Telugu script
  kannada: /[\u0C80-\u0CFF]/,         // Kannada script
  bengali: /[\u0980-\u09FF]/,         // Bengali script
};

/**
 * Hinglish detection keywords (Hindi words in Latin script)
 */
export const HINGLISH_KEYWORDS = [
  // Common words
  'kya', 'kaise', 'kitna', 'kitne', 'mera', 'mere', 'meri',
  'hai', 'hain', 'tha', 'the', 'thi',
  'karna', 'karo', 'kar', 'chahiye', 'chahte',
  // Question words
  'kaun', 'kab', 'kaha', 'kyu', 'kyun',
  // Finance-related
  'paisa', 'paise', 'rupee', 'rupaye', 'kharch', 'kharcha',
  'bachat', 'loan', 'emi', 'sip',
  // Common verbs/phrases
  'dekho', 'batao', 'bolo', 'dikhao', 'samjhao',
  'accha', 'theek', 'sahi', 'galat',
  'abhi', 'kal', 'parso', 'aaj',
  'bahut', 'thoda', 'zyada', 'kam',
  'haan', 'nahi', 'mat',
  // Connectors
  'aur', 'ya', 'lekin', 'par', 'toh', 'bhi',
];

/**
 * English financial keywords
 */
export const ENGLISH_FINANCIAL_KEYWORDS = [
  'spend', 'spending', 'spent', 'expense', 'expenses',
  'budget', 'save', 'saving', 'savings',
  'investment', 'invest', 'mutual fund', 'sip',
  'subscription', 'recurring', 'monthly',
  'income', 'salary', 'earn', 'earning',
  'forecast', 'predict', 'analysis', 'analyze',
];

// =============================================================================
// CONVERSATION STAGE INDICATORS
// =============================================================================

/**
 * Keywords/patterns that indicate conversation stage
 */
export const STAGE_INDICATORS: Record<ConversationStage, string[]> = {
  onboarding: [
    'first time', 'new here', 'just started', 'getting started',
    'hello', 'hi', 'hey', 'namaste', 'namaskar',
    'what can you do', 'help me', 'how do you work',
    'introduce', 'explain yourself',
  ],
  data_collection: [
    'my income', 'i earn', 'my salary', 'my budget',
    'i spend', 'my expenses', 'monthly',
    'i make', 'per month', 'yearly', 'annually',
    'i am', 'my age', 'years old',
  ],
  insight_delivery: [
    'show me', 'analyze', 'analysis', 'what is', 'how much',
    'tell me', 'breakdown', 'summary', 'report',
    'compare', 'trend', 'pattern',
  ],
  action: [
    'cancel', 'reduce', 'invest', 'save', 'start', 'stop',
    'cut', 'increase', 'change', 'set up', 'create',
    'i want to', 'help me to', 'can you',
  ],
  follow_up: [
    'also', 'what else', 'another', 'more', 'anything else',
    'and', 'additionally', 'besides', 'furthermore',
    'what about', 'how about',
  ],
};

// =============================================================================
// COMPLIANCE DISCLAIMERS
// =============================================================================

/**
 * Compliance disclaimers by topic
 */
export const DISCLAIMERS: Record<string, string> = {
  investment: 'This is for educational purposes only. Please consult a SEBI-registered Investment Advisor before making investment decisions.',
  credit: 'This is general information, not credit advice. Please consult a qualified financial professional.',
  subscription_cancel: 'I can help identify subscriptions, but you\'ll need to cancel them directly with the provider, app store, or bank.',
  tax: 'This is general information. Please consult a Chartered Accountant (CA) for tax-specific advice.',
  insurance: 'Please consult a licensed insurance advisor for specific insurance recommendations.',
  legal: 'This is not legal advice. Please consult a qualified legal professional.',
};

/**
 * Keywords that trigger specific disclaimers
 */
export const DISCLAIMER_TRIGGERS: Record<string, string[]> = {
  investment: ['invest', 'sip', 'mutual fund', 'stock', 'portfolio', 'returns', 'nifty', 'sensex'],
  credit: ['loan', 'emi', 'credit', 'debt', 'borrow', 'interest rate'],
  subscription_cancel: ['cancel subscription', 'stop subscription', 'unsubscribe', 'remove subscription'],
  tax: ['tax', 'tds', 'gst', 'income tax', 'capital gains', '80c', '80d'],
  insurance: ['insurance', 'lic', 'term plan', 'health cover'],
};

// =============================================================================
// INDIAN LOCALIZATION
// =============================================================================

/**
 * Indian financial terms and localization
 */
export const INDIAN_TERMS = {
  currency: {
    symbol: '₹',
    name: 'rupees',
    code: 'INR',
    format: 'en-IN', // Lakh/Crore system
  },
  paymentMethods: [
    'UPI', 'NEFT', 'IMPS', 'RTGS',
    'Paytm', 'PhonePe', 'GPay', 'BHIM',
    'Credit Card', 'Debit Card', 'Net Banking',
  ],
  emiTerms: ['EMI', 'loan', 'installment', 'tenure', 'principal', 'interest'],
  investmentTerms: ['SIP', 'mutual fund', 'FD', 'PPF', 'NPS', 'ELSS', 'Nifty', 'Sensex', 'equity', 'debt fund'],
  incomeTerms: ['salary', 'in-hand', 'CTC', 'take-home', 'gross', 'net', 'basic', 'DA', 'HRA'],
  taxTerms: ['TDS', 'advance tax', 'ITR', '80C', '80D', 'HRA exemption'],
} as const;

// =============================================================================
// QUESTION GENERATION RULES
// =============================================================================

/**
 * Rules for question generation
 */
export const QUESTION_RULES = {
  /** Maximum words per question */
  maxWords: 18,
  /** Maximum questions per turn */
  maxQuestionsPerTurn: 2,
  /** Preferred fields to ask first (priority order) */
  preferredFields: [
    'monthly_income',
    'monthly_investable_amount',
    'age',
    'risk_tolerance',
    'financial_goal',
    'emergency_fund_status',
  ],
  /** Fields that are sensitive (ask carefully) */
  sensitiveFields: [
    'exact_salary',
    'bank_account',
    'pan_number',
    'aadhar',
    'password',
    'otp',
  ],
} as const;

/**
 * Question templates by target field
 */
export const QUESTION_TEMPLATES: Record<string, { simple: string; friendly: string; formal: string }> = {
  monthly_income: {
    simple: 'What\'s your monthly income?',
    friendly: 'Quick one - roughly how much do you earn monthly?',
    formal: 'May I know your approximate monthly income?',
  },
  monthly_investable_amount: {
    simple: 'How much can you invest monthly?',
    friendly: 'How much could you comfortably set aside each month?',
    formal: 'What amount would you like to invest on a monthly basis?',
  },
  age: {
    simple: 'How old are you?',
    friendly: 'What\'s your age? (Helps with investment suggestions)',
    formal: 'May I know your age for personalized recommendations?',
  },
  risk_tolerance: {
    simple: 'Are you okay with some risk for higher returns?',
    friendly: 'When it comes to investing, do you prefer playing it safe or going for growth?',
    formal: 'What is your preferred risk tolerance level for investments?',
  },
  financial_goal: {
    simple: 'What are you saving for?',
    friendly: 'Any big goals you\'re saving towards? House, retirement, vacation?',
    formal: 'What are your primary financial objectives?',
  },
  emergency_fund_status: {
    simple: 'Do you have an emergency fund?',
    friendly: 'Got any savings set aside for emergencies?',
    formal: 'Do you currently maintain an emergency fund?',
  },
};

// =============================================================================
// AGENT ROUTING PRIORITY
// =============================================================================

/**
 * Agent priority for routing (lower = higher priority)
 */
export const AGENT_ROUTING_PRIORITY: string[] = [
  'data_analyst',      // Priority 1 - For data queries
  'subscription',      // Priority 2 - For subscription queries
  'forecast',          // Priority 2 - For predictions
  'investment',        // Priority 2 - For investment advice
  'cost_saving',       // Priority 3 - For savings suggestions
  'goal',              // Priority 3 - For goal tracking
  'cost_optimization', // Priority 4 - For optimization plans
  'scenario',          // Priority 4 - For what-if scenarios
  'advisor',           // Priority 5 - For general advice
  'benchmark',         // Priority 5 - For comparisons
];

/**
 * Default fallback agents by primary agent
 */
export const FALLBACK_AGENTS: Record<string, string> = {
  data_analyst: 'advisor',
  subscription: 'cost_saving',
  forecast: 'data_analyst',
  investment: 'advisor',
  cost_saving: 'advisor',
  goal: 'advisor',
  cost_optimization: 'cost_saving',
  scenario: 'forecast',
  advisor: 'data_analyst',
  benchmark: 'advisor',
};

// =============================================================================
// LANGUAGE OUTPUT MAPPING
// =============================================================================

/**
 * Language code to display name mapping
 */
export const LANGUAGE_DISPLAY_NAMES: Record<SupportedLanguage, string> = {
  English: 'English',
  Hindi: 'हिंदी',
  Hinglish: 'Hinglish',
  Marathi: 'मराठी',
  Tamil: 'தமிழ்',
  Telugu: 'తెలుగు',
  Kannada: 'ಕನ್ನಡ',
  Bengali: 'বাংলা',
  Gujarati: 'ગુજરાતી',
};

/**
 * Default language alternatives by detected language
 */
export const LANGUAGE_ALTERNATIVES: Record<SupportedLanguage, SupportedLanguage[]> = {
  English: ['Hinglish', 'Hindi'],
  Hindi: ['Hinglish', 'English'],
  Hinglish: ['English', 'Hindi'],
  Marathi: ['Hindi', 'English'],
  Tamil: ['English', 'Hinglish'],
  Telugu: ['English', 'Hinglish'],
  Kannada: ['English', 'Hinglish'],
  Bengali: ['English', 'Hinglish'],
  Gujarati: ['Hindi', 'English'],
};

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Format amount in Indian style (Lakhs/Crores)
 */
export function formatIndianCurrency(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

/**
 * Enforce word limit on a string
 */
export function enforceWordLimit(text: string, maxWords: number): string {
  const words = text.split(/\s+/);
  if (words.length <= maxWords) return text;
  return words.slice(0, maxWords).join(' ') + '...';
}
