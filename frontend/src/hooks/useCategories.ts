import { useQuery, useMutation, useQueryClient, UseQueryOptions } from '@tanstack/react-query';
import { api, Category } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';

// Hook to fetch all categories
// Categories rarely change, so we cache them for longer to reduce network requests
export function useCategories(type?: 'expense' | 'income') {
  return useQuery({
    queryKey: queryKeys.categories.list(type),
    queryFn: () => api.getCategories(type),
    staleTime: 5 * 60 * 1000, // 5 minutes - categories rarely change
    gcTime: 10 * 60 * 1000, // 10 minutes cache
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

// Note: updateCategory API not implemented yet
// export function useUpdateCategory() { ... }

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
