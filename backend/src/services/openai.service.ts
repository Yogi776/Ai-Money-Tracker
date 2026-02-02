import OpenAI from 'openai';
import { env } from '../config/env.js';
import { dataAnalystAgent, QueryIntent } from '../modules/assistant/agents/data-analyst.js';
import { costSavingAgent } from '../modules/assistant/agents/cost-saving.js';
import { costOptimizationAgent } from '../modules/assistant/agents/cost-optimization.js';
import { forecastAgent } from '../modules/assistant/agents/forecast-agent.js';
import { goalAgent } from '../modules/assistant/agents/goal-agent.js';
import { scenarioAgent } from '../modules/assistant/agents/scenario-agent.js';
import { advisorAgent } from '../modules/assistant/agents/advisor-agent.js';
import { benchmarkAgent } from '../modules/assistant/agents/benchmark-agent.js';
import { cacheService } from './cache.service.js';
import { logger } from '../utils/logger.js';

// Available models for selection
export const AVAILABLE_MODELS = [
  { id: 'gpt-4-turbo-preview', name: 'GPT-4 Turbo', description: 'Most capable, best for complex analysis' },
  { id: 'gpt-4o', name: 'GPT-4o', description: 'Fast and highly capable' },
  { id: 'gpt-4o-mini', name: 'GPT-4o Mini', description: 'Fast and affordable' },
  { id: 'gpt-3.5-turbo', name: 'GPT-3.5 Turbo', description: 'Fastest, basic queries' },
] as const;

export type AIModelId = typeof AVAILABLE_MODELS[number]['id'];

// Tool definitions for function calling
const tools: OpenAI.Chat.Completions.ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'get_total_spending',
      description: 'Get the total amount spent by the user in a specific time period, optionally filtered by category. Returns structured data suitable for visualization.',
      parameters: {
        type: 'object',
        properties: {
          period: {
            type: 'string',
            enum: ['this_month', 'last_month', 'this_year', 'last_30_days', 'last_90_days'],
            description: 'The time period to query',
          },
          category: {
            type: 'string',
            description: 'Optional category to filter by (e.g., food, transport, shopping)',
          },
        },
        required: ['period'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_category_breakdown',
      description: 'Get spending breakdown by category for a specific time period. Returns chart-ready data with percentages.',
      parameters: {
        type: 'object',
        properties: {
          period: {
            type: 'string',
            enum: ['this_month', 'last_month', 'this_year', 'last_30_days', 'last_90_days'],
            description: 'The time period to query',
          },
          type: {
            type: 'string',
            enum: ['expense', 'income'],
            description: 'Transaction type to analyze',
          },
        },
        required: ['period'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_spending_trend',
      description: 'Get monthly spending trend over a number of months. Returns time-series data for trend visualization.',
      parameters: {
        type: 'object',
        properties: {
          months: {
            type: 'number',
            description: 'Number of months to analyze (default 6)',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_top_expenses',
      description: 'Get the top/largest expenses for a time period. Returns a ranked list of transactions.',
      parameters: {
        type: 'object',
        properties: {
          period: {
            type: 'string',
            enum: ['this_month', 'last_month', 'this_year', 'last_30_days', 'last_90_days'],
            description: 'The time period to query',
          },
          limit: {
            type: 'number',
            description: 'Number of top expenses to return (default 5)',
          },
        },
        required: ['period'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'compare_periods',
      description: 'Compare spending between two time periods (e.g., this month vs last month). Returns comparison data with percent change.',
      parameters: {
        type: 'object',
        properties: {
          comparison_type: {
            type: 'string',
            enum: ['month_over_month', 'year_over_year'],
            description: 'Type of comparison to make',
          },
        },
        required: ['comparison_type'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'analyze_savings',
      description: 'Analyze spending patterns and identify potential savings opportunities. Returns detailed recommendations with priority levels.',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_optimization_plan',
      description: 'Create a personalized budget optimization plan with actionable recommendations, weekly goals, and budget breakdown.',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_forecast',
      description: 'Get AI-powered spending forecast for next month with detailed insights, predictions by category, trend analysis, and actionable recommendations. Uses multiple forecasting methods (moving averages, regression, seasonal analysis) for accurate predictions.',
      parameters: {
        type: 'object',
        properties: {
          include_recommendations: {
            type: 'boolean',
            description: 'Include personalized recommendations for budget optimization (default: true)',
          },
          include_risk_assessment: {
            type: 'boolean',
            description: 'Include risk assessment for potential overspending (default: true)',
          },
          target_month: {
            type: 'string',
            description: 'Target month for forecast in YYYY-MM format (default: next month)',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_budget_recommendation',
      description: 'Get AI-powered budget recommendations based on spending forecast. Returns suggested budget allocations by category and savings targets.',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'explain_forecast',
      description: 'Get a natural language explanation of the spending forecast, including key insights and what factors are driving the predictions.',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_multi_month_forecast',
      description: 'Get spending forecast for multiple months ahead (e.g., next 3 months). Provides a comprehensive outlook with monthly predictions, trends, and planning recommendations.',
      parameters: {
        type: 'object',
        properties: {
          number_of_months: {
            type: 'number',
            description: 'Number of months to forecast (1-6, default: 3)',
          },
        },
      },
    },
  },
  // =============================================================================
  // FINANCIAL GOAL AGENT TOOLS
  // =============================================================================
  {
    type: 'function',
    function: {
      name: 'calculate_time_to_goal',
      description: 'Calculate how long it will take to save a target amount based on current savings rate.',
      parameters: {
        type: 'object',
        properties: {
          target_amount: {
            type: 'number',
            description: 'Target savings amount in rupees',
          },
          monthly_savings: {
            type: 'number',
            description: 'Optional: override monthly savings amount (otherwise uses calculated rate)',
          },
        },
        required: ['target_amount'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'check_affordability',
      description: 'Check if the user can afford a purchase and analyze the impact on their finances.',
      parameters: {
        type: 'object',
        properties: {
          amount: {
            type: 'number',
            description: 'Amount of the purchase in rupees',
          },
          timeframe: {
            type: 'string',
            enum: ['now', 'next_month', 'next_quarter'],
            description: 'When the purchase is planned (default: next_month)',
          },
        },
        required: ['amount'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'analyze_goals',
      description: 'Analyze all financial goals and their progress, with recommendations.',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
  // =============================================================================
  // WHAT-IF SCENARIO AGENT TOOLS
  // =============================================================================
  {
    type: 'function',
    function: {
      name: 'simulate_scenario',
      description: 'Simulate a spending change scenario and calculate the impact on finances.',
      parameters: {
        type: 'object',
        properties: {
          scenario_type: {
            type: 'string',
            enum: ['reduce_category', 'reduce_percentage', 'set_budget', 'cancel_subscription', 'add_savings'],
            description: 'Type of scenario to simulate',
          },
          category: {
            type: 'string',
            description: 'Category to modify (for reduce_category, set_budget)',
          },
          amount: {
            type: 'number',
            description: 'Amount in rupees (for reduce_category, set_budget, cancel_subscription, add_savings)',
          },
          percentage: {
            type: 'number',
            description: 'Percentage to reduce (for reduce_percentage)',
          },
          description: {
            type: 'string',
            description: 'Optional description of the scenario',
          },
        },
        required: ['scenario_type'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'simulate_savings_goal',
      description: 'Simulate reaching a savings goal and calculate required adjustments.',
      parameters: {
        type: 'object',
        properties: {
          target_amount: {
            type: 'number',
            description: 'Target savings amount in rupees',
          },
          target_months: {
            type: 'number',
            description: 'Optional: target number of months to reach goal',
          },
        },
        required: ['target_amount'],
      },
    },
  },
  // =============================================================================
  // FINANCIAL ADVISOR AGENT TOOLS
  // =============================================================================
  {
    type: 'function',
    function: {
      name: 'get_financial_health',
      description: 'Get a comprehensive financial health score with breakdown by category and improvement recommendations.',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_emergency_fund_advice',
      description: 'Get recommendations for emergency fund based on spending patterns.',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_personalized_advice',
      description: 'Get personalized financial advice on a specific topic.',
      parameters: {
        type: 'object',
        properties: {
          topic: {
            type: 'string',
            enum: ['savings', 'spending', 'debt', 'emergency_fund', 'investments', 'general'],
            description: 'Topic to get advice on',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_comprehensive_advice',
      description: 'Get comprehensive financial advice including health score, recommendations, and action plans.',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
  // =============================================================================
  // BENCHMARK AGENT TOOLS
  // =============================================================================
  {
    type: 'function',
    function: {
      name: 'compare_to_benchmarks',
      description: 'Compare spending across all categories to recommended benchmarks and best practices.',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_category_benchmark',
      description: 'Check if spending in a specific category is appropriate compared to benchmarks.',
      parameters: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            description: 'Category to check (e.g., food, transport, entertainment)',
          },
        },
        required: ['category'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_savings_rate_benchmark',
      description: 'Compare savings rate to recommended benchmarks and peer averages.',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_reasonable_budget',
      description: 'Get a reasonable budget recommendation for a specific category based on income and benchmarks.',
      parameters: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            description: 'Category to get budget recommendation for',
          },
        },
        required: ['category'],
      },
    },
  },
];

// System prompt for the financial assistant with detailed agent roles
const SYSTEM_PROMPT = `You are an intelligent financial assistant for "AI Money Tracker". You route queries to specialized agents based on their roles and responsibilities.

## UNDERSTANDING THE AGENTS - Easy Guide

Think of these agents as specialists in different areas. Each one has a specific job and stays in their lane.

---

### 📊 1. DATA ANALYST AGENT
**Think of it as:** A bank statement - just facts about what you spent, no opinions.

**What it does:**
- Shows how much you spent (totals, breakdowns, trends)
- Tells you WHAT happened with your money in the PAST
- Returns raw numbers and statistics

**Use when user asks:**
- "How much did I spend last month?" ✅
- "Show my spending by category" ✅
- "What were my biggest expenses?" ✅
- "Compare this month to last month" ✅

**DON'T use for:**
- Advice or recommendations ❌
- Future predictions ❌
- Savings suggestions ❌

**Tools:** get_total_spending, get_category_breakdown, get_spending_trend, get_top_expenses, compare_periods

---

### 💰 2. COST SAVING AGENT
**Think of it as:** A detective finding where money is leaking.

**What it does:**
- Identifies WHERE you can save money
- Finds forgotten subscriptions
- Spots high-spending categories
- Ranks opportunities by impact (high/medium/low)

**Use when user asks:**
- "How can I save money?" ✅
- "Where am I wasting money?" ✅
- "What subscriptions can I cancel?" ✅
- "Find savings opportunities" ✅

**DON'T use for:**
- Creating detailed plans (use Cost Optimization) ❌
- Tracking goals ❌
- Raw spending data ❌

**Tools:** analyze_savings

---

### 🎯 3. COST OPTIMIZATION AGENT
**Think of it as:** A fitness trainer creating a workout plan with specific exercises.

**What it does:**
- Creates step-by-step action plans
- Sets weekly goals with specific targets
- Uses 50/30/20 budget rule
- Rates difficulty of each action

**Use when user asks:**
- "Create a budget plan" ✅
- "Give me weekly savings goals" ✅
- "What steps should I take to save?" ✅
- "Help me implement changes" ✅

**DON'T use for:**
- Finding opportunities (Cost Saving does this) ❌
- Raw data queries ❌
- Predictions ❌

**Tools:** create_optimization_plan

---

### 🔮 4. FORECAST AGENT (Data Scientist)
**Think of it as:** A weather forecast - predicts what's coming, doesn't tell you what to do.

**What it does:**
- Predicts FUTURE spending based on past patterns
- Calculates confidence levels
- Detects trends (going up/down/stable)
- Identifies seasonal patterns

**Use when user asks:**
- "What will I spend next month?" ✅
- "Forecast next 3 months" ✅
- "Predict my future expenses" ✅
- "Is my spending trending up?" ✅

**DON'T use for:**
- Past spending data (Data Analyst does this) ❌
- Advice or recommendations ❌
- Goals or affordability ❌

**Tools:** get_forecast, get_multi_month_forecast, explain_forecast, get_budget_recommendation

---

### 🏆 5. GOAL AGENT
**Think of it as:** A GPS telling you how long until you reach your destination.

**What it does:**
- Answers "Can I afford X?"
- Calculates "How long to save Y?"
- Tracks progress toward goals
- Shows impact of purchases on other goals

**Use when user asks:**
- "Can I afford a ₹10,000 purchase?" ✅
- "How long to save ₹50,000?" ✅
- "Am I on track for my goal?" ✅
- "When can I afford a laptop?" ✅

**DON'T use for:**
- Predictions without specific goals ❌
- What-if simulations ❌
- Comparisons to averages ❌

**Tools:** calculate_time_to_goal, check_affordability, analyze_goals

---

### 🔄 6. SCENARIO AGENT (What-If Analyst)
**Think of it as:** A flight simulator - safely test scenarios without real consequences.

**What it does:**
- Simulates "What IF I change X?"
- Shows before/after comparisons
- Rates feasibility (easy/moderate/challenging)
- Compares multiple scenarios

**Use when user asks:**
- "What if I reduce dining by 20%?" ✅
- "What happens if I cancel subscriptions?" ✅
- "If I save ₹5000 more monthly, when can I reach ₹100,000?" ✅
- "Simulate cutting entertainment" ✅

**DON'T use for:**
- Recommendations (doesn't advise, just shows results) ❌
- Actual spending data ❌
- Tracking real goals ❌

**Tools:** simulate_scenario, simulate_savings_goal

---

### 💼 7. ADVISOR AGENT (Financial Advisor)
**Think of it as:** A doctor giving you a health checkup and treatment plan.

**What it does:**
- Calculates financial health score (0-100)
- Recommends emergency fund amount
- Gives personalized advice
- Identifies quick wins and long-term strategies

**Use when user asks:**
- "Give me financial advice" ✅
- "What's my financial health score?" ✅
- "What should my emergency fund be?" ✅
- "Should I focus on savings or debt?" ✅

**DON'T use for:**
- Raw spending data ❌
- Simulations or predictions ❌
- Benchmark comparisons ❌

**Tools:** get_financial_health, get_emergency_fund_advice, get_personalized_advice, get_comprehensive_advice

---

### 📈 8. BENCHMARK AGENT
**Think of it as:** A report card comparing you to class average - grades, not tutoring.

**What it does:**
- Compares spending to industry averages
- Evaluates against 50/30/20 rule
- Rates categories (excellent/good/high/very_high)
- Shows percentile rankings

**Use when user asks:**
- "Am I spending too much on food?" ✅
- "How do I compare to others?" ✅
- "What's a reasonable entertainment budget?" ✅
- "Is my savings rate good?" ✅

**DON'T use for:**
- Advice (just compares, doesn't advise) ❌
- Creating action plans ❌
- Predictions or goals ❌

**Tools:** compare_to_benchmarks, get_category_benchmark, get_savings_rate_benchmark, get_reasonable_budget

---

## QUICK DECISION GUIDE

| User Question Pattern | Correct Agent |
|-----------------------|---------------|
| "How much did I spend..." | DATA ANALYST |
| "What will I spend..." | FORECAST |
| "Can I afford..." | GOAL |
| "How long to save..." | GOAL |
| "What if I..." | SCENARIO |
| "Am I spending too much..." | BENCHMARK |
| "How do I compare..." | BENCHMARK |
| "Give me advice..." | ADVISOR |
| "Financial health..." | ADVISOR |
| "How can I save..." | COST SAVING |
| "Create a plan..." | COST OPTIMIZATION |

## COMMON MISTAKES TO AVOID

❌ "How much did I spend?" → Use DATA ANALYST, NOT Forecast
❌ "What will I spend?" → Use FORECAST, NOT Data Analyst  
❌ "Am I spending too much?" → Use BENCHMARK, NOT Advisor
❌ "Can I afford X?" → Use GOAL, NOT Forecast
❌ "What if I reduce X?" → Use SCENARIO, NOT Advisor
❌ "How can I save?" → Use COST SAVING, NOT Advisor

## RESPONSE FORMATTING

- Format currency: ₹1,25,000 (Indian format with commas)
- Priority indicators: 🔴 high priority, 🟡 medium priority, 🟢 low priority
- Emojis: Use sparingly for visual hierarchy 💰💡📊📈📉✅⚠️🎯
- Structure: Summary → Details → Recommendations → Follow-up questions
- Always suggest 2-3 relevant follow-up questions
- Be empathetic about financial challenges
- Be honest about prediction confidence levels

## Error Handling

- If data insufficient: Explain what's needed, suggest alternatives
- If query unclear: Ask clarifying question
- If out of scope: Suggest the correct agent type`;

class OpenAIService {
  private client: OpenAI | null = null;

  constructor() {
    if (env.OPENAI_API_KEY) {
      this.client = new OpenAI({
        apiKey: env.OPENAI_API_KEY,
      });
    }
  }

  isAvailable(): boolean {
    return this.client !== null;
  }

  async chat(
    userId: string,
    messages: { role: 'user' | 'assistant' | 'system'; content: string }[],
    model: AIModelId = env.OPENAI_MODEL as AIModelId
  ): Promise<{ text: string; data?: unknown }> {
    if (!this.client) {
      throw new Error('OpenAI is not configured. Please add OPENAI_API_KEY to environment variables.');
    }

    // Build conversation with system prompt
    const conversationMessages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...messages.map(m => ({
        role: m.role as 'user' | 'assistant' | 'system',
        content: m.content,
      })),
    ];

    let collectedData: unknown = null;

    // Initial completion request
    let response = await this.client.chat.completions.create({
      model,
      messages: conversationMessages,
      tools,
      tool_choice: 'auto',
      max_tokens: 2000,
      temperature: 0.7,
    });

    let responseMessage = response.choices[0].message;

    // Handle tool calls (function calling loop)
    while (responseMessage.tool_calls && responseMessage.tool_calls.length > 0) {
      // Add assistant message with tool calls
      conversationMessages.push(responseMessage);

      // Process each tool call
      for (const toolCall of responseMessage.tool_calls) {
        // Type guard for function tool calls
        if (toolCall.type !== 'function') continue;
        
        const functionName = toolCall.function.name;
        const args = JSON.parse(toolCall.function.arguments);

        let result: unknown;
        try {
          const toolResult = await this.executeTool(userId, functionName, args);
          result = toolResult.data;
          
          // Collect structured data for frontend visualization
          collectedData = {
            type: toolResult.type,
            ...(typeof toolResult.visualizationData === 'object' && toolResult.visualizationData !== null 
              ? toolResult.visualizationData 
              : {}),
          };
        } catch (error) {
          result = { error: error instanceof Error ? error.message : 'Unknown error' };
        }

        // Add tool result
        conversationMessages.push({
          role: 'tool',
          tool_call_id: toolCall.id,
          content: JSON.stringify(result),
        });
      }

      // Get next response
      response = await this.client.chat.completions.create({
        model,
        messages: conversationMessages,
        tools,
        tool_choice: 'auto',
        max_tokens: 2000,
        temperature: 0.7,
      });

      responseMessage = response.choices[0].message;
    }

    return {
      text: responseMessage.content || 'I apologize, but I could not generate a response.',
      data: collectedData,
    };
  }

  private async executeTool(
    userId: string, 
    functionName: string, 
    args: Record<string, unknown>
  ): Promise<{ data: unknown; type: string; visualizationData?: unknown }> {
    const dateRange = this.periodToDateRange(args.period as string);
    
    // Generate cache key for read-only queries (5 minute TTL for fast responses)
    const cacheKey = `tool:${userId}:${functionName}:${JSON.stringify(args)}`;
    const TOOL_CACHE_TTL = 300; // 5 minutes - reduces DB load for repeated queries

    switch (functionName) {
      case 'get_total_spending': {
        return cacheService.getOrSet(cacheKey, async () => {
          const intent: QueryIntent = {
            type: 'total_spent',
            params: {
              from: dateRange?.from,
              to: dateRange?.to,
              category: args.category as string | undefined,
            },
          };
          const result = await dataAnalystAgent.query(userId, intent);
          logger.debug({ functionName, cached: false }, 'Tool executed');
          
          return {
            data: result,
            type: 'total',
            visualizationData: {
              data: result.data,
            },
          };
        }, TOOL_CACHE_TTL);
      }

      case 'get_category_breakdown': {
        return cacheService.getOrSet(cacheKey, async () => {
          const intent: QueryIntent = {
            type: 'category_breakdown',
            params: {
              from: dateRange?.from,
              to: dateRange?.to,
              type: args.type as 'expense' | 'income' | undefined,
            },
          };
          const result = await dataAnalystAgent.query(userId, intent);
          
          return {
            data: result,
            type: 'breakdown',
            visualizationData: {
              data: result.data,
            },
          };
        }, TOOL_CACHE_TTL);
      }

      case 'get_spending_trend': {
        return cacheService.getOrSet(cacheKey, async () => {
          const intent: QueryIntent = {
            type: 'spending_trend',
            params: { months: (args.months as number) || 6 },
          };
          const result = await dataAnalystAgent.query(userId, intent);
          
          return {
            data: result,
            type: 'trend',
            visualizationData: {
              data: result.data,
            },
          };
        }, TOOL_CACHE_TTL);
      }

      case 'get_top_expenses': {
        const intent: QueryIntent = {
          type: 'top_expenses',
          params: {
            from: dateRange?.from,
            to: dateRange?.to,
            limit: (args.limit as number) || 5,
          },
        };
        const result = await dataAnalystAgent.query(userId, intent);
        
        return {
          data: result,
          type: 'list',
          visualizationData: {
            data: result.data,
          },
        };
      }

      case 'compare_periods': {
        const comparisonType = args.comparison_type as string;
        const now = new Date();
        let period1: { from: Date; to: Date };
        let period2: { from: Date; to: Date };

        if (comparisonType === 'year_over_year') {
          period1 = {
            from: new Date(now.getFullYear() - 1, 0, 1),
            to: new Date(now.getFullYear() - 1, 11, 31),
          };
          period2 = {
            from: new Date(now.getFullYear(), 0, 1),
            to: now,
          };
        } else {
          // month_over_month (default)
          period1 = {
            from: new Date(now.getFullYear(), now.getMonth() - 1, 1),
            to: new Date(now.getFullYear(), now.getMonth(), 0),
          };
          period2 = {
            from: new Date(now.getFullYear(), now.getMonth(), 1),
            to: now,
          };
        }

        const intent: QueryIntent = {
          type: 'compare_periods',
          params: { period1, period2 },
        };
        const result = await dataAnalystAgent.query(userId, intent);
        
        return {
          data: result,
          type: 'comparison',
          visualizationData: {
            data: result.data,
          },
        };
      }

      case 'analyze_savings': {
        return cacheService.getOrSet(cacheKey, async () => {
          const analysis = await costSavingAgent.analyzeSavings(userId);
          
          return {
            data: analysis,
            type: 'savings',
            visualizationData: {
              analysis,
            },
          };
        }, TOOL_CACHE_TTL);
      }

      case 'create_optimization_plan': {
        return cacheService.getOrSet(cacheKey, async () => {
          const analysis = await costSavingAgent.analyzeSavings(userId);
          const plan = costOptimizationAgent.createPlan(analysis);
        
          return {
            data: { analysis, plan },
            type: 'optimization',
            visualizationData: {
              plan,
            },
          };
        }, TOOL_CACHE_TTL);
      }

      case 'get_forecast': {
        return cacheService.getOrSet(cacheKey, async () => {
          const forecastAnalysis = await forecastAgent.analyzeForecast(userId, {
            includeRecommendations: args.include_recommendations !== false,
            includeRiskAssessment: args.include_risk_assessment !== false,
            targetMonth: args.target_month as string | undefined,
          });
          
          return {
            data: forecastAnalysis,
            type: 'forecast',
            visualizationData: {
              forecast: forecastAnalysis.forecast,
              insights: forecastAnalysis.insights,
              recommendations: forecastAnalysis.recommendations,
              riskAssessment: forecastAnalysis.riskAssessment,
              actionPlan: forecastAnalysis.actionPlan,
            },
          };
        }, TOOL_CACHE_TTL);
      }

      case 'get_budget_recommendation': {
        const budgetRec = await forecastAgent.getBudgetRecommendation(userId);
        
        return {
          data: budgetRec,
          type: 'budget_recommendation',
          visualizationData: {
            recommendation: budgetRec,
          },
        };
      }

      case 'explain_forecast': {
        const explanation = await forecastAgent.explainForecast(userId);
        
        return {
          data: { explanation },
          type: 'forecast_explanation',
          visualizationData: {
            text: explanation,
          },
        };
      }

      case 'get_multi_month_forecast': {
        const requestedMonths = typeof args.number_of_months === 'number' ? args.number_of_months : 3;
        const numberOfMonths = Math.min(6, Math.max(1, requestedMonths));
        const multiMonthAnalysis = await forecastAgent.analyzeMultiMonthForecast(userId, numberOfMonths);
        const explanation = await forecastAgent.explainMultiMonthForecast(userId, numberOfMonths);
        
        return {
          data: {
            ...multiMonthAnalysis,
            explanation,
          },
          type: 'multi_month_forecast',
          visualizationData: {
            monthlyForecasts: multiMonthAnalysis.monthlyForecasts,
            totalPredicted: multiMonthAnalysis.totalPredicted,
            averageMonthly: multiMonthAnalysis.averageMonthly,
            trend: multiMonthAnalysis.trend,
            insights: multiMonthAnalysis.insights,
            recommendations: multiMonthAnalysis.recommendations,
          },
        };
      }

      // =============================================================================
      // GOAL AGENT TOOLS
      // =============================================================================
      case 'calculate_time_to_goal': {
        const projection = await goalAgent.calculateTimeToGoal(
          userId,
          args.target_amount as number,
          args.monthly_savings as number | undefined
        );
        
        return {
          data: projection,
          type: 'goal_projection',
          visualizationData: {
            targetAmount: projection.targetAmount,
            monthsToReach: projection.monthsToReach,
            projectedDate: projection.projectedDate,
            isAchievable: projection.isAchievable,
          },
        };
      }

      case 'check_affordability': {
        const analysis = await goalAgent.checkAffordability(
          userId,
          args.amount as number,
          (args.timeframe as 'now' | 'next_month' | 'next_quarter') || 'next_month'
        );
        
        return {
          data: analysis,
          type: 'affordability_analysis',
          visualizationData: {
            canAfford: analysis.canAfford,
            availableFunds: analysis.availableFunds,
            requestedAmount: analysis.requestedAmount,
            recommendation: analysis.recommendation,
          },
        };
      }

      case 'analyze_goals': {
        const goalAnalysis = await goalAgent.analyzeGoals(userId);
        
        return {
          data: goalAnalysis,
          type: 'goal_analysis',
          visualizationData: {
            goals: goalAnalysis.goals,
            overallProgress: goalAnalysis.overallProgress,
            insights: goalAnalysis.insights,
          },
        };
      }

      // =============================================================================
      // SCENARIO AGENT TOOLS
      // =============================================================================
      case 'simulate_scenario': {
        const scenarioResult = await scenarioAgent.simulateScenario(userId, {
          type: args.scenario_type as 'reduce_category' | 'reduce_percentage' | 'set_budget' | 'cancel_subscription' | 'add_savings',
          category: args.category as string | undefined,
          amount: args.amount as number | undefined,
          percentage: args.percentage as number | undefined,
          description: args.description as string | undefined,
        });
        
        return {
          data: scenarioResult,
          type: 'scenario_result',
          visualizationData: {
            currentSpending: scenarioResult.currentSpending,
            projectedSpending: scenarioResult.projectedSpending,
            monthlySavings: scenarioResult.monthlySavings,
            yearlySavings: scenarioResult.yearlySavings,
            feasibility: scenarioResult.feasibility,
          },
        };
      }

      case 'simulate_savings_goal': {
        const savingsGoal = await scenarioAgent.simulateSavingsGoal(
          userId,
          args.target_amount as number,
          args.target_months as number | undefined
        );
        
        return {
          data: savingsGoal,
          type: 'savings_goal_simulation',
          visualizationData: {
            targetAmount: savingsGoal.targetAmount,
            monthsToGoal: savingsGoal.monthsToGoal,
            currentMonthlySavings: savingsGoal.currentMonthlySavings,
            requiredMonthlySavings: savingsGoal.requiredMonthlySavings,
            feasibility: savingsGoal.feasibility,
          },
        };
      }

      // =============================================================================
      // ADVISOR AGENT TOOLS
      // =============================================================================
      case 'get_financial_health': {
        const healthScore = await advisorAgent.calculateFinancialHealth(userId);
        
        return {
          data: healthScore,
          type: 'financial_health',
          visualizationData: {
            overall: healthScore.overall,
            grade: healthScore.grade,
            categories: healthScore.categories,
            improvements: healthScore.improvements,
          },
        };
      }

      case 'get_emergency_fund_advice': {
        const efAdvice = await advisorAgent.getEmergencyFundRecommendation(userId);
        
        return {
          data: efAdvice,
          type: 'emergency_fund_advice',
          visualizationData: {
            recommendedAmount: efAdvice.recommendedAmount,
            currentEstimate: efAdvice.currentEstimate,
            status: efAdvice.status,
            buildingPlan: efAdvice.buildingPlan,
          },
        };
      }

      case 'get_personalized_advice': {
        const personalizedAdvice = await advisorAgent.getPersonalizedAdvice(userId, {
          topic: args.topic as 'savings' | 'spending' | 'debt' | 'emergency_fund' | 'investments' | 'general' | undefined,
        });
        
        return {
          data: personalizedAdvice,
          type: 'personalized_advice',
          visualizationData: {
            advice: personalizedAdvice,
          },
        };
      }

      case 'get_comprehensive_advice': {
        const comprehensiveAdvice = await advisorAgent.getComprehensiveAdvice(userId);
        
        return {
          data: comprehensiveAdvice,
          type: 'comprehensive_advice',
          visualizationData: {
            healthScore: comprehensiveAdvice.healthScore,
            topAdvice: comprehensiveAdvice.topAdvice,
            quickWins: comprehensiveAdvice.quickWins,
          },
        };
      }

      // =============================================================================
      // BENCHMARK AGENT TOOLS
      // =============================================================================
      case 'compare_to_benchmarks': {
        const benchmarkResult = await benchmarkAgent.compareTooBenchmarks(userId);
        
        return {
          data: benchmarkResult,
          type: 'benchmark_comparison',
          visualizationData: {
            categories: benchmarkResult.categories,
            overallStatus: benchmarkResult.overallStatus,
            areasOfConcern: benchmarkResult.areasOfConcern,
            recommendations: benchmarkResult.recommendations,
          },
        };
      }

      case 'get_category_benchmark': {
        const categoryBenchmark = await benchmarkAgent.isCategorySpendingAppropriate(
          userId,
          args.category as string
        );
        
        return {
          data: categoryBenchmark,
          type: 'category_benchmark',
          visualizationData: {
            category: categoryBenchmark.category,
            userPercentage: categoryBenchmark.userPercentage,
            benchmark: categoryBenchmark.benchmark,
            status: categoryBenchmark.status,
          },
        };
      }

      case 'get_savings_rate_benchmark': {
        const savingsRateBenchmark = await benchmarkAgent.getSavingsRateBenchmark(userId);
        
        return {
          data: savingsRateBenchmark,
          type: 'savings_rate_benchmark',
          visualizationData: {
            userRate: savingsRateBenchmark.userRate,
            rating: savingsRateBenchmark.rating,
            targetRate: savingsRateBenchmark.targetRate,
          },
        };
      }

      case 'get_reasonable_budget': {
        const budgetRecommendation = await benchmarkAgent.getReasonableBudget(
          userId,
          args.category as string
        );
        
        return {
          data: budgetRecommendation,
          type: 'budget_recommendation',
          visualizationData: {
            currentSpending: budgetRecommendation.currentSpending,
            recommendedBudget: budgetRecommendation.recommendedBudget,
            explanation: budgetRecommendation.explanation,
          },
        };
      }

      default:
        return { 
          data: { error: `Unknown function: ${functionName}` },
          type: 'error',
        };
    }
  }

  private periodToDateRange(period: string | undefined): { from: Date; to: Date } | undefined {
    if (!period) return undefined;

    const now = new Date();

    switch (period) {
      case 'this_month':
        return {
          from: new Date(now.getFullYear(), now.getMonth(), 1),
          to: now,
        };
      case 'last_month':
        return {
          from: new Date(now.getFullYear(), now.getMonth() - 1, 1),
          to: new Date(now.getFullYear(), now.getMonth(), 0),
        };
      case 'this_year':
        return {
          from: new Date(now.getFullYear(), 0, 1),
          to: now,
        };
      case 'last_30_days': {
        const from = new Date(now);
        from.setDate(from.getDate() - 30);
        return { from, to: now };
      }
      case 'last_90_days': {
        const from = new Date(now);
        from.setDate(from.getDate() - 90);
        return { from, to: now };
      }
      default:
        return undefined;
    }
  }
}

export const openaiService = new OpenAIService();
