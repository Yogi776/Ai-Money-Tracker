// Date preset options for filtering
export const DATE_PRESETS = [
  { id: 'all', label: 'All Time' },
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'this_week', label: 'This Week' },
  { id: 'last_week', label: 'Last Week' },
  { id: 'this_month', label: 'This Month' },
  { id: 'last_month', label: 'Last Month' },
  { id: 'last_3_months', label: 'Last 3 Months' },
  { id: 'this_year', label: 'This Year' },
  { id: 'custom', label: 'Custom Range' },
] as const;

export type DatePresetId = typeof DATE_PRESETS[number]['id'];

// Amount preset options for filtering
export const AMOUNT_PRESETS = [
  { id: 'all', label: 'All Amounts', min: undefined, max: undefined },
  { id: 'under_100', label: 'Under ₹100', min: undefined, max: 100 },
  { id: '100_500', label: '₹100 - ₹500', min: 100, max: 500 },
  { id: '500_1000', label: '₹500 - ₹1,000', min: 500, max: 1000 },
  { id: '1000_5000', label: '₹1,000 - ₹5,000', min: 1000, max: 5000 },
  { id: '5000_10000', label: '₹5,000 - ₹10,000', min: 5000, max: 10000 },
  { id: 'above_10000', label: 'Above ₹10,000', min: 10000, max: undefined },
  { id: 'custom', label: 'Custom Range', min: undefined, max: undefined },
] as const;

export type AmountPresetId = typeof AMOUNT_PRESETS[number]['id'];

// Transaction type filter options
export const TYPE_OPTIONS = [
  { id: 'all', label: 'All Types' },
  { id: 'expense', label: 'Expenses' },
  { id: 'income', label: 'Income' },
] as const;

export type TypeOptionId = typeof TYPE_OPTIONS[number]['id'];

// Helper to get date range from preset
export const getDateRangeFromPreset = (preset: string): { from?: string; to?: string } => {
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

// Helper to get amount range from preset
export const getAmountRangeFromPreset = (presetId: string): { min?: number; max?: number } => {
  const preset = AMOUNT_PRESETS.find(p => p.id === presetId);
  if (!preset) return {};
  return { min: preset.min, max: preset.max };
};

// Helper to format date preset label
export const getDatePresetLabel = (presetId: string): string => {
  const preset = DATE_PRESETS.find(p => p.id === presetId);
  return preset?.label || presetId;
};

// Helper to format amount preset label
export const getAmountPresetLabel = (presetId: string): string => {
  const preset = AMOUNT_PRESETS.find(p => p.id === presetId);
  return preset?.label || presetId;
};

// Build filter params for API calls
export interface FilterParams {
  type?: 'expense' | 'income';
  categoryId?: string;
  from?: string;
  to?: string;
  minAmount?: number;
  maxAmount?: number;
  page?: number;
  limit?: number;
}

export const buildFilterParams = (options: {
  typeFilter: string;
  categoryFilter: string;
  datePreset: string;
  customDateFrom?: string;
  customDateTo?: string;
  amountPreset: string;
  customMinAmount?: string;
  customMaxAmount?: string;
  page?: number;
  limit?: number;
}): FilterParams => {
  const params: FilterParams = {};

  // Type filter
  if (options.typeFilter !== 'all') {
    params.type = options.typeFilter as 'expense' | 'income';
  }

  // Category filter
  if (options.categoryFilter !== 'all') {
    params.categoryId = options.categoryFilter;
  }

  // Date filter
  if (options.datePreset !== 'all' && options.datePreset !== 'custom') {
    const dateRange = getDateRangeFromPreset(options.datePreset);
    if (dateRange.from) params.from = dateRange.from;
    if (dateRange.to) params.to = dateRange.to;
  } else if (options.datePreset === 'custom') {
    if (options.customDateFrom) {
      params.from = new Date(options.customDateFrom).toISOString();
    }
    if (options.customDateTo) {
      params.to = new Date(options.customDateTo + 'T23:59:59').toISOString();
    }
  }

  // Amount filter
  if (options.amountPreset !== 'all' && options.amountPreset !== 'custom') {
    const amountRange = getAmountRangeFromPreset(options.amountPreset);
    if (amountRange.min !== undefined) params.minAmount = amountRange.min;
    if (amountRange.max !== undefined) params.maxAmount = amountRange.max;
  } else if (options.amountPreset === 'custom') {
    if (options.customMinAmount) params.minAmount = Number(options.customMinAmount);
    if (options.customMaxAmount) params.maxAmount = Number(options.customMaxAmount);
  }

  // Pagination
  if (options.page !== undefined) params.page = options.page;
  if (options.limit !== undefined) params.limit = options.limit;

  return params;
};

// Check if any filters are active
export const hasActiveFilters = (options: {
  typeFilter: string;
  categoryFilter: string;
  datePreset: string;
  amountPreset: string;
}): boolean => {
  return (
    options.typeFilter !== 'all' ||
    options.categoryFilter !== 'all' ||
    options.datePreset !== 'all' ||
    options.amountPreset !== 'all'
  );
};
