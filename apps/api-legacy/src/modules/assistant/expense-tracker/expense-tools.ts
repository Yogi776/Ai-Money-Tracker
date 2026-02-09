/**
 * Tool functions for the Expense Agent.
 * These are the "backend actions" the agent calls after confirmation.
 *
 * Tool schemas (for reference / OpenAI function-calling):
 *
 * upsert_expenses — Create expense entries for a user on a given date
 * get_daily_summary — Return expenses for a user on a given date
 * update_expense_entry — Update an existing entry by id
 * delete_expense_entry — Delete an existing entry by id
 */

import { prisma } from '../../../config/database.js';
import { logger } from '../../../utils/logger.js';
import { gamificationService } from '../../gamification/gamification.service.js';
import { notificationTriggers } from '../../notifications/notifications.triggers.js';
import { microSavingsService } from '../../micro-savings/micro-savings.service.js';

// ─── Types ──────────────────────────────────────────────────────

export interface UpsertExpenseInput {
  userId: string;
  date: string; // YYYY-MM-DD
  entries: Array<{
    category: string;   // Category name (we'll resolve to ID)
    amount: number;
    currency?: string;
    note?: string;
    isApprox?: boolean;
    paymentMethod?: string;
  }>;
}

export interface UpsertExpenseResult {
  success: boolean;
  savedCount: number;
  total: number;
  entries: Array<{
    id: string;
    category: string;
    amount: number;
    note?: string;
  }>;
  errors: string[];
}

export interface DailySummaryResult {
  date: string;
  entries: Array<{
    id: string;
    category: string;
    amount: number;
    note: string | null;
    paymentMethod: string | null;
    createdAt: Date;
  }>;
  total: number;
  count: number;
}

export interface UpdateEntryInput {
  userId: string;
  entryId: string;
  patch: {
    category?: string;
    amount?: number;
    note?: string;
  };
}

// ─── Tool implementations ────────────────────────────────────────

/**
 * Upsert (create) expenses for a user on a given date.
 * Resolves category names to IDs, creates transactions.
 */
export async function upsertExpenses(input: UpsertExpenseInput): Promise<UpsertExpenseResult> {
  const { userId, date, entries } = input;
  const savedEntries: UpsertExpenseResult['entries'] = [];
  const errors: string[] = [];
  let total = 0;

  // Get user's expense categories for name → ID resolution
  const categories = await prisma.category.findMany({
    where: { userId, type: 'expense' },
  });

  const categoryMap = new Map<string, { id: string; name: string }>();
  for (const cat of categories) {
    categoryMap.set(cat.name.toLowerCase(), { id: cat.id, name: cat.name });
  }

  for (const entry of entries) {
    try {
      // Resolve category name → ID
      const catLower = entry.category.toLowerCase();
      let resolved = categoryMap.get(catLower);

      // Fuzzy match: try partial matching
      if (!resolved) {
        for (const [key, val] of categoryMap) {
          if (key.includes(catLower) || catLower.includes(key)) {
            resolved = val;
            break;
          }
        }
      }

      // Auto-create new category if no match found
      if (!resolved) {
        try {
          const newCat = await createCategoryFromChat(userId, entry.category);
          resolved = { id: newCat.id, name: newCat.name };
          categoryMap.set(newCat.name.toLowerCase(), resolved);
          logger.info({ category: entry.category, created: newCat.name }, 'Auto-created new category from chat');
        } catch (createErr) {
          // Fallback to "Other Expense" if creation fails
          resolved = categoryMap.get('other expense') || categoryMap.get('other');
          if (resolved) {
            logger.info({ category: entry.category, resolved: resolved.name }, 'Category creation failed, falling back to Other');
          }
        }
      }

      if (!resolved) {
        errors.push(`Could not find or create category "${entry.category}". Skipped.`);
        continue;
      }

      const transaction = await prisma.transaction.create({
        data: {
          userId,
          type: 'expense',
          amount: entry.amount,
          currency: entry.currency || 'INR',
          occurredAt: new Date(`${date}T12:00:00`),
          categoryId: resolved.id,
          merchant: entry.note || null,
          notes: entry.isApprox ? 'Approximate amount' : null,
          paymentMethod: entry.paymentMethod || null,
          tags: entry.isApprox ? ['approximate'] : [],
        },
        include: {
          category: { select: { name: true } },
        },
      });

      savedEntries.push({
        id: transaction.id,
        category: transaction.category?.name || entry.category,
        amount: Number(transaction.amount),
        note: entry.note,
      });
      total += Number(transaction.amount);

      // Fire-and-forget side effects
      gamificationService.updateStreak(userId).catch(() => {});
      microSavingsService.calculateAndApply(userId, entry.amount).catch(() => {});

      // Check budget thresholds
      checkBudgetThreshold(userId, resolved.id, resolved.name).catch(() => {});
    } catch (err) {
      logger.error({ err, entry }, 'Failed to save expense entry');
      errors.push(`Failed to save ${entry.category}: ${err instanceof Error ? err.message : 'unknown error'}`);
    }
  }

  return {
    success: savedEntries.length > 0,
    savedCount: savedEntries.length,
    total,
    entries: savedEntries,
    errors,
  };
}

/**
 * Get daily expense summary for a user.
 */
export async function getDailySummary(userId: string, date: string): Promise<DailySummaryResult> {
  const startOfDay = new Date(`${date}T00:00:00`);
  const endOfDay = new Date(`${date}T23:59:59`);

  const transactions = await prisma.transaction.findMany({
    where: {
      userId,
      type: 'expense',
      occurredAt: { gte: startOfDay, lte: endOfDay },
    },
    include: {
      category: { select: { name: true } },
    },
    orderBy: { occurredAt: 'desc' },
  });

  const entries = transactions.map(t => ({
    id: t.id,
    category: t.category?.name || 'Unknown',
    amount: Number(t.amount),
    note: t.merchant || t.notes,
    paymentMethod: t.paymentMethod,
    createdAt: t.createdAt,
  }));

  const total = entries.reduce((sum, e) => sum + e.amount, 0);

  return {
    date,
    entries,
    total,
    count: entries.length,
  };
}

/**
 * Update an existing expense entry by ID.
 */
export async function updateExpenseEntry(input: UpdateEntryInput): Promise<{
  success: boolean;
  entry?: { id: string; category: string; amount: number; note: string | null };
  error?: string;
}> {
  const { userId, entryId, patch } = input;

  // Verify ownership
  const existing = await prisma.transaction.findFirst({
    where: { id: entryId, userId },
    include: { category: { select: { name: true } } },
  });

  if (!existing) {
    return { success: false, error: 'Entry not found or does not belong to you.' };
  }

  const updateData: Record<string, unknown> = {};

  if (patch.amount !== undefined) {
    updateData.amount = patch.amount;
  }

  if (patch.note !== undefined) {
    updateData.merchant = patch.note;
  }

  if (patch.category) {
    // Resolve category name to ID
    const category = await prisma.category.findFirst({
      where: {
        userId,
        type: 'expense',
        name: { contains: patch.category, mode: 'insensitive' },
      },
    });
    if (category) {
      updateData.categoryId = category.id;
    }
  }

  const updated = await prisma.transaction.update({
    where: { id: entryId },
    data: updateData,
    include: { category: { select: { name: true } } },
  });

  return {
    success: true,
    entry: {
      id: updated.id,
      category: updated.category?.name || 'Unknown',
      amount: Number(updated.amount),
      note: updated.merchant,
    },
  };
}

/**
 * Delete an expense entry by ID.
 */
export async function deleteExpenseEntry(userId: string, entryId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  const existing = await prisma.transaction.findFirst({
    where: { id: entryId, userId },
  });

  if (!existing) {
    return { success: false, error: 'Entry not found or does not belong to you.' };
  }

  await prisma.transaction.delete({ where: { id: entryId } });

  return { success: true };
}

/**
 * Get a user's expense categories (for suggesting in follow-ups).
 */
export async function getUserCategories(userId: string): Promise<string[]> {
  const categories = await prisma.category.findMany({
    where: { userId, type: 'expense' },
    orderBy: [{ isSystemDefault: 'desc' }, { name: 'asc' }],
    select: { name: true },
  });
  return categories.map(c => c.name);
}

/**
 * Get the user's most-used categories (for smarter suggestions).
 */
export async function getFrequentCategories(userId: string, limit = 5): Promise<string[]> {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const result = await prisma.transaction.groupBy({
    by: ['categoryId'],
    where: {
      userId,
      type: 'expense',
      occurredAt: { gte: thirtyDaysAgo },
    },
    _count: { id: true },
    orderBy: { _count: { id: 'desc' } },
    take: limit,
  });

  if (result.length === 0) {
    return getUserCategories(userId);
  }

  const categoryIds = result.map(r => r.categoryId);
  const categories = await prisma.category.findMany({
    where: { id: { in: categoryIds } },
    select: { id: true, name: true },
  });

  // Maintain frequency order
  const nameMap = new Map(categories.map(c => [c.id, c.name]));
  return categoryIds.map(id => nameMap.get(id)).filter(Boolean) as string[];
}

// ─── Helpers ────────────────────────────────────────────────────

async function checkBudgetThreshold(userId: string, categoryId: string, categoryName: string) {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const budget = await prisma.categoryBudget.findFirst({
    where: { userId, categoryId, period: 'monthly', isActive: true },
  });

  if (!budget) return;

  const result = await prisma.transaction.aggregate({
    where: {
      userId,
      categoryId,
      type: 'expense',
      occurredAt: { gte: startOfMonth },
    },
    _sum: { amount: true },
  });

  const spent = Number(result._sum.amount || 0);
  const limit = Number(budget.amountLimit);
  const percentage = Math.round((spent / limit) * 100);

  if (percentage >= (budget.alertAt || 80)) {
    await notificationTriggers.budgetThresholdAlert(userId, {
      categoryName,
      budgetId: budget.id,
      spent,
      limit,
      percentage,
    });
  }
}

/**
 * Auto-create a new expense category from chat input.
 * Capitalises the name properly and avoids duplicates.
 */
export async function createCategoryFromChat(
  userId: string,
  rawName: string
): Promise<{ id: string; name: string }> {
  // Proper-case the name: "gym" → "Gym", "movie night" → "Movie Night"
  const name = rawName
    .trim()
    .split(/\s+/)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');

  // Check if it already exists (race condition guard)
  const existing = await prisma.category.findFirst({
    where: { userId, type: 'expense', name: { equals: name, mode: 'insensitive' } },
  });

  if (existing) {
    return { id: existing.id, name: existing.name };
  }

  const created = await prisma.category.create({
    data: {
      userId,
      name,
      type: 'expense',
      isSystemDefault: false,
    },
  });

  return { id: created.id, name: created.name };
}

// ─── OpenAI Function Schemas (for reference) ────────────────────

export const TOOL_SCHEMAS = [
  {
    name: 'upsert_expenses',
    description: 'Create or update expense entries for a user for a given date.',
    parameters: {
      type: 'object',
      properties: {
        user_id: { type: 'string' },
        date: { type: 'string', description: 'YYYY-MM-DD' },
        entries: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              category: { type: 'string' },
              amount: { type: 'number' },
              currency: { type: 'string', default: 'INR' },
              note: { type: 'string' },
              is_approx: { type: 'boolean', default: false },
            },
            required: ['category', 'amount'],
          },
        },
      },
      required: ['user_id', 'date', 'entries'],
    },
  },
  {
    name: 'get_daily_summary',
    description: 'Return expenses for a user for a given date including totals.',
    parameters: {
      type: 'object',
      properties: {
        user_id: { type: 'string' },
        date: { type: 'string' },
      },
      required: ['user_id', 'date'],
    },
  },
  {
    name: 'update_expense_entry',
    description: 'Update an expense entry by id (amount/category/note).',
    parameters: {
      type: 'object',
      properties: {
        user_id: { type: 'string' },
        entry_id: { type: 'string' },
        patch: {
          type: 'object',
          properties: {
            category: { type: 'string' },
            amount: { type: 'number' },
            note: { type: 'string' },
          },
        },
      },
      required: ['user_id', 'entry_id', 'patch'],
    },
  },
];
