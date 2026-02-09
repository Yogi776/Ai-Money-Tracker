const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4001';

interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}

class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  /**
   * Read the CSRF token from cookies (set by the backend as a non-httpOnly cookie)
   */
  private getCsrfToken(): string | null {
    if (typeof document === 'undefined') return null;
    const match = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]*)/);
    return match ? decodeURIComponent(match[1]) : null;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    
    // Add default timeout of 30 seconds to prevent hanging requests
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);
    
    try {
      // Include CSRF token for state-changing requests
      const csrfHeaders: Record<string, string> = {};
      const method = (options.method || 'GET').toUpperCase();
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
        const csrfToken = this.getCsrfToken();
        if (csrfToken) {
          csrfHeaders['x-csrf-token'] = csrfToken;
        }
      }

      const config: RequestInit = {
        ...options,
        credentials: 'include',
        // Use provided signal or default timeout signal
        signal: options.signal || controller.signal,
        headers: {
          'Content-Type': 'application/json',
          ...csrfHeaders,
          ...options.headers,
        },
      };

      const response = await fetch(url, config);

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({
        code: 'UNKNOWN_ERROR',
        message: 'An unexpected error occurred',
      }));
      
      // SECURITY FIX: Auto-redirect to login on 401 (expired/invalid token)
      // This prevents silent failures when the session expires mid-use
      if (response.status === 401) {
        // Only redirect if:
        // 1. We're in a browser
        // 2. Not already on login/signup pages (prevent redirect loop)
        // 3. Not calling auth endpoints (login/signup naturally return 401 on bad credentials)
        const isAuthEndpoint = endpoint.includes('/auth/');
        if (
          typeof window !== 'undefined' &&
          !window.location.pathname.startsWith('/login') &&
          !window.location.pathname.startsWith('/signup') &&
          !isAuthEndpoint
        ) {
          setTimeout(() => {
            window.location.href = '/login?session=expired';
          }, 100);
        }
      }
      
      // Build error message based on status
      let errorMessage = errorBody.message || 'An unexpected error occurred';
      if (response.status === 404) {
        errorMessage = errorBody.message || 'Resource not found';
      } else if (response.status === 500) {
        errorMessage = errorBody.message || 'Server error - please try again later';
      } else if (response.status === 401) {
        errorMessage = errorBody.message || 'Please log in to continue';
      } else if (response.status === 403) {
        errorMessage = errorBody.message || 'Access denied';
      }
      
      // Create a proper Error instance with message string
      const error = new Error(errorMessage) as Error & { 
        code?: string; 
        status?: number; 
        details?: unknown;
      };
      error.code = errorBody.code || 'UNKNOWN_ERROR';
      error.status = response.status;
      error.details = errorBody.details;
      
      throw error;
    }

    if (response.status === 204) {
      return {} as T;
    }

    return response.json();
    } finally {
      clearTimeout(timeoutId);
    }
  }

  // Auth
  async signup(email: string, password: string) {
    return this.request<{ user: User; message: string }>('/api/v1/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  async login(email: string, password: string) {
    return this.request<{ user: User; message: string }>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  async logout() {
    return this.request<{ message: string }>('/api/v1/auth/logout', {
      method: 'POST',
    });
  }

  async getMe() {
    return this.request<{ user: User }>('/api/v1/auth/me');
  }

  async changePassword(currentPassword: string, newPassword: string) {
    return this.request<{ message: string }>('/api/v1/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  }

  async forgotPassword(email: string) {
    return this.request<{ message: string }>('/api/v1/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  async verifyResetToken(token: string) {
    return this.request<{ valid: boolean; message: string }>(`/api/v1/auth/verify-reset-token/${token}`);
  }

  async resetPassword(token: string, newPassword: string) {
    return this.request<{ message: string }>('/api/v1/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    });
  }

  // Categories
  async getCategories(type?: 'expense' | 'income') {
    const params = type ? `?type=${type}` : '';
    return this.request<{ categories: Category[] }>(`/api/v1/categories${params}`);
  }

  async createCategory(data: { name: string; type: 'expense' | 'income' }) {
    return this.request<{ category: Category }>('/api/v1/categories', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateCategory(id: string, data: { name?: string }) {
    return this.request<{ category: Category }>(`/api/v1/categories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteCategory(id: string) {
    return this.request('/api/v1/categories/' + id, { method: 'DELETE' });
  }

  // Transactions
  async getTransactions(params: TransactionParams = {}) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) searchParams.append(key, String(value));
    });
    const query = searchParams.toString();
    return this.request<PaginatedTransactions>(`/api/v1/transactions${query ? '?' + query : ''}`);
  }

  async createTransaction(data: CreateTransactionData) {
    return this.request<{ transaction: Transaction }>('/api/v1/transactions', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateTransaction(id: string, data: Partial<CreateTransactionData>) {
    return this.request<{ transaction: Transaction }>('/api/v1/transactions/' + id, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteTransaction(id: string) {
    return this.request('/api/v1/transactions/' + id, { method: 'DELETE' });
  }

  // Recurring
  async getRecurringRules(params: { isActive?: boolean } = {}) {
    const searchParams = new URLSearchParams();
    if (params.isActive !== undefined) searchParams.append('isActive', String(params.isActive));
    const query = searchParams.toString();
    return this.request<{ rules: RecurringRule[] }>(`/api/v1/recurring${query ? '?' + query : ''}`);
  }

  async getRecurringRuleById(id: string) {
    return this.request<{ rule: RecurringRule }>(`/api/v1/recurring/${id}`);
  }

  async createRecurringRule(data: CreateRecurringData) {
    return this.request<{ rule: RecurringRule }>('/api/v1/recurring', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateRecurringRule(id: string, data: Partial<CreateRecurringData>) {
    return this.request<{ rule: RecurringRule }>(`/api/v1/recurring/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteRecurringRule(id: string) {
    return this.request(`/api/v1/recurring/${id}`, { method: 'DELETE' });
  }

  async pauseRecurringRule(id: string) {
    return this.request<{ rule: RecurringRule }>(`/api/v1/recurring/${id}/pause`, {
      method: 'POST',
    });
  }

  async resumeRecurringRule(id: string) {
    return this.request<{ rule: RecurringRule }>(`/api/v1/recurring/${id}/resume`, {
      method: 'POST',
    });
  }

  async runDueRecurring() {
    return this.request<{ generated: number; transactions: unknown[] }>('/api/v1/recurring/run-due', {
      method: 'POST',
    });
  }

  async getSchedulerStatus() {
    return this.request<{ 
      scheduler: { 
        isRunning: boolean; 
        jobs: { name: string; running: boolean }[] 
      }; 
      message: string 
    }>('/api/v1/recurring/scheduler/status');
  }

  async triggerScheduler() {
    return this.request<{ success: boolean; processed: number; errors: number; message: string }>(
      '/api/v1/recurring/scheduler/trigger',
      { method: 'POST' }
    );
  }

  // Analytics
  async getSummary(params: { period?: string; from?: string; to?: string } = {}) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) searchParams.append(key, value);
    });
    const query = searchParams.toString();
    return this.request<{ summary: SummaryData[] }>(`/api/v1/analytics/summary${query ? '?' + query : ''}`);
  }

  async getCategoryBreakdown(params: { from?: string; to?: string; type?: string } = {}) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) searchParams.append(key, value);
    });
    const query = searchParams.toString();
    return this.request<{ categories: CategoryBreakdown[] }>(`/api/v1/analytics/categories${query ? '?' + query : ''}`);
  }

  async getTrends(params: { interval?: string; from?: string; to?: string } = {}) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) searchParams.append(key, value);
    });
    const query = searchParams.toString();
    return this.request<{ trends: TrendData[] }>(`/api/v1/analytics/trends${query ? '?' + query : ''}`);
  }

  async getTopMerchants(params: { limit?: number; from?: string; to?: string } = {}) {
    const searchParams = new URLSearchParams();
    if (params.limit) searchParams.append('limit', String(params.limit));
    if (params.from) searchParams.append('from', params.from);
    if (params.to) searchParams.append('to', params.to);
    const query = searchParams.toString();
    return this.request<{ merchants: TopMerchant[] }>(`/api/v1/analytics/top-merchants${query ? '?' + query : ''}`);
  }

  // Forecast
  async runForecast(month?: string) {
    const params = month ? `?month=${month}` : '';
    return this.request<{ forecast: Forecast }>(`/api/v1/forecast/run${params}`, {
      method: 'POST',
    });
  }

  async getLatestForecast() {
    return this.request<{ forecast: Forecast | null }>('/api/v1/forecast/latest');
  }

  async getForecastAnalysis() {
    return this.request<{ analysis: unknown }>('/api/v1/forecast/analysis');
  }

  async getForecastInsights() {
    return this.request<{ insights: unknown }>('/api/v1/forecast/insights');
  }

  async getForecastRecommendations() {
    return this.request<{ recommendations: unknown }>('/api/v1/forecast/recommendations');
  }

  async getForecastHistory() {
    return this.request<{ forecasts: Forecast[] }>('/api/v1/forecast/history');
  }

  // Search
  async search(params: SearchParams) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) searchParams.append(key, String(value));
    });
    return this.request<SearchResponse>(`/api/v1/search?${searchParams.toString()}`);
  }

  async getSearchSuggestions(query: string) {
    return this.request<SearchSuggestions>(`/api/v1/search/suggestions?q=${encodeURIComponent(query)}`);
  }

  async getSavedSearches() {
    return this.request<{ savedSearches: SavedSearch[] }>('/api/v1/search/saved');
  }

  async createSavedSearch(data: { name: string; query: string; filters?: Record<string, any> }) {
    return this.request<{ savedSearch: SavedSearch }>('/api/v1/search/saved', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async deleteSavedSearch(id: string) {
    return this.request<{ message: string }>(`/api/v1/search/saved/${id}`, {
      method: 'DELETE',
    });
  }

  // Assistant
  async createConversation(title?: string) {
    return this.request<{ conversation: Conversation }>('/api/v1/assistant/conversations', {
      method: 'POST',
      body: JSON.stringify({ title }),
    });
  }

  async getConversations() {
    return this.request<{ conversations: Conversation[] }>('/api/v1/assistant/conversations');
  }

  async getMessages(conversationId: string) {
    return this.request<{ messages: Message[] }>(`/api/v1/assistant/conversations/${conversationId}/messages`);
  }

  async sendMessage(conversationId: string, text: string, model?: AIModel, signal?: AbortSignal) {
    return this.request<AssistantResponse>(`/api/v1/assistant/conversations/${conversationId}/message`, {
      method: 'POST',
      body: JSON.stringify({ text, model }),
      signal,
    });
  }

  async getModels() {
    return this.request<ModelsResponse>('/api/v1/assistant/models');
  }

  async deleteConversation(id: string) {
    return this.request<{ message: string }>(`/api/v1/assistant/conversations/${id}`, {
      method: 'DELETE',
    });
  }

  async deleteAllConversations() {
    return this.request<{ message: string; deletedCount: number }>('/api/v1/assistant/conversations/all', {
      method: 'DELETE',
    });
  }

  // Budgets
  async getBudgets(params?: { isActive?: boolean; period?: BudgetPeriod }) {
    const searchParams = new URLSearchParams();
    if (params?.isActive !== undefined) searchParams.append('isActive', String(params.isActive));
    if (params?.period) searchParams.append('period', params.period);
    const query = searchParams.toString();
    return this.request<{ budgets: Budget[] }>(`/api/v1/budgets${query ? `?${query}` : ''}`);
  }

  async getBudgetSummary() {
    return this.request<BudgetSummary>('/api/v1/budgets/summary');
  }

  async getBudgetById(id: string) {
    return this.request<{ budget: Budget }>(`/api/v1/budgets/${id}`);
  }

  async createBudget(data: CreateBudgetData) {
    return this.request<{ budget: Budget }>('/api/v1/budgets', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateBudget(id: string, data: UpdateBudgetData) {
    return this.request<{ budget: Budget }>(`/api/v1/budgets/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteBudget(id: string) {
    return this.request(`/api/v1/budgets/${id}`, { method: 'DELETE' });
  }

  // Gamification
  async getUserStreak() {
    return this.request<{ streak: UserStreak }>('/api/v1/gamification/streak');
  }

  async getStreakStatus() {
    return this.request<StreakStatus>('/api/v1/gamification/streak/status');
  }

  async useStreakFreeze() {
    return this.request<{ success: boolean; message: string; freezesRemaining: number }>(
      '/api/v1/gamification/streak/freeze',
      { method: 'POST' }
    );
  }

  async restoreStreak() {
    return this.request<{ success: boolean; message: string; streak: UserStreak; monthlyRestoresRemaining: number }>(
      '/api/v1/gamification/streak/restore',
      { method: 'POST' }
    );
  }

  async getUserBadges() {
    return this.request<{ badges: UserBadge[] }>('/api/v1/gamification/badges');
  }

  async getAllBadges() {
    return this.request<{ badges: Badge[] }>('/api/v1/gamification/badges/all');
  }

  async getGamificationStats() {
    return this.request<{ stats: unknown }>('/api/v1/gamification/stats');
  }

  // =========================================================================
  // NOTIFICATIONS
  // =========================================================================
  async getNotifications(options?: { limit?: number; offset?: number; unreadOnly?: boolean }) {
    const params = new URLSearchParams();
    if (options?.limit) params.append('limit', String(options.limit));
    if (options?.offset) params.append('offset', String(options.offset));
    if (options?.unreadOnly) params.append('unreadOnly', 'true');
    const query = params.toString();
    return this.request<{ notifications: Notification[]; total: number; unreadCount: number }>(`/api/v1/notifications${query ? `?${query}` : ''}`);
  }

  async getUnreadNotificationCount() {
    return this.request<{ count: number }>('/api/v1/notifications/unread-count');
  }

  async markNotificationRead(id: string) {
    return this.request<{ message: string }>(`/api/v1/notifications/${id}/read`, { method: 'PATCH' });
  }

  async markAllNotificationsRead() {
    return this.request<{ message: string }>('/api/v1/notifications/read-all', { method: 'POST' });
  }

  // =========================================================================
  // CHALLENGES
  // =========================================================================
  async getChallenges(status?: string) {
    const query = status ? `?status=${status}` : '';
    return this.request<{ challenges: Challenge[] }>(`/api/v1/challenges${query}`);
  }

  async getChallengeSuggestions() {
    return this.request<{ suggestions: ChallengeSuggestion[] }>('/api/v1/challenges/suggestions');
  }

  async createChallenge(data: CreateChallengeInput) {
    return this.request<{ challenge: Challenge }>('/api/v1/challenges', { method: 'POST', body: JSON.stringify(data) });
  }

  async cancelChallenge(id: string) {
    return this.request<{ message: string }>(`/api/v1/challenges/${id}/cancel`, { method: 'POST' });
  }

  async evaluateChallenges() {
    return this.request<{ results: Array<{ id: string; status: string; progress: number }> }>('/api/v1/challenges/evaluate', { method: 'POST' });
  }

  // =========================================================================
  // HOUSEHOLD / FAMILY
  // =========================================================================
  async getHousehold() {
    return this.request<{ household: Household | null }>('/api/v1/household');
  }

  async createHousehold(name: string) {
    return this.request<{ household: Household }>('/api/v1/household', { method: 'POST', body: JSON.stringify({ name }) });
  }

  async inviteToHousehold(householdId: string, email: string, role?: string) {
    return this.request<{ invite: { token: string; expiresAt: string } }>(`/api/v1/household/${householdId}/invite`, {
      method: 'POST', body: JSON.stringify({ email, role }),
    });
  }

  async acceptHouseholdInvite(token: string) {
    return this.request<{ household: Household }>('/api/v1/household/accept-invite', { method: 'POST', body: JSON.stringify({ token }) });
  }

  async removeHouseholdMember(householdId: string, memberId: string) {
    return this.request<{ message: string }>(`/api/v1/household/${householdId}/members/${memberId}`, { method: 'DELETE' });
  }

  async createSharedBudget(householdId: string, data: { name: string; amountLimit: number; period?: string }) {
    return this.request<{ budget: SharedBudget }>(`/api/v1/household/${householdId}/budgets`, { method: 'POST', body: JSON.stringify(data) });
  }

  async createSharedGoal(householdId: string, data: { name: string; targetAmount: number; deadline?: string }) {
    return this.request<{ goal: SharedGoal }>(`/api/v1/household/${householdId}/goals`, { method: 'POST', body: JSON.stringify(data) });
  }

  async contributeToSharedGoal(householdId: string, goalId: string, amount: number) {
    return this.request<{ goal: SharedGoal }>(`/api/v1/household/${householdId}/goals/${goalId}/contribute`, { method: 'POST', body: JSON.stringify({ amount }) });
  }

  // =========================================================================
  // ONBOARDING
  // =========================================================================
  async getOnboardingProgress() {
    return this.request<{ progress: OnboardingProgress }>('/api/v1/onboarding/progress');
  }

  async completeOnboardingStep(stepId: string) {
    return this.request<{ progress: OnboardingProgress }>(`/api/v1/onboarding/complete/${stepId}`, { method: 'POST' });
  }

  async skipOnboarding() {
    return this.request<{ message: string }>('/api/v1/onboarding/skip', { method: 'POST' });
  }

  // =========================================================================
  // EDUCATION
  // =========================================================================
  async getEducationModules(filters?: { category?: string; difficulty?: string }) {
    const params = new URLSearchParams();
    if (filters?.category) params.append('category', filters.category);
    if (filters?.difficulty) params.append('difficulty', filters.difficulty);
    const query = params.toString();
    return this.request<{ modules: EducationModule[] }>(`/api/v1/education/modules${query ? `?${query}` : ''}`);
  }

  async getEducationModule(slug: string) {
    return this.request<{ module: EducationModule }>(`/api/v1/education/modules/${slug}`);
  }

  async getEducationProgress() {
    return this.request<{ progress: UserEducationProgress[]; summary: EducationSummary }>('/api/v1/education/progress');
  }

  async updateEducationProgress(moduleId: string, data: { completed?: boolean; score?: number }) {
    return this.request<{ progress: UserEducationProgress }>(`/api/v1/education/progress/${moduleId}`, { method: 'POST', body: JSON.stringify(data) });
  }

  // =========================================================================
  // MICRO-SAVINGS
  // =========================================================================
  async getMicroSavingsRules() {
    return this.request<{ rules: MicroSavingsRule[]; totalSaved: number }>('/api/v1/micro-savings');
  }

  async createMicroSavingsRule(data: CreateMicroSavingsInput) {
    return this.request<{ rule: MicroSavingsRule }>('/api/v1/micro-savings', { method: 'POST', body: JSON.stringify(data) });
  }

  async toggleMicroSavingsRule(id: string) {
    return this.request<{ rule: MicroSavingsRule }>(`/api/v1/micro-savings/${id}/toggle`, { method: 'PATCH' });
  }

  async deleteMicroSavingsRule(id: string) {
    return this.request(`/api/v1/micro-savings/${id}`, { method: 'DELETE' });
  }

  // =========================================================================
  // REVIEWS
  // =========================================================================
  async getWeeklyReview() {
    return this.request<{ review: WeeklyReview }>('/api/v1/reviews/weekly');
  }

  async getMonthlyReview() {
    return this.request<{ review: MonthlyReview }>('/api/v1/reviews/monthly');
  }

  // =========================================================================
  // PRIVACY MODE
  // =========================================================================
  async getPrivacyMode() {
    return this.request<{ privacyMode: boolean }>('/api/v1/onboarding/privacy-mode');
  }

  async togglePrivacyMode(enabled: boolean) {
    return this.request<{ privacyMode: boolean }>('/api/v1/onboarding/privacy-mode', {
      method: 'POST',
      body: JSON.stringify({ enabled }),
    });
  }

  // =========================================================================
  // USER PLAN
  // =========================================================================
  async getUserPlan() {
    try {
      return this.request<{ plan: { tier: string; startsAt: string; expiresAt: string | null } }>('/api/v1/onboarding/plan');
    } catch {
      return { plan: { tier: 'free', startsAt: new Date().toISOString(), expiresAt: null } };
    }
  }

  // =========================================================================
  // EXPENSE CHAT (Two-way conversational expense tracking)
  // =========================================================================
  async sendChatMessage(message: string) {
    return this.request<ChatResponse>('/api/v1/chat', {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  }

  async getChatDailySummary(date?: string) {
    const query = date ? `?date=${date}` : '';
    return this.request<ChatDailySummary>(`/api/v1/chat/daily${query}`);
  }

  async getChatState() {
    return this.request<ChatStateResponse>('/api/v1/chat/state');
  }

  async getChatCategories() {
    return this.request<{ categories: string[] }>('/api/v1/chat/categories');
  }

  async resetChat() {
    return this.request<{ message: string; state: string }>('/api/v1/chat/reset', {
      method: 'POST',
    });
  }

  async getChatGreeting() {
    return this.request<ChatGreetingResponse>('/api/v1/chat/greeting');
  }

  async getChatAnalytics() {
    return this.request<DailyAnalytics>('/api/v1/chat/analytics');
  }

  // =========================================================================
  // LOAN TRACKER
  // =========================================================================
  async getLoans(params?: { status?: string; loanType?: string }) {
    const query = new URLSearchParams();
    if (params?.status) query.set('status', params.status);
    if (params?.loanType) query.set('loanType', params.loanType);
    const qs = query.toString();
    return this.request<{ loans: Loan[] }>(`/api/v1/loans${qs ? `?${qs}` : ''}`);
  }

  async getLoanDetail(id: string) {
    return this.request<{ loan: Loan; dashboard: LoanDashboard; schedule: AmortizationRow[] }>(`/api/v1/loans/${id}`);
  }

  async createLoan(data: CreateLoanInput) {
    return this.request<{ loan: Loan }>('/api/v1/loans', { method: 'POST', body: JSON.stringify(data) });
  }

  async updateLoan(id: string, data: Partial<CreateLoanInput>) {
    return this.request<{ loan: Loan }>(`/api/v1/loans/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  }

  async deleteLoan(id: string) {
    return this.request(`/api/v1/loans/${id}`, { method: 'DELETE' });
  }

  async getLoanPayments(id: string) {
    return this.request<{ payments: LoanPayment[] }>(`/api/v1/loans/${id}/payments`);
  }

  async addLoanPayment(id: string, data: CreatePaymentInput) {
    return this.request<{ payment: LoanPayment }>(`/api/v1/loans/${id}/payments`, { method: 'POST', body: JSON.stringify(data) });
  }

  async updateLoanPayment(loanId: string, paymentId: string, data: Partial<CreatePaymentInput>) {
    return this.request<{ payment: LoanPayment }>(`/api/v1/loans/${loanId}/payments/${paymentId}`, { method: 'PUT', body: JSON.stringify(data) });
  }

  async deleteLoanPayment(loanId: string, paymentId: string) {
    return this.request(`/api/v1/loans/${loanId}/payments/${paymentId}`, { method: 'DELETE' });
  }

  async getLoanRecommendations(id: string, params: RecommendationParams) {
    const query = new URLSearchParams();
    if (params.extraPerMonth) query.set('extraPerMonth', String(params.extraPerMonth));
    if (params.lumpSum) query.set('lumpSum', String(params.lumpSum));
    if (params.lumpSumMonth !== undefined) query.set('lumpSumMonth', String(params.lumpSumMonth));
    if (params.reduceMonths) query.set('reduceMonths', String(params.reduceMonths));
    if (params.increaseEmiBy) query.set('increaseEmiBy', String(params.increaseEmiBy));
    if (params.targetCloseDate) query.set('targetCloseDate', params.targetCloseDate);
    if (params.tenureA) query.set('tenureA', String(params.tenureA));
    if (params.tenureB) query.set('tenureB', String(params.tenureB));
    const qs = query.toString();
    return this.request<LoanRecommendations>(`/api/v1/loans/${id}/recommendations${qs ? `?${qs}` : ''}`);
  }
}

export const api = new ApiClient(API_URL);

// Types
export interface User {
  id: string;
  email: string;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  type: 'expense' | 'income';
  isSystemDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export type TransactionMode = 'online' | 'offline';

export interface Transaction {
  id: string;
  type: 'expense' | 'income';
  amount: number;
  currency: string;
  occurredAt: string;
  categoryId: string;
  category?: { id: string; name: string; type: string };
  merchant: string | null;
  notes: string | null;
  paymentMethod: string | null;
  transactionMode: TransactionMode | null;
  platform: string | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface TransactionParams {
  page?: number;
  limit?: number;
  from?: string;
  to?: string;
  type?: 'expense' | 'income';
  categoryId?: string;
  q?: string;
  minAmount?: number;
  maxAmount?: number;
}

export interface PaginatedTransactions {
  transactions: Transaction[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface CreateTransactionData {
  type: 'expense' | 'income';
  amount: number;
  categoryId: string;
  occurredAt: string;
  merchant?: string;
  notes?: string;
  paymentMethod?: string;
  transactionMode?: TransactionMode;
  platform?: string;
  tags?: string[];
}

export interface RecurringRule {
  id: string;
  name: string;
  type: 'expense' | 'income';
  amount: number;
  currency: string;
  categoryId: string;
  category?: { id: string; name: string; type: string };
  merchant: string | null;
  notes: string | null;
  tags: string[];
  frequency: RecurringFrequency;
  interval: number;
  dayOfMonth: number | null;
  dayOfWeek: number | null;
  startDate: string;
  endDate: string | null;
  nextRunAt: string;
  lastRunAt: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export interface CreateRecurringData {
  name: string;
  type: 'expense' | 'income';
  amount: number;
  categoryId: string;
  frequency: RecurringFrequency;
  interval?: number;
  dayOfMonth?: number;
  dayOfWeek?: number;
  startDate: string;
  endDate?: string;
  merchant?: string;
  notes?: string;
  tags?: string[];
}

export interface SummaryData {
  period: string;
  totalIncome: number;
  totalExpense: number;
  netSavings: number;
  transactionCount: number;
}

export interface CategoryBreakdown {
  categoryId: string;
  categoryName: string;
  type: 'expense' | 'income';
  total: number;
  count: number;
  percentage: number;
}

export interface TrendData {
  period: string;
  income: number;
  expense: number;
  net: number;
}

export interface TopMerchant {
  merchant: string;
  total: number;
  count: number;
  percentage: number;
}

export interface Forecast {
  id: string;
  periodStart: string;
  periodEnd: string;
  totalPredicted: number;
  confidence: number;
  lowConfidence: boolean;
  byCategory: {
    categoryId: string;
    categoryName: string;
    predicted: number;
    confidence: number;
    trend: string;
  }[];
}

export interface SearchParams {
  query: string;
  mode?: 'keyword' | 'semantic' | 'hybrid';
  type?: 'expense' | 'income';
  categoryId?: string;
  paymentMethod?: string;
  platform?: string;
  transactionMode?: 'online' | 'offline';
  minAmount?: number;
  maxAmount?: number;
  from?: string;
  to?: string;
  sortBy?: 'date' | 'amount' | 'relevance';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface SearchResponse {
  results: SearchResult[];
  total: number;
  query: string;
  mode: string;
}

export interface SearchResult {
  id: string;
  type: 'expense' | 'income';
  amount: number;
  currency?: string;
  occurredAt: string;
  categoryId?: string;
  categoryName: string;
  merchant: string | null;
  notes: string | null;
  tags?: string[];
  paymentMethod?: string | null;
  platform?: string | null;
  transactionMode?: 'online' | 'offline' | null;
  score: number;
}

export interface SearchSuggestions {
  merchants: { name: string; count: number }[];
  categories: { name: string; count: number }[];
  tags: { name: string; count: number }[];
}

export interface SavedSearch {
  id: string;
  name: string;
  query: string;
  filters: Record<string, any> | null;
  createdAt: string;
}

export interface Conversation {
  id: string;
  title: string | null;
  messageCount?: number;
  lastMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string | object;
  createdAt: string;
}

export interface AssistantResponse {
  message: Message;
  data?: { type: string; value: unknown };
  suggestions?: string[];
}

// AI Models
export type AIModel = 'gpt-4-turbo-preview' | 'gpt-4o' | 'gpt-4o-mini' | 'gpt-3.5-turbo';

export interface AIModelInfo {
  id: AIModel;
  name: string;
  description: string;
}

export interface ModelsResponse {
  models: AIModelInfo[];
  openaiEnabled: boolean;
  defaultModel: AIModel;
}

// Budgets
export type BudgetPeriod = 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export interface Budget {
  id: string;
  userId: string;
  categoryId: string;
  category: { id: string; name: string; type: string };
  amountLimit: number;
  period: BudgetPeriod;
  alertAt: number;
  isActive: boolean;
  spent: number;
  remaining: number;
  percentUsed: number;
  isOverBudget: boolean;
  isNearLimit: boolean;
  periodStart: string;
  periodEnd: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateBudgetData {
  categoryId: string;
  amountLimit: number;
  period?: BudgetPeriod;
  alertAt?: number;
}

export interface UpdateBudgetData {
  amountLimit?: number;
  period?: BudgetPeriod;
  alertAt?: number;
  isActive?: boolean;
}

export interface BudgetSummary {
  totalBudgets: number;
  totalBudgeted: number;
  totalSpent: number;
  overBudgetCount: number;
  nearLimitCount: number;
  budgets: Budget[];
}

// Gamification
export interface UserStreak {
  id: string;
  userId: string;
  currentStreak: number;
  longestStreak: number;
  lastActivityDate: string | null;
  totalTransactions: number;
  // Streak Freeze
  streakFreezeAvailable: number;
  streakFreezeUsedAt: string | null;
  lastFreezeResetAt: string | null;
  // Streak Restore
  streakLostAt: string | null;
  previousStreak: number;
  restoredCount: number;
  // Monthly restore limit
  monthlyRestoresUsed: number;
  monthlyRestoreResetAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Milestone {
  days: number;
  name: string;
  icon: string;
  special: boolean;
}

export interface MilestoneProgress {
  current: Milestone | null;
  next: Milestone | null;
  daysToNext: number | null;
}

export interface StreakStatus extends UserStreak {
  hoursUntilExpiry: number;
  minutesUntilExpiry: number;
  isExpiring: boolean;
  hasExpired: boolean;
  milestone: MilestoneProgress | null;
  canRestore: boolean;
  canUseFreeze: boolean;
  allMilestones: Milestone[];
  monthlyRestoresRemaining: number;
  maxMonthlyRestores: number;
}

export interface Badge {
  id: string;
  code: string;
  name: string;
  description: string | null;
  icon: string;
  requirement: { type: string; value: number };
}

export interface UserBadge {
  id: string;
  userId: string;
  badgeId: string;
  badge: Badge;
  earnedAt: string;
}

// =========================================================================
// NEW FEATURE TYPES
// =========================================================================

export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface Challenge {
  id: string;
  type: string;
  title: string;
  description: string | null;
  targetAmount: number | null;
  categoryId: string | null;
  startDate: string;
  endDate: string;
  status: string;
  progress: number;
  createdAt: string;
}

export interface ChallengeSuggestion {
  type: string;
  title: string;
  description: string;
  categoryId: string;
  targetAmount: number;
  suggestedDays: number;
}

export interface CreateChallengeInput {
  type: string;
  title: string;
  description?: string;
  targetAmount?: number;
  categoryId?: string;
  startDate: string;
  endDate: string;
}

export interface Household {
  id: string;
  name: string;
  createdBy: string;
  members: HouseholdMember[];
  sharedBudgets: SharedBudget[];
  sharedGoals: SharedGoal[];
}

export interface HouseholdMember {
  id: string;
  userId: string;
  role: string;
  user: { id: string; email: string };
  joinedAt: string;
}

export interface SharedBudget {
  id: string;
  householdId: string;
  name: string;
  amountLimit: number;
  period: string;
  isActive: boolean;
}

export interface SharedGoal {
  id: string;
  householdId: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string | null;
  status: string;
}

export interface OnboardingProgress {
  currentDay: number;
  totalDays: number;
  completedSteps: string[];
  completedCount: number;
  totalSteps: number;
  progressPercentage: number;
  nextStep: OnboardingStep | null;
  availableSteps: Array<OnboardingStep & { completed: boolean }>;
  isComplete: boolean;
}

export interface OnboardingStep {
  id: string;
  day: number;
  title: string;
  description: string;
  action: string;
  category: string;
}

export interface EducationModule {
  id: string;
  slug: string;
  title: string;
  description: string;
  content: {
    sections: Array<{ title: string; text: string }>;
    quiz: Array<{ question: string; options: string[]; correct: number }>;
  };
  difficulty: string;
  category: string;
  orderIndex: number;
}

export interface UserEducationProgress {
  id: string;
  userId: string;
  moduleId: string;
  completed: boolean;
  score: number | null;
  completedAt: string | null;
  module?: { slug: string; title: string; category: string };
}

export interface EducationSummary {
  totalModules: number;
  completed: number;
  inProgress: number;
  averageScore: number;
  completionPercentage: number;
}

export interface MicroSavingsRule {
  id: string;
  type: string;
  roundTo: number | null;
  percentage: number | null;
  fixedAmount: number | null;
  goalId: string | null;
  isActive: boolean;
  totalSaved: number;
}

export interface CreateMicroSavingsInput {
  type: 'round_up' | 'percentage' | 'fixed';
  roundTo?: number;
  percentage?: number;
  fixedAmount?: number;
  goalId?: string;
}

export interface WeeklyReview {
  period: { start: string; end: string };
  totalSpent: number;
  totalIncome: number;
  netSavings: number;
  transactionCount: number;
  topCategories: Array<{ name: string; amount: number }>;
  comparison: {
    previousWeekSpent: number;
    changePercent: number;
    direction: string;
  };
}

export interface MonthlyReview {
  month: string;
  period: { start: string; end: string };
  totalSpent: number;
  totalIncome: number;
  netSavings: number;
  savingsRate: number;
  transactionCount: number;
  budgetPerformance: Array<{
    category: string;
    spent: number;
    limit: number;
    percentage: number;
    status: string;
  }>;
  categoriesOverBudget: string[];
  categoriesOnTrack: string[];
}

// Chat (Expense Tracker) types
export interface ChatResponse {
  reply: string;
  data: {
    type: 'confirmation' | 'summary' | 'saved' | 'error' | 'question' | 'correction' | 'farewell';
    entries?: Array<{ category: string; amount: number; note?: string; id?: string }>;
    date?: string;
    total?: number;
    quickReplies?: string[];
    suggestedCategories?: string[];
    microTip?: string;
  } | null;
  state: 'IDLE' | 'COLLECTING_MISSING_FIELDS' | 'AWAITING_CONFIRMATION' | 'AWAITING_CORRECTION_CHOICE' | 'SAVED';
  microTip?: string | null;
}

export interface ChatGreetingResponse {
  greeting: string;
  quickReplies: string[];
  todayCount: number;
  todayTotal: number;
}

export interface ChatDailySummary {
  date: string;
  entries: Array<{
    id: string;
    category: string;
    amount: number;
    note: string | null;
    paymentMethod: string | null;
    createdAt: string;
  }>;
  total: number;
  count: number;
}

export interface ChatStateResponse {
  state: string;
  pendingEntries: Array<{
    category?: string;
    amount?: number;
    note?: string;
    isApprox: boolean;
    missingFields: string[];
  }>;
  pendingDate: string | null;
}

export interface DailyAnalytics {
  today: {
    total: number;
    count: number;
    categories: Array<{ name: string; amount: number; count: number }>;
  };
  comparison: {
    vsYesterday: number | null;
    vsDailyAverage: number | null;
  };
  budgetProgress: Array<{
    categoryName: string;
    spent: number;
    limit: number;
    percentage: number;
  }>;
  aiInsight: string | null;
}

// ─── Loan Tracker Types ─────────────────────────────────────────

export interface Loan {
  id: string;
  loanName: string;
  lenderName: string | null;
  loanType: string;
  principalAmount: number;
  interestRateAnnual: number;
  interestType: string;
  tenureMonths: number;
  startDate: string;
  emiDayOfMonth: number | null;
  prepaymentAllowed: boolean;
  prepaymentPenaltyPercent: number;
  foreclosureFeeFlat: number;
  notes: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface LoanPayment {
  id: string;
  loanId: string;
  paymentDate: string;
  amount: number;
  paymentType: string;
  notes: string | null;
  createdAt: string;
}

export interface LoanDashboard {
  emi: number;
  totalPayable: number;
  totalInterest: number;
  totalPrincipalPaidToDate: number;
  totalInterestPaidToDate: number;
  totalPaidToDate: number;
  remainingPrincipal: number;
  remainingInterestEstimate: number;
  remainingBalance: number;
  progressPercent: number;
  nextPaymentDate: string | null;
  nextPaymentAmount: number;
  estimatedCloseDate: string;
}

export interface AmortizationRow {
  monthNumber: number;
  paymentDate: string;
  openingPrincipal: number;
  emiAmount: number;
  interestComponent: number;
  principalComponent: number;
  closingPrincipal: number;
  cumulativeInterestPaid: number;
  cumulativePrincipalPaid: number;
  status?: 'paid' | 'projected';
}

export interface CreateLoanInput {
  loanName: string;
  lenderName?: string;
  loanType: string;
  principalAmount: number;
  interestRateAnnual: number;
  interestType: string;
  tenureMonths: number;
  startDate: string;
  emiDayOfMonth?: number;
  prepaymentAllowed?: boolean;
  prepaymentPenaltyPercent?: number;
  foreclosureFeeFlat?: number;
  notes?: string;
}

export interface CreatePaymentInput {
  paymentDate: string;
  amount: number;
  paymentType: string;
  notes?: string;
}

export interface RecommendationParams {
  extraPerMonth?: number;
  lumpSum?: number;
  lumpSumMonth?: number;
  reduceMonths?: number;
  increaseEmiBy?: number;
  targetCloseDate?: string;
  tenureA?: number;
  tenureB?: number;
}

export interface LoanScenario {
  scenarioName: string;
  emi: number;
  tenureMonths: number;
  closeDate: string;
  totalInterest: number;
  interestSaved: number;
  extraOutflowPerMonth: number;
  netSavings: number;
}

export interface TenureSide {
  tenureMonths: number;
  emi: number;
  totalInterest: number;
  totalPayable: number;
  closeDate: string;
}

export interface TenureComparison {
  tenureA: TenureSide;
  tenureB: TenureSide;
  emiDifference: number;
  interestSaved: number;
  monthsSaved: number;
  recommendation: string;
}

export interface TenureSavingsRow {
  offsetYears: number;
  tenureMonths: number;
  emi: number;
  totalInterest: number;
  totalPayable: number;
  closeDate: string;
  interestSaved: number;
  emiIncrease: number;
}

export interface TenureSavingsGrid {
  baseline: TenureSide;
  rows: TenureSavingsRow[];
}

export interface LoanRecommendations {
  baseline: LoanScenario;
  scenarios: LoanScenario[];
  bestScenario: LoanScenario | null;
  bestExplanation: string;
  tips: string[];
  tenureComparison?: TenureComparison;
  tenureSavingsGrid?: TenureSavingsGrid;
}
