'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, SearchResult, Category, SearchSuggestions, SavedSearch } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { 
  Search as SearchIcon, 
  Filter, 
  X, 
  ChevronDown, 
  ChevronUp,
  ArrowUpDown,
  Calendar,
  IndianRupee,
  Tag,
  Store,
  Wallet,
  Smartphone,
  Clock,
  TrendingUp,
  Star,
  Bookmark,
  Trash2,
  Save,
  CheckSquare,
  Square,
  Layers,
  AlertTriangle,
  Download,
  PieChart,
  BarChart3
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

// Recent searches storage key
const RECENT_SEARCHES_KEY = 'money-tracker-recent-searches';
const MAX_RECENT_SEARCHES = 10;

// Natural Language Query Parser
interface ParsedQuery {
  searchTerm: string;
  type?: 'expense' | 'income';
  datePreset?: string;
  minAmount?: number;
  maxAmount?: number;
}

const parseNaturalLanguageQuery = (query: string): ParsedQuery => {
  let searchTerm = query;
  let type: 'expense' | 'income' | undefined;
  let datePreset: string | undefined;
  let minAmount: number | undefined;
  let maxAmount: number | undefined;

  const lowerQuery = query.toLowerCase();

  // Detect transaction type
  if (lowerQuery.includes('expense') || lowerQuery.includes('expenses') || lowerQuery.includes('spent') || lowerQuery.includes('spending')) {
    type = 'expense';
    searchTerm = searchTerm.replace(/\b(expenses?|spent|spending)\b/gi, '').trim();
  } else if (lowerQuery.includes('income') || lowerQuery.includes('earned') || lowerQuery.includes('salary') || lowerQuery.includes('earning')) {
    type = 'income';
    searchTerm = searchTerm.replace(/\b(income|earned|earning)\b/gi, '').trim();
  }

  // Detect date ranges
  const datePatterns = [
    { pattern: /\b(today)\b/i, preset: 'today' },
    { pattern: /\b(yesterday)\b/i, preset: 'yesterday' },
    { pattern: /\b(this\s+week)\b/i, preset: 'this_week' },
    { pattern: /\b(last\s+week)\b/i, preset: 'last_week' },
    { pattern: /\b(this\s+month)\b/i, preset: 'this_month' },
    { pattern: /\b(last\s+month)\b/i, preset: 'last_month' },
    { pattern: /\b(last\s+3\s+months?|past\s+3\s+months?)\b/i, preset: 'last_3_months' },
    { pattern: /\b(this\s+year)\b/i, preset: 'this_year' },
  ];

  for (const { pattern, preset } of datePatterns) {
    if (pattern.test(lowerQuery)) {
      datePreset = preset;
      searchTerm = searchTerm.replace(pattern, '').trim();
      break;
    }
  }

  // Detect amount filters
  // "over 1000", "above 1000", "more than 1000"
  const overPattern = /\b(over|above|more\s+than|greater\s+than|>\s*)\s*(\d+(?:,\d{3})*(?:\.\d+)?)\b/i;
  const overMatch = lowerQuery.match(overPattern);
  if (overMatch) {
    minAmount = parseFloat(overMatch[2].replace(/,/g, ''));
    searchTerm = searchTerm.replace(overPattern, '').trim();
  }

  // "under 500", "below 500", "less than 500"
  const underPattern = /\b(under|below|less\s+than|<\s*)\s*(\d+(?:,\d{3})*(?:\.\d+)?)\b/i;
  const underMatch = lowerQuery.match(underPattern);
  if (underMatch) {
    maxAmount = parseFloat(underMatch[2].replace(/,/g, ''));
    searchTerm = searchTerm.replace(underPattern, '').trim();
  }

  // "between 100 and 500"
  const betweenPattern = /\b(between)\s*(\d+(?:,\d{3})*(?:\.\d+)?)\s*(and|to|-)\s*(\d+(?:,\d{3})*(?:\.\d+)?)\b/i;
  const betweenMatch = lowerQuery.match(betweenPattern);
  if (betweenMatch) {
    minAmount = parseFloat(betweenMatch[2].replace(/,/g, ''));
    maxAmount = parseFloat(betweenMatch[4].replace(/,/g, ''));
    searchTerm = searchTerm.replace(betweenPattern, '').trim();
  }

  // Clean up search term
  searchTerm = searchTerm.replace(/\s+/g, ' ').trim();
  
  // If search term is empty but we have filters, use a wildcard-like term
  if (!searchTerm && (type || datePreset || minAmount || maxAmount)) {
    searchTerm = '*';
  }

  return { searchTerm, type, datePreset, minAmount, maxAmount };
};

// Date preset options
const DATE_PRESETS = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'this_week', label: 'This Week' },
  { id: 'last_week', label: 'Last Week' },
  { id: 'this_month', label: 'This Month' },
  { id: 'last_month', label: 'Last Month' },
  { id: 'last_3_months', label: 'Last 3 Months' },
  { id: 'this_year', label: 'This Year' },
  { id: 'custom', label: 'Custom Range' },
];

// Amount preset options
const AMOUNT_PRESETS = [
  { id: 'all', label: 'All Amounts', min: undefined, max: undefined },
  { id: 'under_100', label: 'Under ₹100', min: undefined, max: 100 },
  { id: '100_500', label: '₹100 - ₹500', min: 100, max: 500 },
  { id: '500_1000', label: '₹500 - ₹1,000', min: 500, max: 1000 },
  { id: '1000_5000', label: '₹1,000 - ₹5,000', min: 1000, max: 5000 },
  { id: '5000_10000', label: '₹5,000 - ₹10,000', min: 5000, max: 10000 },
  { id: 'above_10000', label: 'Above ₹10,000', min: 10000, max: undefined },
  { id: 'custom', label: 'Custom Range' },
];

// Helper to get date range from preset
const getDateRangeFromPreset = (preset: string): { from?: string; to?: string } => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  
  switch (preset) {
    case 'today':
      return { 
        from: today.toISOString(), 
        to: new Date(today.getTime() + 24 * 60 * 60 * 1000 - 1).toISOString() 
      };
    case 'yesterday':
      const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
      return { 
        from: yesterday.toISOString(), 
        to: new Date(today.getTime() - 1).toISOString() 
      };
    case 'this_week':
      const startOfWeek = new Date(today.getTime() - today.getDay() * 24 * 60 * 60 * 1000);
      return { from: startOfWeek.toISOString(), to: now.toISOString() };
    case 'last_week':
      const lastWeekStart = new Date(today.getTime() - (today.getDay() + 7) * 24 * 60 * 60 * 1000);
      const lastWeekEnd = new Date(today.getTime() - (today.getDay() + 1) * 24 * 60 * 60 * 1000);
      return { from: lastWeekStart.toISOString(), to: lastWeekEnd.toISOString() };
    case 'this_month':
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      return { from: startOfMonth.toISOString(), to: now.toISOString() };
    case 'last_month':
      const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
      return { from: lastMonthStart.toISOString(), to: lastMonthEnd.toISOString() };
    case 'last_3_months':
      const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 1);
      return { from: threeMonthsAgo.toISOString(), to: now.toISOString() };
    case 'this_year':
      const startOfYear = new Date(now.getFullYear(), 0, 1);
      return { from: startOfYear.toISOString(), to: now.toISOString() };
    default:
      return {};
  }
};

// Helper to manage recent searches in localStorage
const getRecentSearches = (): string[] => {
  if (typeof window === 'undefined') return [];
  try {
    const stored = localStorage.getItem(RECENT_SEARCHES_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
};

const addRecentSearch = (query: string) => {
  if (typeof window === 'undefined') return;
  try {
    const searches = getRecentSearches().filter(s => s !== query);
    searches.unshift(query);
    localStorage.setItem(
      RECENT_SEARCHES_KEY, 
      JSON.stringify(searches.slice(0, MAX_RECENT_SEARCHES))
    );
  } catch {
    // Ignore storage errors
  }
};

const clearRecentSearches = () => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(RECENT_SEARCHES_KEY);
};

// Export to CSV helper
const exportToCSV = (results: SearchResult[], filename: string = 'search-results.csv') => {
  const headers = ['Date', 'Type', 'Merchant', 'Category', 'Amount', 'Notes', 'Tags'];
  const rows = results.map(r => [
    new Date(r.occurredAt).toLocaleDateString(),
    r.type,
    r.merchant || '',
    r.categoryName,
    r.type === 'expense' ? -r.amount : r.amount,
    (r.notes || '').replace(/,/g, ';'),
    (r.tags || []).join('; '),
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
};

// Result Card Component
function ResultCard({ 
  result, 
  isSelected, 
  onToggleSelect 
}: { 
  result: SearchResult; 
  isSelected: boolean;
  onToggleSelect: () => void;
}) {
  return (
    <div 
      className={`border rounded-lg p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${
        isSelected ? 'ring-2 ring-blue-500 bg-blue-50/50 dark:bg-blue-900/10' : ''
      }`}
    >
      <div className="flex items-center gap-3">
        {/* Checkbox */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelect();
          }}
          className="flex-shrink-0"
        >
          {isSelected ? (
            <CheckSquare className="h-5 w-5 text-blue-600" />
          ) : (
            <Square className="h-5 w-5 text-muted-foreground hover:text-foreground" />
          )}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-medium truncate">
              {result.merchant || 'Unknown merchant'}
            </p>
            <span className={`text-xs px-2 py-0.5 rounded-full ${
              result.type === 'income' 
                ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
            }`}>
              {result.type}
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            {result.categoryName} • {formatDate(result.occurredAt)}
          </p>
          {result.notes && (
            <p className="text-sm mt-1 text-muted-foreground truncate">
              {result.notes}
            </p>
          )}
          {result.tags && result.tags.length > 0 && (
            <div className="flex gap-1 mt-1">
              {result.tags.map((tag, i) => (
                <span key={i} className="text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="text-right ml-4">
          <p className={`text-lg font-bold ${result.type === 'income' ? 'text-green-600' : 'text-red-600'}`}>
            {result.type === 'income' ? '+' : '-'}{formatCurrency(result.amount)}
          </p>
          <p className="text-xs text-muted-foreground">
            Match: {(result.score * 100).toFixed(0)}%
          </p>
        </div>
      </div>
    </div>
  );
}

export default function SearchPage() {
  const queryClient = useQueryClient();
  
  // Search state
  const [query, setQuery] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [mode, setMode] = useState<'keyword' | 'semantic' | 'hybrid'>('hybrid');
  
  // Autocomplete state
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);
  
  // Saved searches state
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [savedSearchName, setSavedSearchName] = useState('');
  const [showSavedSearches, setShowSavedSearches] = useState(false);
  
  // Grouping and selection state
  const [groupBy, setGroupBy] = useState<'none' | 'date' | 'category' | 'merchant'>('none');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showBulkActions, setShowBulkActions] = useState(false);
  
  // Filter state
  const [showFilters, setShowFilters] = useState(false);
  const [typeFilter, setTypeFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [datePreset, setDatePreset] = useState<string>('all');
  const [customDateFrom, setCustomDateFrom] = useState('');
  const [customDateTo, setCustomDateTo] = useState('');
  const [amountPreset, setAmountPreset] = useState<string>('all');
  const [customMinAmount, setCustomMinAmount] = useState('');
  const [customMaxAmount, setCustomMaxAmount] = useState('');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<string>('all');
  const [platformFilter, setPlatformFilter] = useState<string>('all');
  const [transactionModeFilter, setTransactionModeFilter] = useState<'all' | 'online' | 'offline'>('all');
  
  // Sort state
  const [sortBy, setSortBy] = useState<'relevance' | 'date' | 'amount'>('relevance');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Load recent searches on mount
  useEffect(() => {
    setRecentSearches(getRecentSearches());
  }, []);

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        suggestionsRef.current && 
        !suggestionsRef.current.contains(event.target as Node) &&
        searchInputRef.current &&
        !searchInputRef.current.contains(event.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fetch categories for filter - categories rarely change
  const { data: categoriesData } = useQuery({
    queryKey: queryKeys.categories.all,
    queryFn: () => api.getCategories(),
    staleTime: 5 * 60 * 1000, // 5 minutes - categories rarely change
    gcTime: 10 * 60 * 1000,
  });

  // Fetch suggestions when typing
  const { data: suggestionsData } = useQuery({
    queryKey: queryKeys.search.suggestions(query),
    queryFn: () => api.getSearchSuggestions(query),
    enabled: query.length >= 2,
    staleTime: 60000, // 1 minute - suggestions can be cached longer
  });

  // Fetch saved searches - these change infrequently
  const { data: savedSearchesData } = useQuery({
    queryKey: queryKeys.search.saved(),
    queryFn: () => api.getSavedSearches(),
    staleTime: 2 * 60 * 1000, // 2 minutes
    gcTime: 5 * 60 * 1000,
  });

  // Save search mutation
  const saveSearchMutation = useMutation({
    mutationFn: (data: { name: string; query: string; filters?: Record<string, any> }) => 
      api.createSavedSearch(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.search.saved() });
      setShowSaveDialog(false);
      setSavedSearchName('');
    },
  });

  // Delete saved search mutation
  const deleteSavedSearchMutation = useMutation({
    mutationFn: (id: string) => api.deleteSavedSearch(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.search.saved() });
    },
  });

  // Build search params
  const searchParams = useMemo(() => {
    if (!searchQuery) return null;

    const params: any = {
      query: searchQuery,
      mode,
      sortBy,
      sortOrder,
      limit: 50,
    };

    // Type filter
    if (typeFilter !== 'all') {
      params.type = typeFilter;
    }

    // Category filter
    if (categoryFilter !== 'all') {
      params.categoryId = categoryFilter;
    }

    // Date filter
    if (datePreset !== 'all' && datePreset !== 'custom') {
      const dateRange = getDateRangeFromPreset(datePreset);
      if (dateRange.from) params.from = dateRange.from;
      if (dateRange.to) params.to = dateRange.to;
    } else if (datePreset === 'custom') {
      if (customDateFrom) params.from = new Date(customDateFrom).toISOString();
      if (customDateTo) params.to = new Date(customDateTo + 'T23:59:59').toISOString();
    }

    // Amount filter
    if (amountPreset !== 'all' && amountPreset !== 'custom') {
      const preset = AMOUNT_PRESETS.find(p => p.id === amountPreset);
      if (preset?.min) params.minAmount = preset.min;
      if (preset?.max) params.maxAmount = preset.max;
    } else if (amountPreset === 'custom') {
      if (customMinAmount) params.minAmount = Number(customMinAmount);
      if (customMaxAmount) params.maxAmount = Number(customMaxAmount);
    }

    // Payment method filter
    if (paymentMethodFilter !== 'all') {
      params.paymentMethod = paymentMethodFilter;
    }

    // Platform filter
    if (platformFilter !== 'all') {
      params.platform = platformFilter;
    }

    // Transaction mode filter
    if (transactionModeFilter !== 'all') {
      params.transactionMode = transactionModeFilter;
    }

    return params;
  }, [searchQuery, mode, typeFilter, categoryFilter, datePreset, customDateFrom, customDateTo, 
      amountPreset, customMinAmount, customMaxAmount, paymentMethodFilter, platformFilter, 
      transactionModeFilter, sortBy, sortOrder]);

  // Search query - cache results briefly for back/forward navigation
  const { data, isLoading, isError: searchError } = useQuery({
    queryKey: queryKeys.search.results(searchParams || {}),
    queryFn: () => api.search(searchParams!),
    enabled: !!searchParams,
    staleTime: 30000, // 30 seconds - search results can be cached briefly
    gcTime: 2 * 60 * 1000, // 2 minutes
  });

  const performSearch = (searchTerm: string, applyNLP: boolean = true) => {
    if (searchTerm.trim()) {
      const trimmedQuery = searchTerm.trim();
      
      if (applyNLP) {
        // Parse natural language query
        const parsed = parseNaturalLanguageQuery(trimmedQuery);
        
        // Apply detected filters
        if (parsed.type) {
          setTypeFilter(parsed.type);
        }
        if (parsed.datePreset) {
          setDatePreset(parsed.datePreset);
        }
        if (parsed.minAmount !== undefined) {
          setAmountPreset('custom');
          setCustomMinAmount(String(parsed.minAmount));
        }
        if (parsed.maxAmount !== undefined) {
          setAmountPreset('custom');
          setCustomMaxAmount(String(parsed.maxAmount));
        }
        
        // Use the cleaned search term
        setSearchQuery(parsed.searchTerm || '*');
        setQuery(trimmedQuery);
      } else {
        setSearchQuery(trimmedQuery);
        setQuery(trimmedQuery);
      }
      
      addRecentSearch(trimmedQuery);
      setRecentSearches(getRecentSearches());
      setShowSuggestions(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    performSearch(query);
  };

  const handleSuggestionClick = (suggestion: string) => {
    performSearch(suggestion);
  };

  const handleClearRecentSearches = () => {
    clearRecentSearches();
    setRecentSearches([]);
  };

  // Get current filters as an object
  const getCurrentFilters = () => {
    const filters: Record<string, any> = {};
    if (typeFilter !== 'all') filters.type = typeFilter;
    if (categoryFilter !== 'all') filters.categoryId = categoryFilter;
    if (datePreset !== 'all') filters.datePreset = datePreset;
    if (datePreset === 'custom') {
      if (customDateFrom) filters.customDateFrom = customDateFrom;
      if (customDateTo) filters.customDateTo = customDateTo;
    }
    if (amountPreset !== 'all') filters.amountPreset = amountPreset;
    if (amountPreset === 'custom') {
      if (customMinAmount) filters.customMinAmount = Number(customMinAmount);
      if (customMaxAmount) filters.customMaxAmount = Number(customMaxAmount);
    }
    if (paymentMethodFilter !== 'all') filters.paymentMethod = paymentMethodFilter;
    if (platformFilter !== 'all') filters.platform = platformFilter;
    if (transactionModeFilter !== 'all') filters.transactionMode = transactionModeFilter;
    return Object.keys(filters).length > 0 ? filters : undefined;
  };

  const handleSaveSearch = () => {
    if (savedSearchName.trim() && searchQuery) {
      saveSearchMutation.mutate({
        name: savedSearchName.trim(),
        query: query,
        filters: getCurrentFilters(),
      });
    }
  };

  const handleLoadSavedSearch = (savedSearch: SavedSearch) => {
    // Load the query
    setQuery(savedSearch.query);
    setSearchQuery(savedSearch.query);
    
    // Load filters if present
    if (savedSearch.filters) {
      const f = savedSearch.filters;
      setTypeFilter(f.type || 'all');
      setCategoryFilter(f.categoryId || 'all');
      setDatePreset(f.datePreset || 'all');
      setCustomDateFrom(f.customDateFrom || '');
      setCustomDateTo(f.customDateTo || '');
      setAmountPreset(f.amountPreset || 'all');
      setCustomMinAmount(f.customMinAmount ? String(f.customMinAmount) : '');
      setCustomMaxAmount(f.customMaxAmount ? String(f.customMaxAmount) : '');
      setPaymentMethodFilter(f.paymentMethod || 'all');
      setPlatformFilter(f.platform || 'all');
      setTransactionModeFilter(f.transactionMode || 'all');
    } else {
      // Clear filters if none saved
      clearFilters();
    }
    
    setShowSavedSearches(false);
  };

  const clearFilters = () => {
    setTypeFilter('all');
    setCategoryFilter('all');
    setDatePreset('all');
    setCustomDateFrom('');
    setCustomDateTo('');
    setAmountPreset('all');
    setCustomMinAmount('');
    setCustomMaxAmount('');
    setPaymentMethodFilter('all');
    setPlatformFilter('all');
    setTransactionModeFilter('all');
  };

  const hasActiveFilters = typeFilter !== 'all' || categoryFilter !== 'all' || 
    datePreset !== 'all' || amountPreset !== 'all' || paymentMethodFilter !== 'all' ||
    platformFilter !== 'all' || transactionModeFilter !== 'all';

  // Selection handlers
  const toggleSelectAll = () => {
    if (!data?.results) return;
    if (selectedIds.size === data.results.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(data.results.map(r => r.id)));
    }
  };

  const toggleSelectOne = (id: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  // Clear selection when search changes
  useEffect(() => {
    setSelectedIds(new Set());
  }, [searchQuery, data?.results]);

  // Calculate summary and analytics
  const { summary, categoryBreakdown, topMerchants } = useMemo(() => {
    if (!data?.results) return { 
      summary: { totalExpense: 0, totalIncome: 0, count: 0 },
      categoryBreakdown: [],
      topMerchants: [],
    };
    
    let totalExpense = 0;
    let totalIncome = 0;
    const categoryMap = new Map<string, { amount: number; count: number }>();
    const merchantMap = new Map<string, { amount: number; count: number }>();
    
    data.results.forEach(r => {
      if (r.type === 'expense') {
        totalExpense += r.amount;
        
        // Category breakdown
        const cat = categoryMap.get(r.categoryName) || { amount: 0, count: 0 };
        cat.amount += r.amount;
        cat.count++;
        categoryMap.set(r.categoryName, cat);
        
        // Merchant breakdown
        const merchant = r.merchant || 'Unknown';
        const m = merchantMap.get(merchant) || { amount: 0, count: 0 };
        m.amount += r.amount;
        m.count++;
        merchantMap.set(merchant, m);
      } else {
        totalIncome += r.amount;
      }
    });
    
    // Sort and take top items
    const categoryBreakdown = Array.from(categoryMap.entries())
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
    
    const topMerchants = Array.from(merchantMap.entries())
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
    
    return { 
      summary: { totalExpense, totalIncome, count: data.results.length },
      categoryBreakdown,
      topMerchants,
    };
  }, [data?.results]);

  // Group results
  const groupedResults = useMemo(() => {
    if (!data?.results || groupBy === 'none') {
      return null;
    }

    const groups: Map<string, SearchResult[]> = new Map();
    
    data.results.forEach(result => {
      let key: string;
      
      switch (groupBy) {
        case 'date':
          // Group by day
          const date = new Date(result.occurredAt);
          key = date.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
          break;
        case 'category':
          key = result.categoryName || 'Unknown';
          break;
        case 'merchant':
          key = result.merchant || 'Unknown';
          break;
        default:
          key = 'Other';
      }
      
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(result);
    });

    return Array.from(groups.entries()).map(([name, items]) => ({
      name,
      items,
      total: items.reduce((sum, i) => sum + (i.type === 'expense' ? -i.amount : i.amount), 0),
    }));
  }, [data?.results, groupBy]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent">
            Smart Search
          </h1>
          <p className="text-muted-foreground">Find any transaction instantly with powerful filters</p>
        </div>
        
        {/* Saved Searches Dropdown */}
        <div className="relative">
          <Button
            variant="outline"
            onClick={() => setShowSavedSearches(!showSavedSearches)}
            className="flex items-center gap-2"
          >
            <Bookmark className="h-4 w-4" />
            Saved Searches
            {savedSearchesData?.savedSearches && savedSearchesData.savedSearches.length > 0 && (
              <span className="bg-blue-500 text-white text-xs px-1.5 py-0.5 rounded-full">
                {savedSearchesData.savedSearches.length}
              </span>
            )}
            <ChevronDown className="h-4 w-4" />
          </Button>
          
          {showSavedSearches && (
            <div className="absolute right-0 top-full mt-2 w-72 bg-background border rounded-lg shadow-lg z-50">
              <div className="p-3 border-b">
                <h3 className="font-medium flex items-center gap-2">
                  <Bookmark className="h-4 w-4" />
                  Saved Searches
                </h3>
              </div>
              <div className="max-h-[300px] overflow-y-auto">
                {savedSearchesData?.savedSearches?.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No saved searches yet
                  </p>
                ) : (
                  <div className="p-2 space-y-1">
                    {savedSearchesData?.savedSearches?.map((saved) => (
                      <div
                        key={saved.id}
                        className="flex items-center justify-between p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md group"
                      >
                        <button
                          onClick={() => handleLoadSavedSearch(saved)}
                          className="flex-1 text-left"
                        >
                          <p className="font-medium text-sm">{saved.name}</p>
                          <p className="text-xs text-muted-foreground truncate">
                            {saved.query}
                          </p>
                        </button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className={`h-6 w-6 opacity-0 group-hover:opacity-100 ${
                            deleteSavedSearchMutation.isPending ? 'opacity-100' : ''
                          }`}
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteSavedSearchMutation.mutate(saved.id);
                          }}
                          disabled={deleteSavedSearchMutation.isPending}
                        >
                          {deleteSavedSearchMutation.isPending ? (
                            <div className="animate-spin h-3 w-3 border border-red-500 border-t-transparent rounded-full" />
                          ) : (
                            <Trash2 className="h-3 w-3 text-red-500" />
                          )}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Search Bar */}
      <Card>
        <CardContent className="pt-6">
          <form onSubmit={handleSearch} className="space-y-4">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground z-10" />
                <Input
                  ref={searchInputRef}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setShowSuggestions(true);
                  }}
                  onFocus={() => setShowSuggestions(true)}
                  placeholder="Search by merchant, category, notes, tags..."
                  className="pl-10"
                  autoComplete="off"
                />
                
                {/* Suggestions Dropdown */}
                {showSuggestions && (query.length >= 2 || recentSearches.length > 0) && (
                  <div 
                    ref={suggestionsRef}
                    className="absolute top-full left-0 right-0 mt-1 bg-background border rounded-lg shadow-lg z-50 max-h-[400px] overflow-y-auto"
                  >
                    {/* Recent Searches */}
                    {query.length < 2 && recentSearches.length > 0 && (
                      <div className="p-2">
                        <div className="flex items-center justify-between px-2 py-1">
                          <span className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            Recent Searches
                          </span>
                          <button
                            type="button"
                            onClick={handleClearRecentSearches}
                            className="text-xs text-muted-foreground hover:text-foreground"
                          >
                            Clear
                          </button>
                        </div>
                        {recentSearches.map((search, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => handleSuggestionClick(search)}
                            className="w-full text-left px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md text-sm flex items-center gap-2"
                          >
                            <Clock className="h-4 w-4 text-muted-foreground" />
                            {search}
                          </button>
                        ))}
                      </div>
                    )}
                    
                    {/* Live Suggestions */}
                    {query.length >= 2 && suggestionsData && (
                      <div className="p-2">
                        {/* Merchants */}
                        {suggestionsData.merchants.length > 0 && (
                          <div className="mb-2">
                            <span className="text-xs font-medium text-muted-foreground px-2 flex items-center gap-1">
                              <Store className="h-3 w-3" />
                              Merchants
                            </span>
                            {suggestionsData.merchants.map((m, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => handleSuggestionClick(m.name)}
                                className="w-full text-left px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md text-sm flex items-center justify-between"
                              >
                                <span>{m.name}</span>
                                <span className="text-xs text-muted-foreground">{m.count} txns</span>
                              </button>
                            ))}
                          </div>
                        )}
                        
                        {/* Categories */}
                        {suggestionsData.categories.length > 0 && (
                          <div className="mb-2">
                            <span className="text-xs font-medium text-muted-foreground px-2 flex items-center gap-1">
                              <Tag className="h-3 w-3" />
                              Categories
                            </span>
                            {suggestionsData.categories.map((c, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => handleSuggestionClick(c.name)}
                                className="w-full text-left px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md text-sm flex items-center justify-between"
                              >
                                <span>{c.name}</span>
                                <span className="text-xs text-muted-foreground">{c.count} txns</span>
                              </button>
                            ))}
                          </div>
                        )}
                        
                        {/* Tags */}
                        {suggestionsData.tags.length > 0 && (
                          <div>
                            <span className="text-xs font-medium text-muted-foreground px-2 flex items-center gap-1">
                              <TrendingUp className="h-3 w-3" />
                              Tags
                            </span>
                            {suggestionsData.tags.map((t, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => handleSuggestionClick(t.name)}
                                className="w-full text-left px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md text-sm flex items-center justify-between"
                              >
                                <span>#{t.name}</span>
                                <span className="text-xs text-muted-foreground">{t.count} txns</span>
                              </button>
                            ))}
                          </div>
                        )}
                        
                        {/* No suggestions */}
                        {suggestionsData.merchants.length === 0 && 
                         suggestionsData.categories.length === 0 && 
                         suggestionsData.tags.length === 0 && (
                          <p className="text-sm text-muted-foreground text-center py-4">
                            No suggestions found. Press Enter to search.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
              <Button type="submit" disabled={isLoading || !query.trim()}>
                <SearchIcon className="mr-2 h-4 w-4" />
                Search
              </Button>
              <Button 
                type="button" 
                variant={showFilters ? 'secondary' : 'outline'}
                onClick={() => setShowFilters(!showFilters)}
              >
                <Filter className="mr-2 h-4 w-4" />
                Filters
                {hasActiveFilters && (
                  <span className="ml-2 bg-blue-500 text-white text-xs px-1.5 py-0.5 rounded-full">
                    !
                  </span>
                )}
              </Button>
            </div>

            {/* Search Mode Toggle */}
            <div className="flex items-center gap-4">
              <span className="text-sm text-muted-foreground">Search Mode:</span>
              <div className="flex gap-2">
                {(['keyword', 'hybrid'] as const).map((m) => (
                  <Button
                    key={m}
                    type="button"
                    variant={mode === m ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setMode(m)}
                  >
                    {m === 'keyword' ? 'Exact Match' : 'Smart Match'}
                  </Button>
                ))}
              </div>
            </div>

            {/* Example Queries */}
            <div className="text-xs text-muted-foreground space-y-1">
              <p>
                <span className="font-medium">Smart Search:</span> Try natural language queries like:
              </p>
              <div className="flex flex-wrap gap-2">
                {[
                  'expenses over 1000',
                  'groceries last month',
                  'income this week',
                  'Amazon',
                  'spending under 500'
                ].map((example, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      setQuery(example);
                      performSearch(example);
                    }}
                    className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                  >
                    "{example}"
                  </button>
                ))}
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Filter Panel */}
      {showFilters && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <Filter className="h-5 w-5" />
                Filters
              </CardTitle>
              {hasActiveFilters && (
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  <X className="mr-1 h-4 w-4" />
                  Clear All
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {/* Type Filter */}
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Tag className="h-4 w-4" />
                  Transaction Type
                </Label>
                <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as any)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    <SelectItem value="expense">Expense</SelectItem>
                    <SelectItem value="income">Income</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Category Filter */}
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Store className="h-4 w-4" />
                  Category
                </Label>
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {categoriesData?.categories?.map((cat: Category) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Date Filter */}
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Date Range
                </Label>
                <Select value={datePreset} onValueChange={setDatePreset}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Time</SelectItem>
                    {DATE_PRESETS.map((preset) => (
                      <SelectItem key={preset.id} value={preset.id}>
                        {preset.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Custom Date Range */}
              {datePreset === 'custom' && (
                <>
                  <div className="space-y-2">
                    <Label>From Date</Label>
                    <Input
                      type="date"
                      value={customDateFrom}
                      onChange={(e) => setCustomDateFrom(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>To Date</Label>
                    <Input
                      type="date"
                      value={customDateTo}
                      onChange={(e) => setCustomDateTo(e.target.value)}
                    />
                  </div>
                </>
              )}

              {/* Amount Filter */}
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <IndianRupee className="h-4 w-4" />
                  Amount Range
                </Label>
                <Select value={amountPreset} onValueChange={setAmountPreset}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AMOUNT_PRESETS.map((preset) => (
                      <SelectItem key={preset.id} value={preset.id}>
                        {preset.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Custom Amount Range */}
              {amountPreset === 'custom' && (
                <>
                  <div className="space-y-2">
                    <Label>Min Amount</Label>
                    <Input
                      type="number"
                      placeholder="0"
                      value={customMinAmount}
                      onChange={(e) => setCustomMinAmount(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Max Amount</Label>
                    <Input
                      type="number"
                      placeholder="No limit"
                      value={customMaxAmount}
                      onChange={(e) => setCustomMaxAmount(e.target.value)}
                    />
                  </div>
                </>
              )}

              {/* Transaction Mode Filter */}
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Smartphone className="h-4 w-4" />
                  Transaction Mode
                </Label>
                <Select value={transactionModeFilter} onValueChange={(v) => setTransactionModeFilter(v as any)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Modes</SelectItem>
                    <SelectItem value="online">Online</SelectItem>
                    <SelectItem value="offline">Offline</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Payment Method Filter */}
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Wallet className="h-4 w-4" />
                  Payment Method
                </Label>
                <Input
                  placeholder="e.g., UPI, Card, Cash"
                  value={paymentMethodFilter === 'all' ? '' : paymentMethodFilter}
                  onChange={(e) => setPaymentMethodFilter(e.target.value || 'all')}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Active Filters Display */}
      {hasActiveFilters && (
        <div className="flex flex-wrap gap-2">
          <span className="text-sm text-muted-foreground">Active filters:</span>
          {typeFilter !== 'all' && (
            <span className="bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs px-2 py-1 rounded-full">
              Type: {typeFilter}
            </span>
          )}
          {categoryFilter !== 'all' && (
            <span className="bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 text-xs px-2 py-1 rounded-full">
              Category: {categoriesData?.categories?.find((c: Category) => c.id === categoryFilter)?.name}
            </span>
          )}
          {datePreset !== 'all' && (
            <span className="bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 text-xs px-2 py-1 rounded-full">
              Date: {DATE_PRESETS.find(p => p.id === datePreset)?.label || datePreset}
            </span>
          )}
          {amountPreset !== 'all' && (
            <span className="bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 text-xs px-2 py-1 rounded-full">
              Amount: {AMOUNT_PRESETS.find(p => p.id === amountPreset)?.label}
            </span>
          )}
          {transactionModeFilter !== 'all' && (
            <span className="bg-cyan-100 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-300 text-xs px-2 py-1 rounded-full">
              Mode: {transactionModeFilter}
            </span>
          )}
        </div>
      )}

      {/* Results */}
      {searchQuery && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <CardTitle className="text-lg">
                  Results for "{searchQuery}"
                  {data && <span className="text-muted-foreground font-normal ml-2">({data.total} found)</span>}
                </CardTitle>
                
                {/* Save Search Button */}
                <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
                  <DialogTrigger asChild>
                    <Button variant="outline" size="sm" className="flex items-center gap-1">
                      <Star className="h-3 w-3" />
                      Save
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Save Search</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 pt-4">
                      <div className="space-y-2">
                        <Label>Search Name</Label>
                        <Input
                          placeholder="e.g., Monthly Groceries, High Value Expenses"
                          value={savedSearchName}
                          onChange={(e) => setSavedSearchName(e.target.value)}
                        />
                      </div>
                      <div className="bg-slate-50 dark:bg-slate-800 p-3 rounded-lg">
                        <p className="text-sm text-muted-foreground mb-1">Search Query:</p>
                        <p className="font-medium">{query}</p>
                        {hasActiveFilters && (
                          <>
                            <p className="text-sm text-muted-foreground mt-2 mb-1">Active Filters:</p>
                            <div className="flex flex-wrap gap-1">
                              {typeFilter !== 'all' && (
                                <span className="text-xs bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded">
                                  Type: {typeFilter}
                                </span>
                              )}
                              {datePreset !== 'all' && (
                                <span className="text-xs bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 px-2 py-0.5 rounded">
                                  Date: {datePreset}
                                </span>
                              )}
                              {amountPreset !== 'all' && (
                                <span className="text-xs bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded">
                                  Amount filter
                                </span>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" onClick={() => setShowSaveDialog(false)}>
                          Cancel
                        </Button>
                        <Button 
                          onClick={handleSaveSearch}
                          disabled={!savedSearchName.trim() || saveSearchMutation.isPending}
                        >
                          <Save className="h-4 w-4 mr-2" />
                          Save Search
                        </Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
              
              {/* Sort & Group Controls */}
              <div className="flex items-center gap-3">
                {/* Group By */}
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-muted-foreground" />
                  <Select value={groupBy} onValueChange={(v) => setGroupBy(v as any)}>
                    <SelectTrigger className="w-[120px]">
                      <SelectValue placeholder="Group by" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No Grouping</SelectItem>
                      <SelectItem value="date">By Date</SelectItem>
                      <SelectItem value="category">By Category</SelectItem>
                      <SelectItem value="merchant">By Merchant</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="h-6 w-px bg-border" />

                {/* Sort */}
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">Sort:</span>
                  <Select value={sortBy} onValueChange={(v) => setSortBy(v as any)}>
                    <SelectTrigger className="w-[120px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="relevance">Relevance</SelectItem>
                      <SelectItem value="date">Date</SelectItem>
                      <SelectItem value="amount">Amount</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                  >
                    <ArrowUpDown className="h-4 w-4" />
                  </Button>
                </div>

                <div className="h-6 w-px bg-border" />

                {/* Select All */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={toggleSelectAll}
                  className="flex items-center gap-2"
                >
                  {data?.results && selectedIds.size === data.results.length ? (
                    <CheckSquare className="h-4 w-4" />
                  ) : (
                    <Square className="h-4 w-4" />
                  )}
                  {selectedIds.size > 0 ? `${selectedIds.size} selected` : 'Select'}
                </Button>
              </div>
            </div>

            {/* Summary with Export */}
            {data && data.results.length > 0 && (
              <div className="flex items-center justify-between mt-2">
                <div className="flex gap-4 text-sm">
                  <span className="text-red-600">
                    Expenses: {formatCurrency(summary.totalExpense)}
                  </span>
                  <span className="text-green-600">
                    Income: {formatCurrency(summary.totalIncome)}
                  </span>
                  <span className="text-muted-foreground">
                    Net: {formatCurrency(summary.totalIncome - summary.totalExpense)}
                  </span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => exportToCSV(data.results, `search-${searchQuery}-${new Date().toISOString().slice(0, 10)}.csv`)}
                >
                  <Download className="h-4 w-4 mr-1" />
                  Export CSV
                </Button>
              </div>
            )}
          </CardHeader>
          <CardContent>
            {/* Search Analytics Summary */}
            {data && data.results.length > 0 && summary.totalExpense > 0 && (
              <div className="mb-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Category Breakdown */}
                <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                  <h4 className="text-sm font-medium flex items-center gap-2 mb-3">
                    <PieChart className="h-4 w-4 text-blue-500" />
                    Expense Categories
                  </h4>
                  <div className="space-y-2">
                    {categoryBreakdown.map((cat, i) => (
                      <div key={i} className="flex items-center justify-between text-sm">
                        <span className="truncate">{cat.name}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-muted-foreground">{cat.count} txns</span>
                          <span className="font-medium">{formatCurrency(cat.amount)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Top Merchants */}
                <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                  <h4 className="text-sm font-medium flex items-center gap-2 mb-3">
                    <BarChart3 className="h-4 w-4 text-amber-500" />
                    Top Merchants
                  </h4>
                  <div className="space-y-2">
                    {topMerchants.map((merchant, i) => (
                      <div key={i} className="flex items-center justify-between text-sm">
                        <span className="truncate">{merchant.name}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-muted-foreground">{merchant.count} txns</span>
                          <span className="font-medium">{formatCurrency(merchant.amount)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Bulk Actions Bar */}
            {selectedIds.size > 0 && (
              <div className="mb-4 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg flex items-center justify-between">
                <span className="text-sm font-medium text-blue-700 dark:text-blue-300">
                  {selectedIds.size} transaction{selectedIds.size > 1 ? 's' : ''} selected
                </span>
                <div className="flex items-center gap-2">
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="destructive" size="sm">
                        <Trash2 className="h-4 w-4 mr-1" />
                        Delete Selected
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete Transactions</AlertDialogTitle>
                        <AlertDialogDescription>
                          Are you sure you want to delete {selectedIds.size} transaction{selectedIds.size > 1 ? 's' : ''}? This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction 
                          className="bg-red-600 hover:bg-red-700"
                          onClick={() => {
                            // Bulk delete would be implemented here
                            // For now, clear selection
                            setSelectedIds(new Set());
                          }}
                        >
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => setSelectedIds(new Set())}
                  >
                    Clear Selection
                  </Button>
                </div>
              </div>
            )}

            {searchError ? (
              <div className="text-center py-8 text-destructive">
                <AlertTriangle className="h-12 w-12 mx-auto mb-3 opacity-70" />
                <p className="font-medium">Search failed</p>
                <p className="text-sm mt-1 text-muted-foreground">Something went wrong. Please try again.</p>
              </div>
            ) : isLoading ? (
              <div className="text-center py-8">
                <div className="animate-pulse text-muted-foreground">Searching...</div>
              </div>
            ) : data?.results?.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <SearchIcon className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>No results found</p>
                <p className="text-sm mt-1">Try adjusting your search or filters</p>
              </div>
            ) : groupedResults ? (
              /* Grouped Results */
              <div className="space-y-6">
                {groupedResults.map((group) => (
                  <div key={group.name}>
                    <div className="flex items-center justify-between mb-2 pb-2 border-b">
                      <h3 className="font-medium">{group.name}</h3>
                      <span className={`text-sm font-medium ${
                        group.total >= 0 ? 'text-green-600' : 'text-red-600'
                      }`}>
                        {group.total >= 0 ? '+' : ''}{formatCurrency(Math.abs(group.total))}
                        <span className="text-muted-foreground font-normal ml-2">
                          ({group.items.length} transactions)
                        </span>
                      </span>
                    </div>
                    <div className="space-y-2">
                      {group.items.map((result) => (
                        <ResultCard 
                          key={result.id}
                          result={result}
                          isSelected={selectedIds.has(result.id)}
                          onToggleSelect={() => toggleSelectOne(result.id)}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              /* Ungrouped Results */
              <div className="space-y-3">
                {data?.results?.map((result: SearchResult) => (
                  <ResultCard 
                    key={result.id}
                    result={result}
                    isSelected={selectedIds.has(result.id)}
                    onToggleSelect={() => toggleSelectOne(result.id)}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Empty State */}
      {!searchQuery && (
        <Card>
          <CardContent className="py-12">
            <div className="text-center">
              <SearchIcon className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
              <h3 className="text-lg font-medium mb-2">Search Your Transactions</h3>
              <p className="text-muted-foreground max-w-md mx-auto">
                Enter a search term to find transactions by merchant name, category, notes, or tags. 
                Use filters to narrow down your results.
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
