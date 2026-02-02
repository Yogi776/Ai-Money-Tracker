import { QueryClient } from '@tanstack/react-query';
import { queryKeys } from './query-keys';

/**
 * Query invalidation helpers for consistent cache management.
 * Use these after mutations to ensure data is refreshed properly.
 */

/**
 * Invalidates all dashboard-related queries.
 * Use after any operation that affects dashboard data.
 * 
 * @param queryClient - The React Query client instance
 * 
 * @example
 * ```tsx
 * const queryClient = useQueryClient();
 * 
 * const mutation = useMutation({
 *   mutationFn: createTransaction,
 *   onSuccess: () => invalidateDashboardQueries(queryClient),
 * });
 * ```
 */
export function invalidateDashboardQueries(queryClient: QueryClient): void {
  queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.analytics.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.recurring.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.forecast.all });
}

/**
 * Invalidates transaction-related queries.
 * Use after creating, updating, or deleting transactions.
 * 
 * @param queryClient - The React Query client instance
 */
export function invalidateTransactionQueries(queryClient: QueryClient): void {
  queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.analytics.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.search.all });
}

/**
 * Invalidates category-related queries.
 * Use after creating, updating, or deleting categories.
 * 
 * @param queryClient - The React Query client instance
 */
export function invalidateCategoryQueries(queryClient: QueryClient): void {
  queryClient.invalidateQueries({ queryKey: queryKeys.categories.all });
}

/**
 * Invalidates recurring rule-related queries.
 * Use after creating, updating, or deleting recurring rules.
 * 
 * @param queryClient - The React Query client instance
 */
export function invalidateRecurringQueries(queryClient: QueryClient): void {
  queryClient.invalidateQueries({ queryKey: queryKeys.recurring.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.analytics.all });
}

/**
 * Invalidates search-related queries.
 * Use after changes that might affect search results.
 * 
 * @param queryClient - The React Query client instance
 */
export function invalidateSearchQueries(queryClient: QueryClient): void {
  queryClient.invalidateQueries({ queryKey: queryKeys.search.all });
}

/**
 * Invalidates all user data queries.
 * Use on logout or account switch to clear all cached data.
 * 
 * @param queryClient - The React Query client instance
 */
export function invalidateAllUserQueries(queryClient: QueryClient): void {
  queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.categories.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.analytics.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.recurring.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.search.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.forecast.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.assistant.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.user.all });
}

/**
 * Clears all cached data from the query client.
 * Use on logout to ensure no stale data persists.
 * 
 * @param queryClient - The React Query client instance
 */
export function clearAllQueries(queryClient: QueryClient): void {
  queryClient.clear();
}

/**
 * Prefetches common dashboard data.
 * Use on initial load or navigation to dashboard.
 * 
 * @param queryClient - The React Query client instance
 * @param fetchFunctions - Object with fetch functions for each query
 */
export async function prefetchDashboardData(
  queryClient: QueryClient,
  fetchFunctions: {
    fetchTransactions: () => Promise<unknown>;
    fetchCategories: () => Promise<unknown>;
    fetchAnalytics: () => Promise<unknown>;
  }
): Promise<void> {
  await Promise.all([
    queryClient.prefetchQuery({
      queryKey: queryKeys.transactions.all,
      queryFn: fetchFunctions.fetchTransactions,
    }),
    queryClient.prefetchQuery({
      queryKey: queryKeys.categories.all,
      queryFn: fetchFunctions.fetchCategories,
    }),
    queryClient.prefetchQuery({
      queryKey: queryKeys.analytics.all,
      queryFn: fetchFunctions.fetchAnalytics,
    }),
  ]);
}
