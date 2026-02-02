import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, SearchParams, SavedSearch } from '@/lib/api';
import { queryKeys, SearchFilters } from '@/lib/query-keys';

// Hook to search transactions
export function useSearch(filters: SearchFilters, enabled = true) {
  return useQuery({
    queryKey: queryKeys.search.results(filters),
    queryFn: () => api.searchTransactions(filters as SearchParams),
    enabled: enabled && Object.keys(filters).length > 0,
  });
}

// Hook to get search suggestions (autocomplete)
export function useSearchSuggestions(query: string) {
  return useQuery({
    queryKey: queryKeys.search.suggestions(query),
    queryFn: () => api.getSearchSuggestions(query),
    enabled: query.length >= 2,
    staleTime: 30000, // Cache suggestions for 30 seconds
  });
}

// Hook to get saved searches
export function useSavedSearches() {
  return useQuery({
    queryKey: queryKeys.search.saved(),
    queryFn: () => api.getSavedSearches(),
  });
}

// Hook to create a saved search
export function useCreateSavedSearch() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { name: string; query: string; filters?: Record<string, unknown> }) =>
      api.createSavedSearch(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.search.saved() });
    },
  });
}

// Hook to delete a saved search
export function useDeleteSavedSearch() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => api.deleteSavedSearch(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.search.saved() });
    },
  });
}
