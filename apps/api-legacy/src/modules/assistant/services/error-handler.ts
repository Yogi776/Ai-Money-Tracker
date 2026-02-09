/**
 * Smart Error Handler Service
 * Provides user-friendly error messages, graceful fallbacks, and recovery suggestions
 */

// =============================================================================
// ERROR TYPES AND INTERFACES
// =============================================================================

export type ErrorCategory = 'data' | 'service' | 'validation' | 'authorization' | 'unknown';
export type ErrorSeverity = 'critical' | 'warning' | 'info';

export interface SmartErrorResponse {
  userMessage: string;
  suggestion: string;
  partialData?: unknown;
  canRetry: boolean;
  alternativeQueries: string[];
  errorCategory: ErrorCategory;
  severity: ErrorSeverity;
}

export interface DataValidationResult {
  isValid: boolean;
  issues: string[];
  suggestions: string[];
  minimumDataMet: boolean;
}

// =============================================================================
// ERROR HANDLER CLASS
// =============================================================================

export class SmartErrorHandler {
  /**
   * Handle any error and return a user-friendly response
   */
  handleError(error: unknown, context?: ErrorContext): SmartErrorResponse {
    const category = this.categorizeError(error);
    const errorMessage = this.extractErrorMessage(error);
    
    return {
      userMessage: this.getUserFriendlyMessage(category, errorMessage, context),
      suggestion: this.getSuggestion(category, context),
      canRetry: this.canRetry(category),
      alternativeQueries: this.getAlternativeQueries(context),
      errorCategory: category,
      severity: this.getSeverity(category),
    };
  }

  /**
   * Categorize an error based on its type and message
   */
  private categorizeError(error: unknown): ErrorCategory {
    const errorMessage = this.extractErrorMessage(error).toLowerCase();
    const errorName = error instanceof Error ? error.name : '';

    // Database/Prisma errors
    if (errorName.includes('Prisma') || errorMessage.includes('database') || 
        errorMessage.includes('connection') || errorMessage.includes('query')) {
      return 'data';
    }

    // Validation errors
    if (errorName === 'ZodError' || errorMessage.includes('validation') || 
        errorMessage.includes('invalid') || errorMessage.includes('required')) {
      return 'validation';
    }

    // Authorization errors
    if (errorMessage.includes('unauthorized') || errorMessage.includes('forbidden') ||
        errorMessage.includes('permission') || errorMessage.includes('access denied')) {
      return 'authorization';
    }

    // Service errors (OpenAI, external APIs)
    if (errorMessage.includes('openai') || errorMessage.includes('api') ||
        errorMessage.includes('timeout') || errorMessage.includes('rate limit')) {
      return 'service';
    }

    return 'unknown';
  }

  /**
   * Extract error message from any error type
   */
  private extractErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }
    if (typeof error === 'string') {
      return error;
    }
    if (error && typeof error === 'object' && 'message' in error) {
      return String((error as { message: unknown }).message);
    }
    return 'An unexpected error occurred';
  }

  /**
   * Get user-friendly message based on error category
   */
  private getUserFriendlyMessage(
    category: ErrorCategory, 
    _originalMessage: string,
    context?: ErrorContext
  ): string {
    const contextInfo = context?.queryType ? ` while processing your ${context.queryType} request` : '';

    switch (category) {
      case 'data':
        return `I couldn't retrieve your financial data${contextInfo}. This might be a temporary issue with our database.`;
      
      case 'validation':
        return `I had trouble understanding your request${contextInfo}. Could you rephrase it?`;
      
      case 'authorization':
        return `I don't have permission to access that information. Please make sure you're logged in.`;
      
      case 'service':
        return `I'm having trouble connecting to our AI service${contextInfo}. Let me try a simpler approach.`;
      
      default:
        return `I encountered an unexpected issue${contextInfo}. I'll do my best to help you with what I can.`;
    }
  }

  /**
   * Get actionable suggestion based on error category
   */
  private getSuggestion(category: ErrorCategory, context?: ErrorContext): string {
    switch (category) {
      case 'data':
        if (context?.hasPartialData) {
          return 'I was able to get some of your data. Here\'s what I found:';
        }
        return 'Try asking about a different time period, or check if you have transactions recorded.';
      
      case 'validation':
        return 'Try being more specific. For example: "How much did I spend on food last month?"';
      
      case 'authorization':
        return 'Please refresh the page and log in again to continue.';
      
      case 'service':
        return 'I can still help with basic queries. Try asking something simpler.';
      
      default:
        return 'Try one of the suggested questions below, or rephrase your question.';
    }
  }

  /**
   * Determine if the operation can be retried
   */
  private canRetry(category: ErrorCategory): boolean {
    return category === 'data' || category === 'service';
  }

  /**
   * Get severity level for the error
   */
  private getSeverity(category: ErrorCategory): ErrorSeverity {
    switch (category) {
      case 'authorization':
        return 'critical';
      case 'data':
      case 'service':
        return 'warning';
      default:
        return 'info';
    }
  }

  /**
   * Get alternative queries based on context
   */
  private getAlternativeQueries(context?: ErrorContext): string[] {
    const defaultQueries = [
      'How much did I spend last month?',
      'Show my spending by category',
      'What are my top expenses?',
    ];

    if (!context?.queryType) {
      return defaultQueries;
    }

    const queryAlternatives: Record<string, string[]> = {
      spending: [
        'Show my total spending this month',
        'What did I spend on food?',
        'Show my spending trend',
      ],
      forecast: [
        'What will I spend next month?',
        'Show my spending trend',
        'How can I reduce my spending?',
      ],
      savings: [
        'How can I save money?',
        'What are my biggest expenses?',
        'Show savings opportunities',
      ],
      goals: [
        'Show my financial goals',
        'How much have I saved?',
        'What\'s my savings rate?',
      ],
      comparison: [
        'Compare this month to last month',
        'Show my spending trend',
        'Am I spending more than usual?',
      ],
    };

    return queryAlternatives[context.queryType] || defaultQueries;
  }

  /**
   * Validate data availability and return helpful feedback
   */
  validateDataAvailability(data: DataAvailability): DataValidationResult {
    const issues: string[] = [];
    const suggestions: string[] = [];
    let minimumDataMet = true;

    // Check transaction count
    if (data.transactionCount === 0) {
      issues.push('No transactions found in the selected period');
      suggestions.push('Try selecting a different date range');
      suggestions.push('Add some transactions to get started');
      minimumDataMet = false;
    } else if (data.transactionCount < 5) {
      issues.push('Very few transactions found');
      suggestions.push('More transactions will improve accuracy');
    }

    // Check date range
    if (data.daysOfData < 7) {
      issues.push('Limited historical data available');
      suggestions.push('Forecasts work best with at least 30 days of data');
    }

    // Check category coverage
    if (data.categoryCount < 2) {
      issues.push('Transactions are in very few categories');
      suggestions.push('Categorize your transactions for better insights');
    }

    // Check for recent data
    if (data.lastTransactionDaysAgo > 30) {
      issues.push('No recent transactions found');
      suggestions.push('Add your recent expenses for accurate analysis');
    }

    return {
      isValid: issues.length === 0,
      issues,
      suggestions,
      minimumDataMet,
    };
  }

  /**
   * Create a graceful fallback response when main query fails
   */
  createFallbackResponse(
    originalQuery: string,
    partialData?: unknown,
    error?: SmartErrorResponse
  ): FallbackResponse {
    const response: FallbackResponse = {
      text: this.createFallbackText(originalQuery, error),
      suggestions: error?.alternativeQueries || [
        'How much did I spend this month?',
        'Show my categories',
        'What are my top expenses?',
      ],
      partialData,
      wasGracefulFallback: true,
    };

    if (partialData) {
      response.text += '\n\nHere\'s what I could find:';
    }

    return response;
  }

  /**
   * Create fallback text based on the original query
   */
  private createFallbackText(originalQuery: string, error?: SmartErrorResponse): string {
    let text = '';

    if (error) {
      text = `${error.userMessage}\n\n${error.suggestion}`;
    } else {
      text = `I had some trouble processing your request about "${originalQuery.slice(0, 50)}${originalQuery.length > 50 ? '...' : ''}".`;
    }

    return text;
  }

  /**
   * Handle missing data scenario
   */
  handleMissingData(dataType: string, context?: ErrorContext): SmartErrorResponse {
    return {
      userMessage: `I don't have enough ${dataType} data to answer your question accurately.`,
      suggestion: this.getMissingDataSuggestion(dataType),
      canRetry: false,
      alternativeQueries: this.getAlternativeQueries(context),
      errorCategory: 'data',
      severity: 'info',
    };
  }

  /**
   * Get suggestion for missing data scenarios
   */
  private getMissingDataSuggestion(dataType: string): string {
    const suggestions: Record<string, string> = {
      transaction: 'Add some transactions to get started with spending analysis.',
      historical: 'I need at least a few weeks of data for accurate forecasts.',
      category: 'Categorize your transactions for better insights.',
      income: 'Set up your income information for budget recommendations.',
      goal: 'Create a financial goal to track your progress.',
    };

    return suggestions[dataType] || 'Add more financial data to enable this feature.';
  }
}

// =============================================================================
// SUPPORTING INTERFACES
// =============================================================================

export interface ErrorContext {
  queryType?: string;
  hasPartialData?: boolean;
  userId?: string;
  originalQuery?: string;
}

export interface DataAvailability {
  transactionCount: number;
  daysOfData: number;
  categoryCount: number;
  lastTransactionDaysAgo: number;
}

export interface FallbackResponse {
  text: string;
  suggestions: string[];
  partialData?: unknown;
  wasGracefulFallback: boolean;
}

// =============================================================================
// SINGLETON EXPORT
// =============================================================================

export const smartErrorHandler = new SmartErrorHandler();
