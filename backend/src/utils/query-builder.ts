import { Prisma } from '@prisma/client';

/**
 * Query builder utilities for common filtering and pagination patterns.
 * These helpers reduce duplication across services.
 */

/**
 * Builds a date range filter for Prisma queries.
 * 
 * @param from - Start date (ISO string)
 * @param to - End date (ISO string)
 * @returns Prisma date filter object or undefined
 * 
 * @example
 * ```typescript
 * const where = {
 *   userId,
 *   occurredAt: buildDateRangeFilter(from, to),
 * };
 * ```
 */
export function buildDateRangeFilter(
  from?: string,
  to?: string
): { gte?: Date; lte?: Date } | undefined {
  if (!from && !to) return undefined;
  
  return {
    ...(from && { gte: new Date(from) }),
    ...(to && { lte: new Date(to) }),
  };
}

/**
 * Builds an amount range filter for Prisma queries.
 * 
 * @param minAmount - Minimum amount
 * @param maxAmount - Maximum amount
 * @returns Prisma decimal filter object or undefined
 */
export function buildAmountFilter(
  minAmount?: number,
  maxAmount?: number
): { gte?: number; lte?: number } | undefined {
  if (minAmount === undefined && maxAmount === undefined) return undefined;
  
  return {
    ...(minAmount !== undefined && { gte: minAmount }),
    ...(maxAmount !== undefined && { lte: maxAmount }),
  };
}

/**
 * Calculates pagination parameters for Prisma queries.
 * 
 * @param page - Page number (1-based)
 * @param limit - Items per page
 * @returns Object with skip and take values
 * 
 * @example
 * ```typescript
 * const results = await prisma.transaction.findMany({
 *   where,
 *   ...paginate(page, limit),
 * });
 * ```
 */
export function paginate(page: number, limit: number): { skip: number; take: number } {
  return {
    skip: (page - 1) * limit,
    take: limit,
  };
}

/**
 * Builds pagination metadata for API responses.
 * 
 * @param total - Total number of items
 * @param page - Current page number
 * @param limit - Items per page
 * @returns Pagination metadata object
 * 
 * @example
 * ```typescript
 * res.json({
 *   transactions,
 *   pagination: paginationMeta(total, page, limit),
 * });
 * ```
 */
export function paginationMeta(total: number, page: number, limit: number) {
  return {
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
    hasNextPage: page < Math.ceil(total / limit),
    hasPrevPage: page > 1,
  };
}

/**
 * Builds a text search filter for Prisma queries.
 * Searches across multiple fields using OR condition.
 * 
 * @param searchTerm - Term to search for
 * @param fields - Array of field names to search in
 * @returns Prisma OR filter or undefined
 */
export function buildTextSearchFilter(
  searchTerm?: string,
  fields: string[] = ['merchant', 'notes']
): Prisma.TransactionWhereInput | undefined {
  if (!searchTerm?.trim()) return undefined;
  
  const term = searchTerm.trim();
  return {
    OR: fields.map(field => ({
      [field]: { contains: term, mode: 'insensitive' as const },
    })),
  };
}

/**
 * Builds a type filter for transaction queries.
 * 
 * @param type - Transaction type ('expense' | 'income')
 * @returns The type value or undefined
 */
export function buildTypeFilter(
  type?: string
): 'expense' | 'income' | undefined {
  if (type === 'expense' || type === 'income') {
    return type;
  }
  return undefined;
}
