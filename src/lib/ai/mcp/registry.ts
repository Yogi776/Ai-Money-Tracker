/**
 * MCP Tool Registry
 * 
 * Central registry of all available tools with:
 * - Definitions and schemas
 * - Categories for planning
 * - Metadata for validation
 */

import { ToolDefinition } from "./types";

// Tool registry
export const TOOL_REGISTRY: Record<string, ToolDefinition> = {
  // Summary tools
  getSpendSummary: {
    name: "getSpendSummary",
    description: "Get a summary of spending for a specific period (month, quarter, year, or custom date range)",
    parameters: {
      type: "object",
      properties: {
        period: { type: "string", enum: ["month", "quarter", "year", "custom"], description: "Time period to analyze" },
        startDate: { type: "string", description: "Start date (YYYY-MM-DD) for custom period" },
        endDate: { type: "string", description: "End date (YYYY-MM-DD) for custom period" },
        monthsBack: { type: "number", description: "Months back from current (0 = current month)" },
      },
      required: ["period"],
    },
    category: "summary",
    returnsNumericData: true,
  },

  getTopCategories: {
    name: "getTopCategories",
    description: "Get top spending categories for a period",
    parameters: {
      type: "object",
      properties: {
        limit: { type: "number", description: "Max categories to return (default 10)" },
        period: { type: "string", enum: ["month", "quarter", "year"], description: "Time period" },
      },
    },
    category: "summary",
    returnsNumericData: true,
  },

  getRecurringUpcoming: {
    name: "getRecurringUpcoming",
    description: "Get upcoming scheduled/recurring expenses",
    parameters: {
      type: "object",
      properties: {
        days: { type: "number", description: "Days to look ahead (default 30)" },
      },
    },
    category: "summary",
    returnsNumericData: true,
  },

  // Budget tools
  getBudgetVsActual: {
    name: "getBudgetVsActual",
    description: "Compare budget vs actual spending for a month",
    parameters: {
      type: "object",
      properties: {
        month: { type: "number", description: "Month (1-12)" },
        year: { type: "number", description: "Year" },
      },
    },
    category: "budget",
    returnsNumericData: true,
  },

  getBudgetAlerts: {
    name: "getBudgetAlerts",
    description: "Get current budget alerts and warnings",
    parameters: {
      type: "object",
      properties: {},
    },
    category: "budget",
    returnsNumericData: true,
  },

  suggestBudget: {
    name: "suggestBudget",
    description: "Suggest a monthly budget based on spending history",
    parameters: {
      type: "object",
      properties: {
        monthsToAnalyze: { type: "number", description: "Months of history to analyze (default 3)" },
        targetSavings: { type: "number", description: "Target monthly savings amount" },
      },
    },
    category: "budget",
    returnsNumericData: true,
  },

  // Analysis tools
  detectAnomalies: {
    name: "detectAnomalies",
    description: "Find unusually high spending transactions",
    parameters: {
      type: "object",
      properties: {
        threshold: { type: "number", description: "Sensitivity in std deviations (default 2)" },
      },
    },
    category: "analysis",
    returnsNumericData: true,
  },

  predictNextMonth: {
    name: "predictNextMonth",
    description: "Predict next month's expenses based on history",
    parameters: {
      type: "object",
      properties: {
        monthsToAnalyze: { type: "number", description: "Historical months to analyze (default 6)" },
      },
    },
    category: "analysis",
    returnsNumericData: true,
  },

  compareSpending: {
    name: "compareSpending",
    description: "Compare spending between two months",
    parameters: {
      type: "object",
      properties: {
        period1: { type: "object", properties: { month: { type: "number" }, year: { type: "number" } }, required: ["month", "year"] },
        period2: { type: "object", properties: { month: { type: "number" }, year: { type: "number" } }, required: ["month", "year"] },
      },
      required: ["period1", "period2"],
    },
    category: "analysis",
    returnsNumericData: true,
  },

  getSpendingTrends: {
    name: "getSpendingTrends",
    description: "Get spending trends over multiple months",
    parameters: {
      type: "object",
      properties: {
        months: { type: "number", description: "Number of months to analyze (default 6)" },
      },
    },
    category: "analysis",
    returnsNumericData: true,
  },

  getPaymentModeAnalysis: {
    name: "getPaymentModeAnalysis",
    description: "Analyze spending by payment method (UPI, Cash, Credit Card, etc.)",
    parameters: {
      type: "object",
      properties: {
        period: { type: "string", enum: ["month", "quarter", "year"], description: "Time period" },
      },
    },
    category: "analysis",
    returnsNumericData: true,
  },

  getMerchantAnalysis: {
    name: "getMerchantAnalysis",
    description: "Analyze spending by merchant/vendor",
    parameters: {
      type: "object",
      properties: {
        limit: { type: "number", description: "Max merchants to return (default 10)" },
        period: { type: "string", enum: ["month", "quarter", "year"], description: "Time period" },
      },
    },
    category: "analysis",
    returnsNumericData: true,
  },

  detectRecurringPatterns: {
    name: "detectRecurringPatterns",
    description: "Detect recurring spending patterns that could be automated",
    parameters: {
      type: "object",
      properties: {
        minOccurrences: { type: "number", description: "Min occurrences to detect (default 3)" },
        confidenceThreshold: { type: "number", description: "Min confidence % (default 60)" },
      },
    },
    category: "analysis",
    returnsNumericData: false,
  },

  findDuplicates: {
    name: "findDuplicates",
    description: "Find potential duplicate expenses",
    parameters: {
      type: "object",
      properties: {
        days: { type: "number", description: "Days to check (default 30)" },
        amountTolerance: { type: "number", description: "Amount tolerance % (default 1)" },
      },
    },
    category: "analysis",
    returnsNumericData: false,
  },

  getSavingsInsights: {
    name: "getSavingsInsights",
    description: "Get insights on potential savings and recommendations",
    parameters: {
      type: "object",
      properties: {
        targetSavings: { type: "number", description: "Target monthly savings" },
      },
    },
    category: "analysis",
    returnsNumericData: true,
  },

  getSpendingStreak: {
    name: "getSpendingStreak",
    description: "Get spending streak info (days under budget)",
    parameters: {
      type: "object",
      properties: {
        dailyLimit: { type: "number", description: "Daily spending limit" },
      },
    },
    category: "analysis",
    returnsNumericData: true,
  },

  // Search tools
  searchExpenses: {
    name: "searchExpenses",
    description: "Search expenses with filters (category, merchant, amount, date, etc.)",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search text in description/notes/merchant" },
        category: { type: "string", description: "Category name filter" },
        merchant: { type: "string", description: "Merchant name filter" },
        minAmount: { type: "number", description: "Minimum amount" },
        maxAmount: { type: "number", description: "Maximum amount" },
        startDate: { type: "string", description: "Start date (YYYY-MM-DD)" },
        endDate: { type: "string", description: "End date (YYYY-MM-DD)" },
        paymentMode: { type: "string", description: "Payment mode filter" },
        limit: { type: "number", description: "Max results (default 20)" },
      },
    },
    category: "search",
    returnsNumericData: true,
  },

  getExpenseDetails: {
    name: "getExpenseDetails",
    description: "Get detailed information about a specific expense",
    parameters: {
      type: "object",
      properties: {
        expenseId: { type: "string", description: "Expense ID" },
        description: { type: "string", description: "Search by description/merchant" },
      },
    },
    category: "search",
    returnsNumericData: false,
  },

  suggestCategories: {
    name: "suggestCategories",
    description: "Suggest categories for uncategorized expenses",
    parameters: {
      type: "object",
      properties: {
        limit: { type: "number", description: "Max suggestions (default 20)" },
      },
    },
    category: "search",
    returnsNumericData: false,
  },

  // India-specific tools
  getFiscalYearAnalysis: {
    name: "getFiscalYearAnalysis",
    description: "Get Indian fiscal year (April-March) spending analysis",
    parameters: {
      type: "object",
      properties: {
        fiscalYear: { type: "string", description: "Fiscal year (e.g., '2025-26')" },
      },
    },
    category: "india",
    returnsNumericData: true,
  },

  getEMISummary: {
    name: "getEMISummary",
    description: "Get summary of EMI and loan payments",
    parameters: {
      type: "object",
      properties: {},
    },
    category: "india",
    returnsNumericData: true,
  },

  getInvestmentSummary: {
    name: "getInvestmentSummary",
    description: "Get summary of investments (SIP, Mutual Funds, etc.)",
    parameters: {
      type: "object",
      properties: {
        period: { type: "string", enum: ["month", "quarter", "year", "fiscalYear"], description: "Time period" },
      },
    },
    category: "india",
    returnsNumericData: true,
  },

  getRefundSummary: {
    name: "getRefundSummary",
    description: "Get summary of refunds and net spending",
    parameters: {
      type: "object",
      properties: {
        period: { type: "string", enum: ["month", "quarter", "year"], description: "Time period" },
      },
    },
    category: "india",
    returnsNumericData: true,
  },

  // Action tools
  createExpenseDraft: {
    name: "createExpenseDraft",
    description: "Create a draft expense for user confirmation",
    parameters: {
      type: "object",
      properties: {
        amount: { type: "number", description: "Amount in INR" },
        categoryName: { type: "string", description: "Category name" },
        merchantName: { type: "string", description: "Merchant name" },
        description: { type: "string", description: "Description" },
        date: { type: "string", description: "Date (YYYY-MM-DD)" },
        paymentMode: { type: "string", enum: ["UPI", "CASH", "DEBIT_CARD", "CREDIT_CARD", "NET_BANKING", "WALLET"], description: "Payment method" },
      },
      required: ["amount"],
    },
    category: "action",
    returnsNumericData: false,
  },

  createBudgetDraft: {
    name: "createBudgetDraft",
    description: "Create a budget plan draft for user confirmation",
    parameters: {
      type: "object",
      properties: {
        totalBudget: { type: "number", description: "Total monthly budget in INR" },
        categoryBudgets: { type: "array", items: { type: "object", properties: { categoryName: { type: "string" }, amount: { type: "number" } } }, description: "Category budgets" },
        month: { type: "number", description: "Month (1-12)" },
        year: { type: "number", description: "Year" },
      },
    },
    category: "action",
    returnsNumericData: false,
  },
};

// Get all tool names
export function getAllToolNames(): string[] {
  return Object.keys(TOOL_REGISTRY);
}

// Get tools by category
export function getToolsByCategory(category: ToolDefinition["category"]): ToolDefinition[] {
  return Object.values(TOOL_REGISTRY).filter((tool) => tool.category === category);
}

// Get tool definition
export function getToolDefinition(toolName: string): ToolDefinition | undefined {
  return TOOL_REGISTRY[toolName];
}

// Check if tool returns numeric data (for validation)
export function toolReturnsNumericData(toolName: string): boolean {
  return TOOL_REGISTRY[toolName]?.returnsNumericData ?? false;
}

// Get OpenAI-compatible tool definitions
export function getOpenAIToolDefinitions() {
  return Object.values(TOOL_REGISTRY).map((tool) => ({
    type: "function" as const,
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
    },
  }));
}
