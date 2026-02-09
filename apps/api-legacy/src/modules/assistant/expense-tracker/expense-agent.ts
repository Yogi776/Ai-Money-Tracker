/**
 * ExpenseAgent — Two-way conversational expense tracking agent.
 *
 * State machine flow:
 *   IDLE → user sends expense → parse → missing fields?
 *     YES → COLLECTING_MISSING_FIELDS → ask questions → loop
 *     NO  → AWAITING_CONFIRMATION → show confirmation → user says yes/edit/cancel
 *       yes    → save → SAVED → reply → IDLE
 *       edit   → COLLECTING_MISSING_FIELDS
 *       cancel → IDLE
 *
 * Handles: add, update, correct, delete, show summary, thanks, farewell, help.
 */

import { logger } from '../../../utils/logger.js';
import { expenseParser, type ParsedExpenseEntry } from './expense-parser.js';
import {
  conversationStateManager,
  type UserSession,
  type PendingEntry,
  type ConversationState,
} from './conversation-state.js';
import {
  upsertExpenses,
  getDailySummary,
  getFrequentCategories,
} from './expense-tools.js';
import {
  QUESTION_TEMPLATES,
  getSaveResponse,
  getCancelResponse,
  getThanksResponse,
  getFarewellResponse,
  getHelpResponse,
  getMicroTip,
  getIdleQuickReplies,
  getSavedQuickReplies,
  getSummaryQuickReplies,
} from './prompts.js';
import { getTodayAnalytics } from './daily-analytics.js';

// ─── Response type ──────────────────────────────────────────────

export interface ExpenseAgentResponse {
  text: string;
  /** Structured data for the frontend to render rich UI */
  data?: {
    type: 'confirmation' | 'summary' | 'saved' | 'error' | 'question' | 'correction' | 'farewell';
    entries?: Array<{ category: string; amount: number; note?: string; id?: string }>;
    date?: string;
    total?: number;
    /** Quick-reply buttons for the frontend */
    quickReplies?: string[];
    /** Suggested categories for selection */
    suggestedCategories?: string[];
    /** Micro-tip to display below the message */
    microTip?: string;
  };
  /** Current conversation state (for frontend state tracking) */
  state: ConversationState;
}

// ─── Social intent detection ─────────────────────────────────────

const THANKS_PATTERNS = [
  /^thank(s|\s*you)/i,
  /^ty$/i,
  /^thx$/i,
  /^thanks?\s*(a\s*lot|so\s*much|buddy|pal|mate)?$/i,
  /\bthank\s*you\b/i,
];

const FAREWELL_PATTERNS = [
  /^(bye|goodbye|good\s*bye|see\s*ya|see\s*you|later|cya|ttyl)$/i,
  /^(done|i'?m\s*done|that'?s\s*all|all\s*done|finished|nothing\s*else)$/i,
  /^done\s*for\s*(now|today)$/i,
  /^(good\s*night|gn|have\s*a\s*good)$/i,
];

const HELP_PATTERNS = [
  /^help$/i,
  /^how\s*(do|does|to)\b/i,
  /^what\s*can\s*you\s*do/i,
  /\bhelp\s*me\b/i,
];

function detectSocialIntent(text: string): 'thanks' | 'farewell' | 'help' | null {
  const t = text.trim();
  for (const p of THANKS_PATTERNS) { if (p.test(t)) return 'thanks'; }
  for (const p of FAREWELL_PATTERNS) { if (p.test(t)) return 'farewell'; }
  for (const p of HELP_PATTERNS) { if (p.test(t)) return 'help'; }
  return null;
}

// ─── Agent ──────────────────────────────────────────────────────

export class ExpenseAgent {
  /**
   * Main entry point — processes a user message in the context of the expense conversation.
   */
  async processMessage(userId: string, message: string): Promise<ExpenseAgentResponse> {
    const session = conversationStateManager.getSession(userId);

    // Check for social intents first (thanks, bye, help) — applies in any state
    const socialIntent = detectSocialIntent(message);
    if (socialIntent && session.state === 'IDLE') {
      return this.handleSocialIntent(userId, socialIntent);
    }
    // Also handle farewell/thanks in SAVED state
    if (socialIntent && session.state === 'SAVED') {
      conversationStateManager.resetSession(userId);
      return this.handleSocialIntent(userId, socialIntent);
    }

    const parsed = await expenseParser.parseWithAIFallback(message);

    logger.info({
      userId,
      state: session.state,
      intent: parsed.intent,
      entriesFound: parsed.entries.length,
      date: parsed.date,
    }, 'ExpenseAgent processing message');

    // Route based on current state + detected intent
    switch (session.state) {
      case 'IDLE':
        return this.handleIdle(userId, session, parsed);

      case 'COLLECTING_MISSING_FIELDS':
        return this.handleCollecting(userId, session, message, parsed);

      case 'AWAITING_CONFIRMATION':
        return this.handleConfirmation(userId, session, parsed);

      case 'AWAITING_CORRECTION_CHOICE':
        return this.handleCorrectionChoice(userId, session, message);

      case 'SAVED':
        // Reset and process as new
        conversationStateManager.resetSession(userId);
        return this.handleIdle(userId, conversationStateManager.getSession(userId), parsed);

      default:
        conversationStateManager.resetSession(userId);
        return this.reply('Something went wrong. Let\'s start fresh. How can I help?', 'IDLE');
    }
  }

  // ─── Social intent handler ─────────────────────────────────────

  private async handleSocialIntent(userId: string, intent: 'thanks' | 'farewell' | 'help'): Promise<ExpenseAgentResponse> {
    switch (intent) {
      case 'thanks':
        return this.reply(
          getThanksResponse(),
          'IDLE',
          { type: 'question', quickReplies: getIdleQuickReplies() }
        );

      case 'farewell': {
        // Get today's stats for a personalized farewell
        let todayCount = 0;
        let todayTotal = 0;
        try {
          const todayData = await getTodayAnalytics(userId);
          todayCount = todayData.count;
          todayTotal = todayData.total;
        } catch { /* ignore */ }

        return this.reply(
          getFarewellResponse({ todayCount, todayTotal }),
          'IDLE',
          { type: 'farewell' }
        );
      }

      case 'help':
        return this.reply(
          getHelpResponse(),
          'IDLE',
          { type: 'question', quickReplies: ['Add expense', "Today's summary", 'Done for now'] }
        );
    }
  }

  // ─── State handlers ─────────────────────────────────────────

  /**
   * IDLE: Detect intent and route accordingly.
   */
  private async handleIdle(userId: string, session: UserSession, parsed: ReturnType<typeof expenseParser.parse>): Promise<ExpenseAgentResponse> {
    session.lastMessageIntent = parsed.intent;

    switch (parsed.intent) {
      case 'add_expense':
        return this.startAddExpense(userId, session, parsed);

      case 'show_summary':
        return this.handleShowSummary(userId, parsed);

      case 'delete_expense':
        return this.reply(
          'Which expense would you like to delete? Please show me today\'s summary first, or tell me the details.',
          'IDLE',
          { type: 'question', quickReplies: ['Show today\'s expenses', 'Cancel'] }
        );

      case 'update_expense':
      case 'correction':
        return this.reply(
          'What would you like to change? Tell me the category and new amount (e.g., "change food to 300").',
          'IDLE',
          { type: 'question' }
        );

      case 'unknown':
        // If we detected entries despite unknown intent, treat as add
        if (parsed.entries.length > 0) {
          return this.startAddExpense(userId, session, parsed);
        }
        return this.reply(
          'I can help you log expenses, show summaries, or manage entries. Try something like:\n- "lunch 200 and metro 60"\n- "spent 500 on groceries"\n- "show today\'s expenses"',
          'IDLE',
          { type: 'question', quickReplies: getIdleQuickReplies() }
        );

      default:
        return this.reply(
          'How can I help you with your expenses today?',
          'IDLE',
          { type: 'question', quickReplies: getIdleQuickReplies() }
        );
    }
  }

  /**
   * Start the add-expense flow: parse entries, identify missing fields, ask or confirm.
   */
  private async startAddExpense(userId: string, session: UserSession, parsed: ReturnType<typeof expenseParser.parse>): Promise<ExpenseAgentResponse> {
    // Set date
    session.pendingDate = parsed.date || null;
    session.pendingCurrency = parsed.currency || 'INR';

    // Convert parsed entries to pending entries
    const pendingEntries: PendingEntry[] = parsed.entries.map(entry => ({
      ...entry,
      missingFields: this.identifyMissingFields(entry),
    }));

    // If no entries were parsed at all, we need to ask what they spent
    if (pendingEntries.length === 0) {
      pendingEntries.push({
        isApprox: false,
        confidence: 0,
        missingFields: ['category', 'amount'],
      });
    }

    session.pendingEntries = pendingEntries;
    conversationStateManager.updateSession(userId, { state: 'COLLECTING_MISSING_FIELDS' });

    return this.askNextQuestion(userId);
  }

  /**
   * COLLECTING_MISSING_FIELDS: User is answering follow-up questions.
   */
  private async handleCollecting(userId: string, session: UserSession, message: string, parsed: ReturnType<typeof expenseParser.parse>): Promise<ExpenseAgentResponse> {
    // Check for cancel
    if (parsed.intent === 'confirm_cancel') {
      conversationStateManager.resetSession(userId);
      return this.reply(getCancelResponse(), 'IDLE', { type: 'question', quickReplies: getIdleQuickReplies() });
    }

    // Check if the user is providing a missing field value
    const missing = conversationStateManager.getNextMissingField(userId);

    if (missing) {
      switch (missing.field) {
        case 'date': {
          // User is providing a date
          const extractedDate = parsed.date || this.tryParseDate(message);
          if (extractedDate) {
            session.pendingDate = extractedDate;
          } else {
            // Assume today
            session.pendingDate = this.formatDate(new Date());
          }
          break;
        }

        case 'category': {
          // User is picking/typing a category
          const entry = session.pendingEntries[missing.entryIndex];
          if (entry) {
            // Check if user typed a number (picking from suggestions)
            const numMatch = message.match(/^(\d)$/);
            const categories = await getFrequentCategories(userId);
            if (numMatch && categories.length > 0) {
              const idx = parseInt(numMatch[1], 10) - 1;
              if (idx >= 0 && idx < categories.length) {
                entry.category = categories[idx];
              }
            } else {
              // Resolve from text
              entry.category = expenseParser.resolveCategory(message.trim()) || message.trim();
            }
            entry.missingFields = entry.missingFields.filter(f => f !== 'category');
          }
          break;
        }

        case 'amount': {
          // User is providing an amount
          const entry = session.pendingEntries[missing.entryIndex];
          if (entry) {
            const amountMatch = message.match(/(\d+(?:,\d{3})*(?:\.\d{1,2})?)/);
            if (amountMatch) {
              entry.amount = parseFloat(amountMatch[1].replace(/,/g, ''));
              entry.missingFields = entry.missingFields.filter(f => f !== 'amount');
            }
          }
          break;
        }
      }
    } else {
      // No missing fields but user sent a message — might be adding more entries
      if (parsed.entries.length > 0) {
        const newEntries: PendingEntry[] = parsed.entries.map(e => ({
          ...e,
          missingFields: this.identifyMissingFields(e),
        }));
        session.pendingEntries.push(...newEntries);
      }
    }

    // Check if everything is complete
    if (conversationStateManager.allFieldsComplete(userId)) {
      return this.showConfirmation(userId);
    }

    // Ask next question
    return this.askNextQuestion(userId);
  }

  /**
   * AWAITING_CONFIRMATION: User says yes, edit, or cancel.
   */
  private async handleConfirmation(userId: string, session: UserSession, parsed: ReturnType<typeof expenseParser.parse>): Promise<ExpenseAgentResponse> {
    switch (parsed.intent) {
      case 'confirm_yes':
        return this.saveEntries(userId);

      case 'confirm_edit':
      case 'correction': {
        // If correction has a specific target, apply it
        if (parsed.correctionTarget) {
          return this.applyCorrection(userId, session, parsed.correctionTarget);
        }
        // Otherwise go back to collecting
        conversationStateManager.transition(userId, 'COLLECTING_MISSING_FIELDS');
        return this.reply(
          'What would you like to change? You can say "change food to 300" or specify a new entry.',
          'COLLECTING_MISSING_FIELDS',
          { type: 'question' }
        );
      }

      case 'confirm_cancel':
        conversationStateManager.resetSession(userId);
        return this.reply(getCancelResponse(), 'IDLE', { type: 'question', quickReplies: getIdleQuickReplies() });

      default: {
        // Maybe user is directly providing a correction like "food 300"
        if (parsed.entries.length > 0 || parsed.correctionTarget) {
          return this.applyCorrection(userId, session, parsed.correctionTarget || {
            category: parsed.entries[0]?.category,
            newAmount: parsed.entries[0]?.amount,
          });
        }
        return this.reply(
          'Please confirm: **yes** to save, **edit** to change, or **cancel** to discard.',
          'AWAITING_CONFIRMATION',
          { type: 'question', quickReplies: ['Yes', 'Edit', 'Cancel'] }
        );
      }
    }
  }

  /**
   * AWAITING_CORRECTION_CHOICE: User picks "replace" or "add".
   */
  private async handleCorrectionChoice(userId: string, session: UserSession, message: string): Promise<ExpenseAgentResponse> {
    const lower = message.toLowerCase().trim();

    if (lower.includes('replace') || lower === '1' || lower === 'yes') {
      // Replace the existing entry
      if (session.correctionTarget !== undefined) {
        const entry = session.pendingEntries[session.correctionTarget.entryIndex];
        if (entry && session.correctionTarget.newAmount) {
          entry.amount = session.correctionTarget.newAmount;
        }
        if (entry && session.correctionTarget.category) {
          entry.category = session.correctionTarget.category;
        }
      }
      session.correctionTarget = undefined;
      return this.showConfirmation(userId);
    }

    if (lower.includes('add') || lower === '2') {
      // Add as new entry
      if (session.correctionTarget) {
        session.pendingEntries.push({
          category: session.correctionTarget.category,
          amount: session.correctionTarget.newAmount,
          isApprox: false,
          confidence: 0.9,
          missingFields: [],
        });
      }
      session.correctionTarget = undefined;
      return this.showConfirmation(userId);
    }

    return this.reply(
      'Please choose:\n1. **Replace** the existing entry\n2. **Add** as a new entry',
      'AWAITING_CORRECTION_CHOICE',
      { type: 'correction', quickReplies: ['Replace', 'Add as new'] }
    );
  }

  // ─── Actions ────────────────────────────────────────────────

  /**
   * Ask the next missing-field question.
   */
  private async askNextQuestion(userId: string): Promise<ExpenseAgentResponse> {
    const session = conversationStateManager.getSession(userId);
    const missing = conversationStateManager.getNextMissingField(userId);

    if (!missing) {
      // Everything complete — show confirmation
      return this.showConfirmation(userId);
    }

    switch (missing.field) {
      case 'date': {
        const today = this.formatDate(new Date());
        return this.reply(
          QUESTION_TEMPLATES.askDate(today),
          'COLLECTING_MISSING_FIELDS',
          { type: 'question', quickReplies: ['Today', 'Yesterday', 'Other date'] }
        );
      }

      case 'category': {
        const frequent = await getFrequentCategories(userId, 4);
        const suggestions = frequent.length > 0 ? [...frequent, 'Other'] : ['Food & Dining', 'Transport', 'Shopping', 'Bills & Utilities', 'Other'];
        const entry = session.pendingEntries[missing.entryIndex];
        const amountHint = entry?.amount ? ` (₹${entry.amount})` : '';

        return this.reply(
          QUESTION_TEMPLATES.askCategory(suggestions) + (amountHint ? `\n\nFor the expense of **${amountHint}**` : ''),
          'COLLECTING_MISSING_FIELDS',
          { type: 'question', suggestedCategories: suggestions, quickReplies: suggestions }
        );
      }

      case 'amount': {
        const entry = session.pendingEntries[missing.entryIndex];
        return this.reply(
          QUESTION_TEMPLATES.askAmount(entry?.category),
          'COLLECTING_MISSING_FIELDS',
          { type: 'question' }
        );
      }
    }

    return this.reply('Let me know more details.', 'COLLECTING_MISSING_FIELDS');
  }

  /**
   * Show the confirmation summary.
   */
  private async showConfirmation(userId: string): Promise<ExpenseAgentResponse> {
    const session = conversationStateManager.getSession(userId);
    const date = session.pendingDate || this.formatDate(new Date());
    const entries = session.pendingEntries
      .filter(e => e.category && e.amount)
      .map(e => ({
        category: e.category!,
        amount: e.amount!,
        note: e.note,
      }));
    const total = entries.reduce((sum, e) => sum + e.amount, 0);

    conversationStateManager.transition(userId, 'AWAITING_CONFIRMATION');

    // Auto-save if enabled
    if (session.autoSave) {
      return this.saveEntries(userId);
    }

    return this.reply(
      QUESTION_TEMPLATES.confirmation(date, entries, total),
      'AWAITING_CONFIRMATION',
      {
        type: 'confirmation',
        entries,
        date,
        total,
        quickReplies: ['Yes', 'Edit', 'Cancel'],
      }
    );
  }

  /**
   * Save all pending entries to the database.
   */
  private async saveEntries(userId: string): Promise<ExpenseAgentResponse> {
    const session = conversationStateManager.getSession(userId);
    const date = session.pendingDate || this.formatDate(new Date());

    const entries = session.pendingEntries
      .filter(e => e.category && e.amount)
      .map(e => ({
        category: e.category!,
        amount: e.amount!,
        note: e.note,
        isApprox: e.isApprox,
      }));

    if (entries.length === 0) {
      conversationStateManager.resetSession(userId);
      return this.reply('No valid entries to save. Let\'s start over.', 'IDLE');
    }

    try {
      const result = await upsertExpenses({
        userId,
        date,
        entries,
      });

      conversationStateManager.resetSession(userId);

      if (!result.success) {
        return this.reply(
          QUESTION_TEMPLATES.error(result.errors.join('; ')),
          'IDLE',
          { type: 'error' }
        );
      }

      // Get today's context for a richer save response
      let dayTotal = result.total;
      let dayCount = result.savedCount;
      let isFirstOfDay = false;
      try {
        const todayData = await getTodayAnalytics(userId);
        dayTotal = todayData.total;
        dayCount = todayData.count;
        isFirstOfDay = todayData.count === result.savedCount; // these are the only ones today
      } catch { /* use defaults */ }

      const saveText = getSaveResponse({
        count: result.savedCount,
        total: result.total,
        date,
        dayTotal,
        dayCount,
        isFirstOfDay,
      });

      // Maybe append a micro-tip
      const tip = getMicroTip();

      return this.reply(
        saveText,
        'IDLE',
        {
          type: 'saved',
          entries: result.entries,
          date,
          total: result.total,
          quickReplies: getSavedQuickReplies(),
          microTip: tip || undefined,
        }
      );
    } catch (err) {
      logger.error({ err }, 'Failed to save expenses');
      conversationStateManager.resetSession(userId);
      return this.reply(
        QUESTION_TEMPLATES.error('Failed to save to database'),
        'IDLE',
        { type: 'error' }
      );
    }
  }

  /**
   * Show daily summary.
   */
  private async handleShowSummary(userId: string, parsed: ReturnType<typeof expenseParser.parse>): Promise<ExpenseAgentResponse> {
    const date = parsed.date || this.formatDate(new Date());

    try {
      const summary = await getDailySummary(userId, date);
      const entries = summary.entries.map(e => ({
        category: e.category,
        amount: e.amount,
        note: e.note || undefined,
        id: e.id,
      }));

      return this.reply(
        QUESTION_TEMPLATES.dailySummary(date, entries, summary.total),
        'IDLE',
        {
          type: 'summary',
          entries,
          date,
          total: summary.total,
          quickReplies: getSummaryQuickReplies(),
        }
      );
    } catch (err) {
      logger.error({ err }, 'Failed to get daily summary');
      return this.reply(QUESTION_TEMPLATES.error('Could not fetch summary'), 'IDLE', { type: 'error' });
    }
  }

  /**
   * Apply a correction to a pending entry.
   */
  private async applyCorrection(
    userId: string,
    session: UserSession,
    target: { category?: string; entryId?: string; newAmount?: number; newCategory?: string }
  ): Promise<ExpenseAgentResponse> {
    // Find matching entry in pending list
    const matchIdx = session.pendingEntries.findIndex(
      e => e.category?.toLowerCase() === target.category?.toLowerCase()
    );

    if (matchIdx >= 0 && target.newAmount) {
      const oldAmount = session.pendingEntries[matchIdx].amount;

      // Ask replace or add
      session.correctionTarget = {
        entryIndex: matchIdx,
        category: target.category,
        oldAmount,
        newAmount: target.newAmount,
      };

      conversationStateManager.transition(userId, 'AWAITING_CORRECTION_CHOICE');

      return this.reply(
        QUESTION_TEMPLATES.correctionPrompt(
          target.category || 'this entry',
          oldAmount || 0,
          target.newAmount
        ),
        'AWAITING_CORRECTION_CHOICE',
        { type: 'correction', quickReplies: ['Replace', 'Add as new'] }
      );
    }

    // If no match found, just update the first entry or show updated confirmation
    if (target.newAmount && session.pendingEntries.length > 0) {
      session.pendingEntries[0].amount = target.newAmount;
      if (target.category) session.pendingEntries[0].category = target.category;
    }

    return this.showConfirmation(userId);
  }

  // ─── Helpers ──────────────────────────────────────────────────

  /**
   * Identify which required fields are missing from a parsed entry.
   */
  private identifyMissingFields(entry: ParsedExpenseEntry): ('category' | 'amount' | 'date')[] {
    const missing: ('category' | 'amount' | 'date')[] = [];
    if (!entry.category) missing.push('category');
    if (!entry.amount) missing.push('amount');
    return missing;
  }

  /**
   * Try to parse a date from raw text (simpler than the full parser).
   */
  private tryParseDate(text: string): string | null {
    return expenseParser.extractDate(text);
  }

  /**
   * Format date to YYYY-MM-DD.
   */
  private formatDate(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  /**
   * Build a response object.
   */
  private reply(
    text: string,
    state: ConversationState,
    data?: ExpenseAgentResponse['data']
  ): ExpenseAgentResponse {
    return { text, data, state };
  }
}

export const expenseAgent = new ExpenseAgent();
