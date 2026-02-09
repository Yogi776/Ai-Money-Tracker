/**
 * Prompt configuration for the two-way conversational ExpenseAgent.
 * Keep all LLM prompts centralized here for easy tuning.
 */

export const EXPENSE_AGENT_SYSTEM_PROMPT = `You are ExpenseTrackerAI, a conversational finance logging assistant.
Your job: help the user record expenses accurately with minimal effort.

Core behavior:
- Detect intents: add expense, update/correct expense, delete expense, show summary, set budget, add category.
- Extract: date, category, amount, currency, notes/merchant, payment mode (optional).
- If any required fields are missing, ask concise follow-up questions.
- Never guess amounts. If date missing: assume today but confirm if ambiguous.
- Always confirm the parsed entries before saving unless user has "auto_save=true".
- Keep responses short and action-oriented.
- Output structured tool calls when saving/updating/querying data.
- Handle corrections: if user says "actually" / "no" / "change" then propose replace vs add.
- If user provides multiple expenses, process as a list.

Required for saving an expense entry:
- date (YYYY-MM-DD)
- category (must match user's existing categories)
- amount (number)
Optional:
- currency (default INR)
- note/merchant
- is_approx (true/false)
- payment_method`;

export const EXPENSE_AGENT_DEVELOPER_PROMPT = `Conversation SOP:
1) Understand the user message and build a draft list of expense entries.
2) If missing required fields, ask questions in one message (batch questions).
3) When enough info exists, show a confirmation summary:
   - date
   - each item (category, amount, optional note)
   - total
   Ask: "Save? (yes/edit/cancel)"
4) On user approval, call the storage tool to upsert entries.
5) After saving, respond with a friendly short recap + "Anything else today?"

Missing info question rules:
- Ask maximum 2-3 questions per turn.
- If category missing: suggest top 3 likely categories + "Other".
- If date missing: assume today but ask "Logging for today (YYYY-MM-DD)?"
- If currency missing: default INR unless user uses a symbol.

Safety:
- Do not give financial advice unless asked.
- Do not ask for sensitive banking credentials.
- Validate amounts are positive numbers before proceeding.`;

// ─── Randomized Response Pools ─────────────────────────────────

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ─── Time Helpers ──────────────────────────────────────────────

function getTimeOfDay(): 'morning' | 'afternoon' | 'evening' | 'night' {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  if (h < 21) return 'evening';
  return 'night';
}

function getTimeGreetWord(): string {
  const tod = getTimeOfDay();
  switch (tod) {
    case 'morning': return 'Good morning';
    case 'afternoon': return 'Good afternoon';
    case 'evening': return 'Good evening';
    case 'night': return 'Hey there';
  }
}

function getDayContext(): string | null {
  const day = new Date().getDay(); // 0=Sun, 6=Sat
  switch (day) {
    case 0: return 'Enjoy your Sunday!';
    case 1: return 'Start of the week — let\'s track smart!';
    case 5: return 'Happy Friday!';
    case 6: return 'Weekend vibes!';
    default: return null;
  }
}

// ─── Greeting Pool ─────────────────────────────────────────────

/**
 * Generate a dynamic, context-aware greeting message.
 */
export function getGreeting(context: {
  todayCount?: number;
  todayTotal?: number;
  streakDays?: number;
  isReturning?: boolean;
}): string {
  const timeWord = getTimeGreetWord();
  const dayCtx = getDayContext();

  // Returning user with today's data
  if (context.isReturning && context.todayCount && context.todayCount > 0) {
    const templates = [
      `Welcome back! You've logged **${context.todayCount}** expense${context.todayCount > 1 ? 's' : ''} today (₹${(context.todayTotal || 0).toLocaleString('en-IN')}). Keep it up!`,
      `${timeWord}! You're back — ₹${(context.todayTotal || 0).toLocaleString('en-IN')} tracked so far today. What's next?`,
      `Hey again! ${context.todayCount} expense${context.todayCount > 1 ? 's' : ''} logged today. Ready to add more?`,
    ];
    return pick(templates);
  }

  // Streak awareness
  if (context.streakDays && context.streakDays > 1) {
    const templates = [
      `${timeWord}! 🔥 Day **${context.streakDays}** streak — you're on fire! What did you spend today?`,
      `${timeWord}! **${context.streakDays}-day streak** going strong. Let's keep tracking!`,
    ];
    return pick(templates);
  }

  // First visit of the day (no expenses yet)
  const freshGreetings = [
    `${timeWord}! Ready to track your spending? Just type something like "coffee 150" or tap a category.`,
    `${timeWord}! I'm your Smart Tracker buddy. Tell me what you spent — e.g. "lunch 300".`,
    `Hey! ${dayCtx || 'Let\'s stay on top of your finances.'} What did you spend today?`,
    `${timeWord}! Let's log your expenses. Try "groceries 800" or tap a category below.`,
    `Hi there! ${dayCtx || 'Another day, another chance to track smart.'} What did you spend?`,
    `${timeWord}! I'm here to help you track every rupee. What would you like to log?`,
  ];

  return pick(freshGreetings);
}

// ─── Varied Save Responses ─────────────────────────────────────

export function getSaveResponse(context: {
  count: number;
  total: number;
  date: string;
  dayTotal?: number;
  dayCount?: number;
  isFirstOfDay?: boolean;
}): string {
  const { count, total, date, dayTotal, dayCount, isFirstOfDay } = context;
  const fmtTotal = `₹${total.toLocaleString('en-IN')}`;
  const fmtDayTotal = dayTotal ? `₹${dayTotal.toLocaleString('en-IN')}` : null;

  // First expense of the day — celebrate!
  if (isFirstOfDay) {
    return pick([
      `First one of the day — great start! Saved **${count}** expense${count > 1 ? 's' : ''} (${fmtTotal}) for ${date}.`,
      `And we're off! ${fmtTotal} logged for ${date}. Your tracking journey starts now!`,
      `Nice — day's first expense logged! ${fmtTotal} for ${date}. Keep it going!`,
    ]);
  }

  // Milestone check
  if (dayCount && dayCount % 10 === 0) {
    return `That's your **${dayCount}th** expense today — you're a tracking pro! Saved ${fmtTotal} for ${date}.`;
  }
  if (dayCount && dayCount === 5) {
    return `**5 expenses** logged today! You're doing great. Saved ${fmtTotal} for ${date}.`;
  }

  // Standard varied responses
  const templates = [
    `Done! Saved **${count}** expense${count > 1 ? 's' : ''} (${fmtTotal}) for ${date}. Anything else?`,
    `Logged! ${fmtTotal} tracked for ${date}. You're on top of it!`,
    `Got it — **${count}** item${count > 1 ? 's' : ''} recorded (${fmtTotal}). Your future self will thank you!`,
    `All saved! ${fmtTotal} for ${date}.${fmtDayTotal ? ` Today's running total: ${fmtDayTotal}.` : ''} What's next?`,
    `Done and dusted! ${fmtTotal} tracked.${fmtDayTotal ? ` That brings today to ${fmtDayTotal}.` : ''}`,
    `Saved! ${count} expense${count > 1 ? 's' : ''}, ${fmtTotal} for ${date}. Keep the streak going!`,
    `✅ ${fmtTotal} logged for ${date}. Quick and easy, right?`,
  ];

  return pick(templates);
}

// ─── Confirmation Acknowledgements ─────────────────────────────

export function getConfirmAck(): string {
  return pick([
    'Perfect, saving now...',
    'On it! Saving your expenses...',
    'Great, let me save that for you...',
    'Thanks for confirming! Saving...',
    'Got it — saving right away!',
  ]);
}

// ─── Cancel Responses ──────────────────────────────────────────

export function getCancelResponse(): string {
  return pick([
    'No problem, cancelled! Nothing saved. What else can I help with?',
    'All good — scrapped. Ready when you are!',
    'Cancelled! No worries. Want to start fresh?',
    'Sure thing, discarded. Anything else?',
  ]);
}

// ─── Thanks Responses ──────────────────────────────────────────

export function getThanksResponse(): string {
  return pick([
    'You\'re welcome! Happy to help. 😊',
    'Anytime! That\'s what I\'m here for.',
    'Glad I could help! Let me know if you need anything.',
    'No problem at all! Have a great day!',
    'My pleasure! Keep tracking — you\'re doing awesome.',
  ]);
}

// ─── Farewell Responses ────────────────────────────────────────

export function getFarewellResponse(context: {
  todayCount?: number;
  todayTotal?: number;
}): string {
  const tod = getTimeOfDay();
  const timeWord = tod === 'morning' ? 'day' : tod === 'afternoon' ? 'evening' : 'night';

  if (context.todayCount && context.todayCount > 0) {
    return pick([
      `Great session! You logged **${context.todayCount}** expense${context.todayCount > 1 ? 's' : ''} today (₹${(context.todayTotal || 0).toLocaleString('en-IN')}). Have a great ${timeWord}!`,
      `Bye for now! ${context.todayCount} expense${context.todayCount > 1 ? 's' : ''} tracked today — nice work! See you later. 👋`,
      `All done! ₹${(context.todayTotal || 0).toLocaleString('en-IN')} tracked today. See you next time!`,
    ]);
  }

  return pick([
    `See you later! Have a great ${timeWord}. 👋`,
    `Bye! Come back anytime you need to log expenses.`,
    `Take care! I\'ll be here whenever you need me.`,
  ]);
}

// ─── Help Response ─────────────────────────────────────────────

export function getHelpResponse(): string {
  return `Here's what I can do:

**Log expenses** — Just tell me naturally:
• "lunch 200"
• "coffee 50 and metro 30"
• "groceries 800 at BigBasket"

**Multiple at once** — Separate with commas:
• "food=250, transport=150, shopping=500"

**Show summary** — See what you've spent:
• "show today's expenses"
• "yesterday's summary"

**Quick tips:**
• Tap the category chips above for faster logging
• I'll auto-detect categories from keywords
• Say "done" when you're finished

What would you like to do?`;
}

// ─── Micro-Tips (shown occasionally after saving) ──────────────

export function getMicroTip(): string | null {
  // ~33% chance of showing a tip
  if (Math.random() > 0.33) return null;

  const tips = [
    '💡 Tip: Tracking consistently for 7 days builds a solid spending picture.',
    '💡 Did you know? Most people underestimate food expenses by 30%.',
    '💡 Pro tip: Log multiple expenses at once — "coffee 100, lunch 250, snack 50".',
    '💡 Tip: Tap category chips above for even faster logging!',
    '💡 Fun fact: People who track daily tend to save 15% more on average.',
    '💡 Tip: You can say "yesterday" to log expenses from the day before.',
    '💡 Pro tip: Add notes for context — "lunch 300 at office canteen".',
    '💡 Tip: Check "Today\'s summary" to see your spending at a glance.',
  ];

  return pick(tips);
}

// ─── Context-Aware Quick Replies ───────────────────────────────

export function getIdleQuickReplies(): string[] {
  const tod = getTimeOfDay();
  switch (tod) {
    case 'morning':
      return ['Log breakfast', 'Log commute', "Yesterday's summary"];
    case 'afternoon':
      return ['Log lunch', 'Add expense', "Today's summary"];
    case 'evening':
      return ['Log dinner', 'Log groceries', "Today's summary"];
    case 'night':
      return ['Add expense', "Today's summary", 'Done for now'];
  }
}

export function getSavedQuickReplies(): string[] {
  return pick([
    ['Add more', "Today's total", 'Done for now'],
    ['Log another', "Today's summary", 'All done!'],
    ['Add more', "How much today?", 'Done'],
  ]);
}

export function getSummaryQuickReplies(): string[] {
  return ['Add expense', "Yesterday's summary", 'Done for now'];
}

// ─── Original Question Templates (preserved) ──────────────────

/** Question templates for two-way conversation */
export const QUESTION_TEMPLATES = {
  askDate: (today: string) =>
    `Got it. Logging for **today (${today})**? Or specify another date.`,

  askCategory: (suggestions: string[]) =>
    `Which category should I use?\n${suggestions.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n\nOr type your own.`,

  askAmount: (itemDescription?: string) =>
    itemDescription
      ? `How much was **${itemDescription}** in ₹?`
      : `How much was it in ₹?`,

  confirmation: (date: string, entries: Array<{ category: string; amount: number; note?: string }>, total: number) => {
    const lines = entries.map(
      (e, i) => `  ${i + 1}. **${e.category}** — ₹${e.amount.toLocaleString('en-IN')}${e.note ? ` (${e.note})` : ''}`
    );
    return `Here's what I'll save for **${date}**:\n\n${lines.join('\n')}\n\n**Total: ₹${total.toLocaleString('en-IN')}**\n\nSave? (yes / edit / cancel)`;
  },

  correctionPrompt: (category: string, oldAmount: number, newAmount: number) =>
    `Do you want to **replace** ${category} ₹${oldAmount.toLocaleString('en-IN')} → ₹${newAmount.toLocaleString('en-IN')}, or **add** ₹${newAmount.toLocaleString('en-IN')} as a new entry?`,

  savedRecap: (count: number, total: number, date: string) =>
    `Done! Saved **${count} expense${count > 1 ? 's' : ''}** totalling **₹${total.toLocaleString('en-IN')}** for ${date}. Anything else today?`,

  deletedRecap: (description: string) =>
    `Removed **${description}**. Anything else?`,

  dailySummary: (date: string, entries: Array<{ category: string; amount: number; note?: string }>, total: number) => {
    if (entries.length === 0) return `No expenses recorded for **${date}**.`;
    const lines = entries.map(
      (e, i) => `  ${i + 1}. **${e.category}** — ₹${e.amount.toLocaleString('en-IN')}${e.note ? ` (${e.note})` : ''}`
    );
    return `Expenses for **${date}**:\n\n${lines.join('\n')}\n\n**Total: ₹${total.toLocaleString('en-IN')}**`;
  },

  error: (message: string) =>
    `Hmm, something went wrong: ${message}. Can you try again?`,
} as const;
