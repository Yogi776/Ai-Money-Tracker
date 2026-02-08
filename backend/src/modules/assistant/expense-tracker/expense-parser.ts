/**
 * Expense Parser — extracts structured expense data from natural language.
 *
 * Strategy: regex + rules first, OpenAI fallback for low-confidence/unknown.
 * Handles patterns like:
 *   "food=250, transport=350"
 *   "lunch 200 and metro 60"
 *   "spent 500ish on snacks"
 *   "food 200 transport 100 entertainment 500"
 *   "coffee at starbucks 350"
 *   "uber to office 150"
 *   "paid 2000 for electricity bill"
 */

import { logger } from '../../../utils/logger.js';

export interface ParsedExpenseEntry {
  category?: string;
  amount?: number;
  note?: string;
  isApprox: boolean;
  confidence: number; // 0-1
}

export interface ParseResult {
  intent: ExpenseIntent;
  entries: ParsedExpenseEntry[];
  date?: string; // YYYY-MM-DD if detected
  currency?: string;
  rawQuery: string;
  correctionTarget?: {
    category?: string;
    entryId?: string;
    newAmount?: number;
    newCategory?: string;
  };
}

export type ExpenseIntent =
  | 'add_expense'
  | 'update_expense'
  | 'delete_expense'
  | 'show_summary'
  | 'confirm_yes'
  | 'confirm_edit'
  | 'confirm_cancel'
  | 'correction'
  | 'set_category'
  | 'unknown';

// ─── Category aliases ───────────────────────────────────────────
const CATEGORY_ALIASES: Record<string, string[]> = {
  'Food & Dining': ['food', 'lunch', 'dinner', 'breakfast', 'snack', 'snacks', 'coffee', 'tea', 'meal', 'eating', 'restaurant', 'biryani', 'pizza', 'burger', 'thali', 'swiggy', 'zomato', 'chai', 'dosa', 'idli'],
  'Transport': ['transport', 'uber', 'ola', 'cab', 'taxi', 'auto', 'rickshaw', 'metro', 'bus', 'fuel', 'petrol', 'diesel', 'gas', 'toll', 'parking', 'rapido', 'train'],
  'Shopping': ['shopping', 'amazon', 'flipkart', 'myntra', 'clothes', 'shoes', 'gadget', 'electronics', 'online', 'mall'],
  'Bills & Utilities': ['bill', 'bills', 'electricity', 'electric', 'water', 'gas', 'internet', 'wifi', 'broadband', 'phone', 'recharge', 'mobile', 'rent', 'maintenance', 'society'],
  'Entertainment': ['entertainment', 'movie', 'movies', 'netflix', 'hotstar', 'spotify', 'game', 'gaming', 'outing', 'party', 'concert', 'event'],
  'Healthcare': ['health', 'healthcare', 'medical', 'medicine', 'doctor', 'hospital', 'pharmacy', 'gym', 'fitness'],
  'Education': ['education', 'course', 'book', 'books', 'tuition', 'class', 'exam', 'study', 'udemy', 'coursera'],
  'Personal Care': ['personal', 'haircut', 'salon', 'spa', 'grooming', 'cosmetics', 'skincare'],
};

// ─── Intent detection keywords ──────────────────────────────────
const INTENT_KEYWORDS: Record<ExpenseIntent, RegExp[]> = {
  add_expense: [
    /\b(spent|paid|bought|cost|expense|charged|billed)\b/i,
    /\badd\b/i,
    /\blog\b/i,
    /\brecord\b/i,
    /^[\w\s]+=\d+/i, // "food=250" pattern
    /\b\d+\s*(on|for|at)\b/i, // "200 on food"
  ],
  update_expense: [
    /\bupdate\b/i,
    /\bedit\b/i,
    /\bchange\b/i,
    /\bmodify\b/i,
  ],
  delete_expense: [
    /\bdelete\b/i,
    /\bremove\b/i,
    /\bcancel\b/i,
    /\bundo\b/i,
  ],
  show_summary: [
    /\bsummary\b/i,
    /\bshow\b/i,
    /\blist\b/i,
    /\bhow much\b/i,
    /\btotal\b/i,
    /\bwhat did i spend\b/i,
    /\btoday's expenses?\b/i,
  ],
  confirm_yes: [
    /^(yes|y|yep|yeah|save|confirm|ok|sure|go ahead|do it|correct|right|looks good)$/i,
  ],
  confirm_edit: [
    /^(edit|change|no|modify|fix|wrong|incorrect)$/i,
    /\bactually\b/i,
  ],
  confirm_cancel: [
    /^(cancel|nevermind|never mind|forget it|nope|nah|discard|stop)$/i,
  ],
  correction: [
    /\bactually\b.*\bwas\b/i,
    /\bshould be\b/i,
    /\bchange.*to\b/i,
    /\bno\b.*\bit was\b/i,
    /\breplace\b/i,
  ],
  set_category: [
    /\bcategor(y|ize)\b/i,
    /\bput (it|this|that) (in|under)\b/i,
  ],
  unknown: [],
};

// ─── Parser class ───────────────────────────────────────────────
export class ExpenseParser {
  /**
   * Main parse method — extracts intent, entries, date, currency from text.
   */
  parse(text: string): ParseResult {
    const normalizedText = text.trim();
    const intent = this.detectIntent(normalizedText);
    const date = this.extractDate(normalizedText);
    const currency = this.extractCurrency(normalizedText);
    const entries = this.extractEntries(normalizedText);

    // Detect corrections
    let correctionTarget;
    if (intent === 'correction') {
      correctionTarget = this.extractCorrection(normalizedText);
    }

    return {
      intent,
      entries,
      date: date || undefined,
      currency: currency || undefined,
      rawQuery: normalizedText,
      correctionTarget,
    };
  }

  /**
   * Detect the primary intent from the message.
   */
  detectIntent(text: string): ExpenseIntent {
    // Check confirmation intents first (exact or near-exact match)
    for (const pattern of INTENT_KEYWORDS.confirm_yes) {
      if (pattern.test(text)) return 'confirm_yes';
    }
    for (const pattern of INTENT_KEYWORDS.confirm_cancel) {
      if (pattern.test(text)) return 'confirm_cancel';
    }

    // Correction (before confirm_edit since "actually" overlaps)
    for (const pattern of INTENT_KEYWORDS.correction) {
      if (pattern.test(text)) return 'correction';
    }

    for (const pattern of INTENT_KEYWORDS.confirm_edit) {
      if (pattern.test(text)) return 'confirm_edit';
    }

    // Priority order for non-confirmation intents
    const orderedIntents: ExpenseIntent[] = [
      'delete_expense',
      'update_expense',
      'show_summary',
      'set_category',
      'add_expense',
    ];

    for (const intent of orderedIntents) {
      for (const pattern of INTENT_KEYWORDS[intent]) {
        if (pattern.test(text)) return intent;
      }
    }

    // If text contains amounts + possible categories, assume add_expense
    const entries = this.extractEntries(text);
    if (entries.length > 0 && entries.some(e => e.amount)) {
      return 'add_expense';
    }

    return 'unknown';
  }

  /**
   * Extract date from text. Returns YYYY-MM-DD or null.
   */
  extractDate(text: string): string | null {
    const today = new Date();

    // "yesterday"
    if (/\byesterday\b/i.test(text)) {
      const d = new Date(today);
      d.setDate(d.getDate() - 1);
      return this.formatDate(d);
    }

    // "today"
    if (/\btoday\b/i.test(text)) {
      return this.formatDate(today);
    }

    // "day before yesterday"
    if (/\bday before yesterday\b/i.test(text)) {
      const d = new Date(today);
      d.setDate(d.getDate() - 2);
      return this.formatDate(d);
    }

    // YYYY-MM-DD
    const isoMatch = text.match(/(\d{4}-\d{2}-\d{2})/);
    if (isoMatch) return isoMatch[1];

    // DD/MM/YYYY or DD-MM-YYYY
    const dmyMatch = text.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (dmyMatch) {
      const day = parseInt(dmyMatch[1], 10);
      const month = parseInt(dmyMatch[2], 10);
      const year = parseInt(dmyMatch[3], 10);
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      }
    }

    // "last monday" etc.
    const lastDayMatch = text.match(/\blast\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i);
    if (lastDayMatch) {
      const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
      const targetDay = dayNames.indexOf(lastDayMatch[1].toLowerCase());
      const d = new Date(today);
      const currentDay = d.getDay();
      let diff = currentDay - targetDay;
      if (diff <= 0) diff += 7;
      d.setDate(d.getDate() - diff);
      return this.formatDate(d);
    }

    return null;
  }

  /**
   * Extract currency from text.
   */
  extractCurrency(text: string): string | null {
    if (/(\$|usd)/i.test(text)) return 'USD';
    if (/€/i.test(text)) return 'EUR';
    if (/(£|gbp)/i.test(text)) return 'GBP';
    if (/(₹|rs\.?|inr|rupee)/i.test(text)) return 'INR';
    return null; // Default will be INR
  }

  /**
   * Extract expense entries from text. This is the core parsing logic.
   */
  extractEntries(text: string): ParsedExpenseEntry[] {
    const entries: ParsedExpenseEntry[] = [];

    // Pattern 1: "category=amount" (e.g. "food=250, transport=350")
    const equalsPattern = /(\w[\w\s]*?)\s*=\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)/g;
    let match;
    while ((match = equalsPattern.exec(text)) !== null) {
      const category = this.resolveCategory(match[1].trim());
      const amount = this.parseAmount(match[2]);
      if (amount) {
        entries.push({ category, amount, isApprox: false, confidence: 0.95 });
      }
    }
    if (entries.length > 0) return entries;

    // Pattern 2: "item amount and item amount" (e.g. "lunch 200 and metro 60")
    const itemAmountPattern = /(\b[a-zA-Z][\w\s]*?)\s+(?:₹|rs\.?\s*)?(\d+(?:,\d{3})*(?:\.\d{1,2})?)(ish)?\b/gi;
    const textClean = text
      .replace(/\b(spent|paid|bought|cost|on|for|at|was|is|about|around|approximately|approx)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    while ((match = itemAmountPattern.exec(textClean)) !== null) {
      const rawName = match[1].trim().toLowerCase();
      // Skip noise words
      if (['and', 'then', 'also', 'plus', 'with', 'the', 'a', 'an', 'i', 'my', 'some'].includes(rawName)) continue;
      const category = this.resolveCategory(rawName);
      const amount = this.parseAmount(match[2]);
      const isApprox = !!match[3];
      if (amount && category) {
        entries.push({ category, amount, note: rawName !== category?.toLowerCase() ? rawName : undefined, isApprox, confidence: 0.8 });
      }
    }
    if (entries.length > 0) return entries;

    // Pattern 3: "spent X on Y" or "paid X for Y" or "X at Y"
    const spentOnPattern = /(?:spent|paid|cost)\s+(?:₹|rs\.?\s*)?(\d+(?:,\d{3})*(?:\.\d{1,2})?)(ish)?\s+(?:on|for|at)\s+(.+?)(?:\s*$|\s*,|\s+and\s+)/gi;
    while ((match = spentOnPattern.exec(text)) !== null) {
      const amount = this.parseAmount(match[1]);
      const isApprox = !!match[2];
      const rawName = match[3].trim();
      const category = this.resolveCategory(rawName);
      if (amount) {
        entries.push({ category, amount, note: rawName, isApprox, confidence: 0.85 });
      }
    }
    if (entries.length > 0) return entries;

    // Pattern 4: "amount category" (e.g. "₹200 food", "200 transport")
    const amountCatPattern = /(?:₹|rs\.?\s*)?(\d+(?:,\d{3})*(?:\.\d{1,2})?)(ish)?\s+(?:on\s+|for\s+)?(\b[a-zA-Z][\w\s]*?\b)/gi;
    while ((match = amountCatPattern.exec(text)) !== null) {
      const amount = this.parseAmount(match[1]);
      const isApprox = !!match[2];
      const rawName = match[3].trim().toLowerCase();
      if (['on', 'for', 'at', 'and', 'the', 'a', 'today', 'yesterday'].includes(rawName)) continue;
      const category = this.resolveCategory(rawName);
      if (amount && category) {
        entries.push({ category, amount, note: rawName !== category?.toLowerCase() ? rawName : undefined, isApprox, confidence: 0.7 });
      }
    }
    if (entries.length > 0) return entries;

    // Pattern 5: Just a bare amount with no category (will need follow-up)
    const bareAmount = text.match(/(?:₹|rs\.?\s*)?(\d+(?:,\d{3})*(?:\.\d{1,2})?)(ish)?/i);
    if (bareAmount) {
      const amount = this.parseAmount(bareAmount[1]);
      const isApprox = !!bareAmount[2];
      if (amount && amount > 0) {
        entries.push({ amount, isApprox, confidence: 0.5 });
      }
    }

    return entries;
  }

  /**
   * Resolve a raw text string to a known category name.
   */
  resolveCategory(raw: string): string | undefined {
    const lower = raw.toLowerCase().trim();

    for (const [categoryName, aliases] of Object.entries(CATEGORY_ALIASES)) {
      if (aliases.some(a => lower.includes(a) || a.includes(lower))) {
        return categoryName;
      }
    }

    // Return capitalized raw string if no match (user can confirm)
    if (lower.length > 1 && lower.length < 50) {
      return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
    }

    return undefined;
  }

  /**
   * Parse a comma-formatted number string to a number.
   */
  private parseAmount(raw: string): number | undefined {
    const cleaned = raw.replace(/,/g, '');
    const num = parseFloat(cleaned);
    if (isNaN(num) || num <= 0 || num > 999_999_999_999.99) return undefined;
    return Math.round(num * 100) / 100;
  }

  /**
   * Extract correction details from a correction message.
   */
  private extractCorrection(text: string): ParseResult['correctionTarget'] {
    // "actually food was 300"
    const match1 = text.match(/(?:actually|no)\s+(\w+)\s+(?:was|is|should be)\s+(?:₹|rs\.?\s*)?(\d+)/i);
    if (match1) {
      return {
        category: this.resolveCategory(match1[1]),
        newAmount: this.parseAmount(match1[2]),
      };
    }

    // "change food to 300"
    const match2 = text.match(/(?:change|update|replace)\s+(\w+)\s+to\s+(?:₹|rs\.?\s*)?(\d+)/i);
    if (match2) {
      return {
        category: this.resolveCategory(match2[1]),
        newAmount: this.parseAmount(match2[2]),
      };
    }

    return undefined;
  }

  /**
   * Format a Date object to YYYY-MM-DD.
   */
  private formatDate(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  /**
   * Enhanced parse with AI fallback.
   * Uses regex first (fast), falls back to OpenAI when:
   * - Intent is 'unknown'
   * - All entries have confidence < 0.6
   * - No entries extracted but the text looks expense-related
   */
  async parseWithAIFallback(text: string): Promise<ParseResult> {
    const regexResult = this.parse(text);

    // Regex was confident — return immediately
    const avgConfidence = regexResult.entries.length > 0
      ? regexResult.entries.reduce((sum, e) => sum + e.confidence, 0) / regexResult.entries.length
      : 0;

    if (regexResult.intent !== 'unknown' && avgConfidence >= 0.6) {
      return regexResult;
    }

    // For confirmation/cancel/edit intents, regex is authoritative
    if (['confirm_yes', 'confirm_cancel', 'confirm_edit', 'correction', 'set_category'].includes(regexResult.intent)) {
      return regexResult;
    }

    // Try AI fallback
    try {
      const aiResult = await this.callAIParser(text);
      if (aiResult && aiResult.entries.length > 0) {
        logger.info({ text, aiEntries: aiResult.entries.length }, 'AI parser fallback used');
        return aiResult;
      }
    } catch (err) {
      logger.warn({ err, text }, 'AI parser fallback failed, using regex result');
    }

    return regexResult;
  }

  /**
   * Call OpenAI to parse expense text using function calling.
   * Returns null if OpenAI is not available.
   */
  private async callAIParser(text: string): Promise<ParseResult | null> {
    // Dynamic import to avoid circular deps and keep parser lightweight
    let OpenAI;
    try {
      const mod = await import('openai');
      OpenAI = mod.default;
    } catch {
      return null;
    }

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return null;

    const client = new OpenAI({ apiKey });

    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    const response = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: `You extract expense data from natural language. Today is ${todayStr}. Return JSON only.`,
        },
        {
          role: 'user',
          content: `Parse this expense message: "${text}"

Return JSON:
{
  "intent": "add_expense" | "show_summary" | "update_expense" | "delete_expense" | "unknown",
  "entries": [{ "category": "string", "amount": number, "note": "string or null", "isApprox": boolean }],
  "date": "YYYY-MM-DD or null",
  "currency": "INR" | "USD" | "EUR" | "GBP" | null
}`,
        },
      ],
      response_format: { type: 'json_object' },
      max_tokens: 300,
      temperature: 0,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) return null;

    const parsed = JSON.parse(content);

    return {
      intent: parsed.intent || 'unknown',
      entries: (parsed.entries || []).map((e: { category?: string; amount?: number; note?: string; isApprox?: boolean }) => ({
        category: e.category || undefined,
        amount: e.amount || undefined,
        note: e.note || undefined,
        isApprox: e.isApprox || false,
        confidence: 0.9, // AI results are high confidence
      })),
      date: parsed.date || undefined,
      currency: parsed.currency || undefined,
      rawQuery: text,
    };
  }
}

export const expenseParser = new ExpenseParser();
