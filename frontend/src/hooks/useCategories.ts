import { useQuery, useMutation, useQueryClient, UseQueryOptions } from '@tanstack/react-query';
import { api, Category } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';

// Hook to fetch all categories
export function useCategories(type?: 'expense' | 'income') {
  return useQuery({
    queryKey: queryKeys.categories.list(type),
    queryFn: () => api.getCategories({ type }),
  });
}

// Hook to fetch expense categories only
export function useExpenseCategories() {
  return useCategories('expense');
}

// Hook to fetch income categories only
export function useIncomeCategories() {
  return useCategories('income');
}

// Hook to create a category
export function useCreateCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { name: string; type: 'expense' | 'income' }) => 
      api.createCategory(data),
    onSuccess: () => {
      // Invalidate all category queries
      queryClient.invalidateQueries({ queryKey: queryKeys.categories.all });
    },
  });
}

// Hook to update a category
export function useUpdateCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { name?: string } }) => 
      api.updateCategory(id, data),
    onSuccess: () => {
      // Invalidate all category queries
      queryClient.invalidateQueries({ queryKey: queryKeys.categories.all });
    },
  });
}

// Hook to delete a category
export function useDeleteCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => api.deleteCategory(id),
    onSuccess: () => {
      // Invalidate all category queries
      queryClient.invalidateQueries({ queryKey: queryKeys.categories.all });
    },
  });
}

// Helper hook to get categories as options for select inputs
export function useCategoryOptions(type?: 'expense' | 'income') {
  const { data, isLoading, error } = useCategories(type);

  const options = data?.categories?.map((cat: Category) => ({
    value: cat.id,
    label: cat.name,
    type: cat.type,
  })) || [];

  return { options, isLoading, error };
}
