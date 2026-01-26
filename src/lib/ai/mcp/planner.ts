/**
 * MCP Planner Service
 * 
 * Analyzes user queries and generates tool execution plans.
 * Uses LLM to understand intent and select appropriate tools.
 */

import OpenAI from "openai";
import { randomUUID } from "crypto";
import { 
  ExecutionPlan, 
  PlanStep, 
  MCPContext, 
  MCPPlanningError 
} from "./types";
import { TOOL_REGISTRY, getOpenAIToolDefinitions } from "./registry";

// Simple UUID generator
const generateId = () => randomUUID();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Planning system prompt
const PLANNING_SYSTEM_PROMPT = `You are an AI planning agent for an Indian expense tracker app. Your job is to analyze user queries about their finances and determine which tools to call.

IMPORTANT RULES:
1. Tools are the source of truth - all numeric claims must come from tool results
2. Never hallucinate numbers or make up financial data
3. Always scope queries to the user's data (tools automatically filter by userId)
4. For Indian users, respect fiscal year (Apr-Mar) when they mention "this year" or "FY"
5. Refunds should be handled separately from regular expenses
6. When comparing periods, use the compareSpending tool
7. For budget-related questions, prefer budget tools over general summaries

AVAILABLE TOOL CATEGORIES:
- Summary: General spending summaries and category breakdowns
- Budget: Budget tracking, alerts, and recommendations  
- Analysis: Trends, anomalies, predictions, and patterns
- Search: Finding specific expenses or transactions
- India: Fiscal year analysis, EMI, SIP, and investment tracking
- Action: Creating drafts for expenses or budgets

When planning, consider:
1. What data is needed to answer the question?
2. Which tools provide that data?
3. What order should tools be called (dependencies)?
4. Should results be validated for accuracy?

Respond with a JSON execution plan.`;

/**
 * Generate an execution plan for a user query
 */
export async function generatePlan(
  userQuery: string,
  context: MCPContext,
  conversationHistory?: Array<{ role: "user" | "assistant"; content: string }>
): Promise<ExecutionPlan> {
  try {
    // Build messages
    const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      { role: "system", content: PLANNING_SYSTEM_PROMPT },
    ];

    // Add conversation history for context
    if (conversationHistory && conversationHistory.length > 0) {
      const recentHistory = conversationHistory.slice(-6); // Last 6 messages
      messages.push({
        role: "user",
        content: `Previous conversation context:\n${recentHistory.map(m => `${m.role}: ${m.content}`).join("\n")}`,
      });
    }

    // Add context info
    messages.push({
      role: "user",
      content: `User context:
- Currency: ${context.currency}
- Uses Indian Fiscal Year (Apr-Mar): ${context.useFiscalYear}
- Locale: ${context.locale}

User query: "${userQuery}"

Analyze this query and create an execution plan. Return a JSON object with:
{
  "intent": "Brief description of what user wants",
  "steps": [
    {
      "toolName": "name of tool to call",
      "arguments": { tool arguments },
      "purpose": "why this tool is needed"
    }
  ],
  "expectedOutputType": "summary" | "list" | "comparison" | "prediction" | "action",
  "validationRequired": true/false (true if numeric calculations involved)
}

Available tools: ${Object.keys(TOOL_REGISTRY).join(", ")}`,
    });

    // Call LLM to generate plan
    const response = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4-turbo-preview",
      messages,
      response_format: { type: "json_object" },
      temperature: 0.3, // Lower temperature for more deterministic planning
    });

    const planData = JSON.parse(response.choices[0].message.content || "{}");

    // Validate plan structure
    if (!planData.intent || !planData.steps || !Array.isArray(planData.steps)) {
      throw new MCPPlanningError("Invalid plan structure from LLM", userQuery);
    }

    // Build execution plan
    const plan: ExecutionPlan = {
      planId: generateId(),
      userQuery,
      intent: planData.intent,
      steps: planData.steps.map((step: { toolName: string; arguments: Record<string, unknown>; purpose: string; dependsOn?: string[] }, index: number) => ({
        stepId: `step_${index + 1}`,
        toolName: step.toolName,
        arguments: step.arguments || {},
        purpose: step.purpose,
        dependsOn: step.dependsOn,
      })),
      expectedOutputType: planData.expectedOutputType || "summary",
      validationRequired: planData.validationRequired ?? hasNumericTools(planData.steps),
    };

    // Validate tool names
    for (const step of plan.steps) {
      if (!TOOL_REGISTRY[step.toolName]) {
        // Unknown tool referenced - don't log tool name
        console.warn("MCP plan contains unknown tool reference");
        // Try to find a similar tool
        const suggestion = findSimilarTool(step.toolName);
        if (suggestion) {
          step.toolName = suggestion;
        } else {
          throw new MCPPlanningError(`Unknown tool: ${step.toolName}`, userQuery);
        }
      }
    }

    return plan;
  } catch (error) {
    if (error instanceof MCPPlanningError) {
      throw error;
    }
    // SECURITY: Only log error type, not query details
    const errorType = error instanceof Error ? error.name : "Unknown";
    console.error(`MCP planning error: ${errorType}`);
    throw new MCPPlanningError(
      `Failed to generate execution plan: ${error instanceof Error ? error.message : "Unknown error"}`,
      userQuery
    );
  }
}

/**
 * Check if any tools in the plan return numeric data
 */
function hasNumericTools(steps: Array<{ toolName: string }>): boolean {
  return steps.some(
    (step) => TOOL_REGISTRY[step.toolName]?.returnsNumericData ?? false
  );
}

/**
 * Find a similar tool name (fuzzy match)
 */
function findSimilarTool(toolName: string): string | null {
  const lowercaseName = toolName.toLowerCase();
  const toolNames = Object.keys(TOOL_REGISTRY);

  // Exact match (case-insensitive)
  const exactMatch = toolNames.find(
    (name) => name.toLowerCase() === lowercaseName
  );
  if (exactMatch) return exactMatch;

  // Partial match
  const partialMatch = toolNames.find(
    (name) =>
      name.toLowerCase().includes(lowercaseName) ||
      lowercaseName.includes(name.toLowerCase())
  );
  if (partialMatch) return partialMatch;

  // Common aliases
  const aliases: Record<string, string> = {
    summary: "getSpendSummary",
    spending: "getSpendSummary",
    categories: "getTopCategories",
    budget: "getBudgetVsActual",
    upcoming: "getRecurringUpcoming",
    trends: "getSpendingTrends",
    search: "searchExpenses",
    fy: "getFiscalYearAnalysis",
    fiscal: "getFiscalYearAnalysis",
    emi: "getEMISummary",
    sip: "getInvestmentSummary",
    investment: "getInvestmentSummary",
    anomaly: "detectAnomalies",
    predict: "predictNextMonth",
    compare: "compareSpending",
    refund: "getRefundSummary",
    duplicate: "findDuplicates",
    pattern: "detectRecurringPatterns",
  };

  for (const [alias, tool] of Object.entries(aliases)) {
    if (lowercaseName.includes(alias)) {
      return tool;
    }
  }

  return null;
}

/**
 * Optimize plan by removing redundant steps
 */
export function optimizePlan(plan: ExecutionPlan): ExecutionPlan {
  const optimizedSteps: PlanStep[] = [];
  const seenTools = new Set<string>();

  for (const step of plan.steps) {
    // Generate a unique key for this tool call
    const toolKey = `${step.toolName}_${JSON.stringify(step.arguments)}`;

    if (!seenTools.has(toolKey)) {
      seenTools.add(toolKey);
      optimizedSteps.push(step);
    }
  }

  return {
    ...plan,
    steps: optimizedSteps,
  };
}

/**
 * Validate that a plan makes sense
 */
export function validatePlan(plan: ExecutionPlan): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // Check for empty plan
  if (plan.steps.length === 0) {
    errors.push("Plan has no steps");
  }

  // Check for unknown tools
  for (const step of plan.steps) {
    if (!TOOL_REGISTRY[step.toolName]) {
      errors.push(`Unknown tool: ${step.toolName}`);
    }
  }

  // Check for circular dependencies
  const stepIds = new Set(plan.steps.map((s) => s.stepId));
  for (const step of plan.steps) {
    if (step.dependsOn) {
      for (const depId of step.dependsOn) {
        if (!stepIds.has(depId)) {
          errors.push(`Step ${step.stepId} depends on non-existent step ${depId}`);
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
