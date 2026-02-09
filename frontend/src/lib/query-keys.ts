// Query key factory for consistent React Query keys
// This ensures cache invalidation works correctly across the app

export interface TransactionFilters {
  type?: string;
  categoryId?: string;
  from?: string;
  to?: string;
  minAmount?: number;
  maxAmount?: number;
  merchant?: string;
  limit?: number;
  offset?: number;
}

export interface SearchFilters {
  query?: string;
  type?: string;
  categoryId?: string;
  from?: string;
  to?: string;
  minAmount?: number;
  maxAmount?: number;
  paymentMethod?: string;
  platform?: string;
  transactionMode?: string;
  sortBy?: string;
  sortOrder?: string;
}

export interface DateRange {
  from: string;
  to: string;
}

export const queryKeys = {
  // Transactions
  transactions: {
    all: ['transactions'] as const,
    lists: () => [...queryKeys.transactions.all, 'list'] as const,
    list: (filters?: TransactionFilters) => [...queryKeys.transactions.lists(), filters] as const,
    detail: (id: string) => [...queryKeys.transactions.all, 'detail', id] as const,
  },

  // Categories
  categories: {
    all: ['categories'] as const,
    lists: () => [...queryKeys.categories.all, 'list'] as const,
    list: (type?: string) => [...queryKeys.categories.lists(), { type }] as const,
    detail: (id: string) => [...queryKeys.categories.all, 'detail', id] as const,
  },

  // Analytics
  analytics: {
    all: ['analytics'] as const,
    summary: (dateRange: DateRange) => [...queryKeys.analytics.all, 'summary', dateRange] as const,
    trends: (dateRange: DateRange) => [...queryKeys.analytics.all, 'trends', dateRange] as const,
    categoryBreakdown: (dateRange: DateRange) => [...queryKeys.analytics.all, 'categoryBreakdown', dateRange] as const,
    topMerchants: (dateRange: DateRange) => [...queryKeys.analytics.all, 'topMerchants', dateRange] as const,
  },

  // Recurring Rules
  recurring: {
    all: ['recurring'] as const,
    lists: () => [...queryKeys.recurring.all, 'list'] as const,
    list: () => queryKeys.recurring.lists(),
    detail: (id: string) => [...queryKeys.recurring.all, 'detail', id] as const,
  },

  // Search
  search: {
    all: ['search'] as const,
    results: (filters: SearchFilters) => [...queryKeys.search.all, 'results', filters] as const,
    suggestions: (query: string) => [...queryKeys.search.all, 'suggestions', query] as const,
    saved: () => [...queryKeys.search.all, 'saved'] as const,
  },

  // Forecast
  forecast: {
    all: ['forecast'] as const,
    current: () => [...queryKeys.forecast.all, 'current'] as const,
    history: () => [...queryKeys.forecast.all, 'history'] as const,
  },

  // Assistant / Conversations
  assistant: {
    all: ['assistant'] as const,
    conversations: () => [...queryKeys.assistant.all, 'conversations'] as const,
    messages: (conversationId: string) => [...queryKeys.assistant.all, 'messages', conversationId] as const,
    models: () => [...queryKeys.assistant.all, 'models'] as const,
  },

  // User
  user: {
    all: ['user'] as const,
    me: () => [...queryKeys.user.all, 'me'] as const,
    profile: () => [...queryKeys.user.all, 'profile'] as const,
  },

  // Notifications
  notifications: {
    all: ['notifications'] as const,
    list: (options?: { unreadOnly?: boolean }) => [...queryKeys.notifications.all, 'list', options] as const,
    unreadCount: () => [...queryKeys.notifications.all, 'unreadCount'] as const,
  },

  // Challenges
  challenges: {
    all: ['challenges'] as const,
    list: (status?: string) => [...queryKeys.challenges.all, 'list', status] as const,
    suggestions: () => [...queryKeys.challenges.all, 'suggestions'] as const,
  },

  // Household / Family
  household: {
    all: ['household'] as const,
    current: () => [...queryKeys.household.all, 'current'] as const,
  },

  // Onboarding
  onboarding: {
    all: ['onboarding'] as const,
    progress: () => [...queryKeys.onboarding.all, 'progress'] as const,
  },

  // Education
  education: {
    all: ['education'] as const,
    modules: (filters?: { category?: string; difficulty?: string }) => [...queryKeys.education.all, 'modules', filters] as const,
    module: (slug: string) => [...queryKeys.education.all, 'module', slug] as const,
    progress: () => [...queryKeys.education.all, 'progress'] as const,
  },

  // Micro-Savings
  microSavings: {
    all: ['micro-savings'] as const,
    rules: () => [...queryKeys.microSavings.all, 'rules'] as const,
  },

  // Smart Tracker / Chat
  chat: {
    all: ['chat'] as const,
    analytics: () => [...queryKeys.chat.all, 'analytics'] as const,
    categories: () => [...queryKeys.chat.all, 'categories'] as const,
    greeting: () => [...queryKeys.chat.all, 'greeting'] as const,
  },

  // Reviews
  reviews: {
    all: ['reviews'] as const,
    weekly: () => [...queryKeys.reviews.all, 'weekly'] as const,
    monthly: () => [...queryKeys.reviews.all, 'monthly'] as const,
  },

  // Loan Tracker
  loans: {
    all: ['loans'] as const,
    list: (filters?: { status?: string; loanType?: string }) => [...queryKeys.loans.all, 'list', filters] as const,
    detail: (id: string) => [...queryKeys.loans.all, 'detail', id] as const,
    payments: (id: string) => [...queryKeys.loans.all, 'payments', id] as const,
    recommendations: (id: string, params?: Record<string, unknown>) => [...queryKeys.loans.all, 'recommendations', id, params] as const,
  },
} as const;

// Type helper to extract query key type
export type QueryKeys = typeof queryKeys;
