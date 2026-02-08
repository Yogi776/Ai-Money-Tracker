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
