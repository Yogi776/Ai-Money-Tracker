import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, CreateTransactionData, TransactionParams } from '@/lib/api';
import { queryKeys, TransactionFilters } from '@/lib/query-keys';

// Hook to fetch transactions with optional filters
export function useTransactions(filters?: TransactionFilters) {
  return useQuery({
    queryKey: queryKeys.transactions.list(filters),
    queryFn: () => api.getTransactions(filters as TransactionParams),
  });
}

// Hook to create a transaction
export function useCreateTransaction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateTransactionData) => api.createTransaction(data),
    onSuccess: () => {
      // Invalidate all transaction queries
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all });
      // Also invalidate analytics since they depend on transactions
      queryClient.invalidateQueries({ queryKey: queryKeys.analytics.all });
    },
  });
}

// Hook to update a transaction
export function useUpdateTransaction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<CreateTransactionData> }) => 
      api.updateTransaction(id, data),
    onSuccess: () => {
      // Invalidate all transaction queries
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all });
      // Also invalidate analytics
      queryClient.invalidateQueries({ queryKey: queryKeys.analytics.all });
    },
  });
}

// Hook to delete a transaction
export function useDeleteTransaction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => api.deleteTransaction(id),
    onSuccess: () => {
      // Invalidate all transaction queries
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all });
      // Also invalidate analytics
      queryClient.invalidateQueries({ queryKey: queryKeys.analytics.all });
    },
  });
}
