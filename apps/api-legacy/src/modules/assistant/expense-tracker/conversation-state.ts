/**
 * In-memory conversation state machine for the two-way expense agent.
 *
 * States:
 *   IDLE → COLLECTING_MISSING_FIELDS → AWAITING_CONFIRMATION → SAVED
 *                 ↑          ↓                    ↓
 *                 └── (more questions) ──────── (edit) ──→ COLLECTING_MISSING_FIELDS
 *                                                 ↓
 *                                              (cancel) → IDLE
 */

import { ParsedExpenseEntry } from './expense-parser.js';

export type ConversationState =
  | 'IDLE'
  | 'COLLECTING_MISSING_FIELDS'
  | 'AWAITING_CONFIRMATION'
  | 'AWAITING_CORRECTION_CHOICE'  // "replace or add?"
  | 'SAVED';

export interface PendingEntry extends ParsedExpenseEntry {
  /** Resolved category ID (if found) */
  categoryId?: string;
  /** Which fields are still missing */
  missingFields: ('category' | 'amount' | 'date')[];
}

export interface UserSession {
  userId: string;
  state: ConversationState;
  pendingEntries: PendingEntry[];
  pendingDate: string | null; // YYYY-MM-DD
  pendingCurrency: string;
  lastMessageIntent: string;
  /** For correction flow */
  correctionTarget?: {
    entryIndex: number;
    category?: string;
    oldAmount?: number;
    newAmount?: number;
  };
  autoSave: boolean;
  /** Timestamp of last interaction for cleanup */
  lastActivity: number;
  /** Number of questions asked this turn (limit to 2-3) */
  questionsThisTurn: number;
}

/** Session TTL — 30 minutes of inactivity */
const SESSION_TTL_MS = 30 * 60 * 1000;

/** Max sessions to hold in memory */
const MAX_SESSIONS = 10_000;

/**
 * Manages per-user conversation sessions for expense tracking.
 * In-memory with automatic cleanup.
 */
export class ConversationStateManager {
  private sessions = new Map<string, UserSession>();
  private cleanupInterval: ReturnType<typeof setInterval> | null = null;

  constructor() {
    // Run cleanup every 5 minutes
    this.cleanupInterval = setInterval(() => this.cleanup(), 5 * 60 * 1000);
  }

  /**
   * Get or create a session for a user.
   */
  getSession(userId: string): UserSession {
    let session = this.sessions.get(userId);

    if (!session) {
      session = this.createSession(userId);
      this.sessions.set(userId, session);
    }

    session.lastActivity = Date.now();
    return session;
  }

  /**
   * Update a user's session.
   */
  updateSession(userId: string, updates: Partial<UserSession>): UserSession {
    const session = this.getSession(userId);
    Object.assign(session, updates, { lastActivity: Date.now() });
    return session;
  }

  /**
   * Reset session to IDLE state (after save or cancel).
   */
  resetSession(userId: string): UserSession {
    const session = this.getSession(userId);
    session.state = 'IDLE';
    session.pendingEntries = [];
    session.pendingDate = null;
    session.pendingCurrency = 'INR';
    session.lastMessageIntent = '';
    session.correctionTarget = undefined;
    session.questionsThisTurn = 0;
    return session;
  }

  /**
   * Transition the state machine.
   */
  transition(userId: string, newState: ConversationState): UserSession {
    const session = this.getSession(userId);
    session.state = newState;
    session.questionsThisTurn = 0; // Reset question counter on state change
    return session;
  }

  /**
   * Add pending entries to the session.
   */
  addPendingEntries(userId: string, entries: PendingEntry[]): UserSession {
    const session = this.getSession(userId);
    session.pendingEntries.push(...entries);
    return session;
  }

  /**
   * Check if all pending entries have required fields.
   */
  allFieldsComplete(userId: string): boolean {
    const session = this.getSession(userId);
    if (!session.pendingDate) return false;
    return session.pendingEntries.every(
      e => e.category && e.amount && e.missingFields.length === 0
    );
  }

  /**
   * Get the first missing field across all pending entries.
   * Returns the field name and entry index, or null if all complete.
   */
  getNextMissingField(userId: string): { field: 'category' | 'amount' | 'date'; entryIndex: number } | null {
    const session = this.getSession(userId);

    // Check date first (applies to all entries)
    if (!session.pendingDate) {
      return { field: 'date', entryIndex: -1 };
    }

    // Check entries
    for (let i = 0; i < session.pendingEntries.length; i++) {
      const entry = session.pendingEntries[i];
      if (entry.missingFields.length > 0) {
        return { field: entry.missingFields[0], entryIndex: i };
      }
    }

    return null;
  }

  /**
   * Remove expired sessions.
   */
  private cleanup(): void {
    const now = Date.now();
    let removed = 0;

    for (const [userId, session] of this.sessions) {
      if (now - session.lastActivity > SESSION_TTL_MS) {
        this.sessions.delete(userId);
        removed++;
      }
    }

    // If still too many, remove oldest
    if (this.sessions.size > MAX_SESSIONS) {
      const sorted = [...this.sessions.entries()]
        .sort((a, b) => a[1].lastActivity - b[1].lastActivity);
      const toRemove = sorted.slice(0, sorted.length - MAX_SESSIONS);
      for (const [userId] of toRemove) {
        this.sessions.delete(userId);
        removed++;
      }
    }
  }

  /**
   * Create a fresh session.
   */
  private createSession(userId: string): UserSession {
    return {
      userId,
      state: 'IDLE',
      pendingEntries: [],
      pendingDate: null,
      pendingCurrency: 'INR',
      lastMessageIntent: '',
      autoSave: false,
      lastActivity: Date.now(),
      questionsThisTurn: 0,
    };
  }

  /**
   * Destroy the manager (for graceful shutdown).
   */
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.sessions.clear();
  }

  /** Get active session count (for monitoring). */
  get activeSessionCount(): number {
    return this.sessions.size;
  }
}

/** Singleton instance */
export const conversationStateManager = new ConversationStateManager();
