import { prisma } from '../config/database.js';
import { AppError } from './errors.js';

/**
 * Resource validation utilities for common ownership and validation patterns.
 * These helpers reduce duplication across services.
 */

/**
 * Finds a transaction belonging to a specific user.
 * Throws NotFoundError if transaction doesn't exist or doesn't belong to user.
 * 
 * @param id - Transaction ID
 * @param userId - User ID who should own the transaction
 * @returns The transaction if found and owned by user
 * @throws AppError.notFound if not found
 */
export async function findUserTransaction(id: string, userId: string) {
  const transaction = await prisma.transaction.findFirst({
    where: { id, userId },
    include: {
      category: {
        select: { id: true, name: true, type: true },
      },
    },
  });

  if (!transaction) {
    throw AppError.notFound('Transaction');
  }

  return transaction;
}

/**
 * Finds a recurring rule belonging to a specific user.
 * Throws NotFoundError if rule doesn't exist or doesn't belong to user.
 * 
 * @param id - Recurring rule ID
 * @param userId - User ID who should own the rule
 * @returns The recurring rule if found and owned by user
 * @throws AppError.notFound if not found
 */
export async function findUserRecurringRule(id: string, userId: string) {
  const rule = await prisma.recurringRule.findFirst({
    where: { id, userId },
    include: {
      category: {
        select: { id: true, name: true, type: true },
      },
    },
  });

  if (!rule) {
    throw AppError.notFound('Recurring rule');
  }

  return rule;
}

/**
 * Finds a category belonging to a specific user.
 * Throws NotFoundError if category doesn't exist or doesn't belong to user.
 * 
 * @param id - Category ID
 * @param userId - User ID who should own the category
 * @returns The category if found and owned by user
 * @throws AppError.notFound if not found
 */
export async function findUserCategory(id: string, userId: string) {
  const category = await prisma.category.findFirst({
    where: { id, userId },
  });

  if (!category) {
    throw AppError.notFound('Category');
  }

  return category;
}

/**
 * Validates that a category exists, belongs to the user, and matches expected type.
 * Used when creating/updating transactions or recurring rules.
 * 
 * @param categoryId - Category ID to validate
 * @param userId - User ID who should own the category
 * @param expectedType - Expected transaction type ('expense' | 'income')
 * @returns The validated category
 * @throws AppError.badRequest if category is invalid or type doesn't match
 * 
 * @example
 * ```typescript
 * const category = await validateCategory(input.categoryId, userId, input.type);
 * // Safe to use category.id in transaction
 * ```
 */
export async function validateCategory(
  categoryId: string,
  userId: string,
  expectedType: 'expense' | 'income'
) {
  const category = await prisma.category.findFirst({
    where: { id: categoryId, userId },
  });

  if (!category) {
    throw AppError.badRequest('Invalid category');
  }

  if (category.type !== expectedType) {
    throw AppError.badRequest(
      `Category type (${category.type}) does not match expected type (${expectedType})`
    );
  }

  return category;
}

/**
 * Validates that a category exists and belongs to the user (without type check).
 * Useful when updating resources where type might not change.
 * 
 * @param categoryId - Category ID to validate
 * @param userId - User ID who should own the category
 * @returns The validated category
 * @throws AppError.badRequest if category is invalid
 */
export async function validateCategoryExists(categoryId: string, userId: string) {
  const category = await prisma.category.findFirst({
    where: { id: categoryId, userId },
  });

  if (!category) {
    throw AppError.badRequest('Invalid category');
  }

  return category;
}

/**
 * Checks if a category name already exists for a user.
 * 
 * @param name - Category name to check
 * @param userId - User ID
 * @param type - Category type
 * @param excludeId - Optional ID to exclude (for updates)
 * @returns true if name is taken, false otherwise
 */
export async function isCategoryNameTaken(
  name: string,
  userId: string,
  type: 'expense' | 'income',
  excludeId?: string
): Promise<boolean> {
  const existing = await prisma.category.findFirst({
    where: {
      userId,
      name: { equals: name, mode: 'insensitive' },
      type,
      ...(excludeId && { NOT: { id: excludeId } }),
    },
  });

  return !!existing;
}
