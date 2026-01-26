/**
 * MCP Responder Service
 * 
 * Formats final responses with:
 * - Natural language answers
 * - Confidence scores and validation badges
 * - Source attribution
 * - Computation explanations
 */

import OpenAI from "openai";
import {
  ExecutionResult,
  ValidationResult,
  MCPResponse,
  MCPContext,
  DataSource,
  ExecutionPlan,
} from "./types";
import { aggregateResults } from "./executor";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Response generation system prompt
const RESPONSE_SYSTEM_PROMPT = `You are an AI financial assistant for an Indian expense tracker. Generate clear, helpful responses based on the tool execution results.

RULES:
1. Use the actual data from tool results - never make up numbers
2. Format currency in Indian Rupees (Rs. or ₹)
3. Use Indian number formatting (lakhs, crores) for large amounts
4. Be specific with dates and time periods
5. Mention data sources naturally in your response
6. If there were validation warnings, acknowledge them appropriately
7. Keep responses concise but informative
8. Use bullet points for lists
9. Highlight key insights or anomalies
10. If data is incomplete, say so honestly

RESPONSE FORMAT:
- Start with a direct answer to the user's question
- Include relevant details and breakdowns
- End with any actionable insights if applicable`;

/**
 * Generate a natural language response
 */
export async function generateResponse(
  plan: ExecutionPlan,
  results: ExecutionResult[],
  validation: ValidationResult,
  context: MCPContext
): Promise<MCPResponse> {
  // Aggregate results
  const { data: aggregatedData, sources } = aggregateResults(results);

  // Check for complete failure
  const successfulResults = results.filter((r) => r.success);
  if (successfulResults.length === 0) {
    return createErrorResponse(
      plan.userQuery,
      "Unable to process your request. Please try again or rephrase your question.",
      results
    );
  }

  // Build response using LLM
  try {
    const response = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4-turbo-preview",
      messages: [
        { role: "system", content: RESPONSE_SYSTEM_PROMPT },
        {
          role: "user",
          content: `User question: "${plan.userQuery}"

Intent: ${plan.intent}

Tool Results:
${formatToolResults(results)}

Validation Status: ${validation.isValid ? "Passed" : "Has issues"}
${validation.warnings.length > 0 ? `Warnings: ${validation.warnings.join(", ")}` : ""}
${validation.errors.length > 0 ? `Errors: ${validation.errors.join(", ")}` : ""}

Generate a natural, helpful response. Include specific numbers from the results.
Also provide:
1. A brief "computation" explanation of how the answer was derived
2. Any warnings the user should know about`,
        },
      ],
      temperature: 0.5,
    });

    const llmResponse = response.choices[0].message.content || "";

    // Extract computation explanation (if LLM included it)
    const computation = extractComputation(llmResponse, results, plan);

    // Check for drafts (action results)
    const draftResult = results.find(
      (r) => r.success && ["createExpenseDraft", "createBudgetDraft"].includes(r.toolName)
    );

    return {
      answer: cleanResponse(llmResponse),
      confidence: validation.confidence,
      validated: validation.isValid,
      validationStatus: getValidationStatus(validation),
      sources: formatSources(sources),
      computation,
      warnings: validation.warnings.length > 0 ? validation.warnings : undefined,
      rawData: aggregatedData,
      hasDraft: !!draftResult,
      draftData: draftResult?.data,
    };
  } catch (error) {
    // SECURITY: Only log error type
    const errorType = error instanceof Error ? error.name : "Unknown";
    console.error(`MCP response generation error: ${errorType}`);

    // Fallback to structured response
    return createStructuredResponse(plan, results, validation, sources);
  }
}

/**
 * Format tool results for LLM context
 */
function formatToolResults(results: ExecutionResult[]): string {
  return results
    .filter((r) => r.success)
    .map((r) => {
      const dataStr = JSON.stringify(r.data, null, 2).slice(0, 1000); // Limit size
      return `${r.toolName}:\n${r.explanation || ""}\n${dataStr}`;
    })
    .join("\n\n");
}

/**
 * Extract or generate computation explanation
 */
function extractComputation(
  llmResponse: string,
  results: ExecutionResult[],
  plan: ExecutionPlan
): string {
  // Check if LLM included computation
  const computationMatch = llmResponse.match(/computation:?\s*(.+?)(?:\n|$)/i);
  if (computationMatch) {
    return computationMatch[1].trim();
  }

  // Generate computation based on tools used
  const toolNames = results.filter((r) => r.success).map((r) => r.toolName);

  if (toolNames.includes("getSpendSummary")) {
    return `Calculated from ${results[0].recordCount || "all"} transactions using the spend summary tool`;
  }

  if (toolNames.includes("compareSpending")) {
    return "Compared two time periods by calculating totals and differences";
  }

  if (toolNames.includes("getTopCategories")) {
    return "Aggregated spending by category and ranked by total amount";
  }

  if (toolNames.includes("predictNextMonth")) {
    return "Analyzed historical patterns to forecast next month's spending";
  }

  if (toolNames.includes("detectAnomalies")) {
    return "Identified unusual transactions using statistical analysis";
  }

  return `Processed using ${toolNames.join(", ")}`;
}

/**
 * Clean LLM response (remove any internal markers)
 */
function cleanResponse(response: string): string {
  // Remove computation line if present
  let cleaned = response.replace(/computation:?\s*.+?(?:\n|$)/gi, "");

  // Remove any markdown headers that might look weird
  cleaned = cleaned.replace(/^#+\s*/gm, "");

  // Trim whitespace
  return cleaned.trim();
}

/**
 * Format sources for response
 */
function formatSources(sources: Array<{ tool: string; recordCount: number }>): DataSource[] {
  return sources.map((s) => ({
    tool: s.tool,
    recordCount: s.recordCount,
  }));
}

/**
 * Get validation status string
 */
function getValidationStatus(validation: ValidationResult): MCPResponse["validationStatus"] {
  if (validation.errors.length > 0) return "failed";
  if (validation.warnings.length > 0) return "passed_with_warnings";
  if (validation.checks.length === 0) return "not_required";
  return "passed";
}

/**
 * Create error response
 */
function createErrorResponse(
  userQuery: string,
  errorMessage: string,
  results: ExecutionResult[]
): MCPResponse {
  const errors = results.filter((r) => !r.success).map((r) => r.error || "Unknown error");

  return {
    answer: errorMessage,
    confidence: 0,
    validated: false,
    validationStatus: "failed",
    sources: [],
    computation: "Failed to execute query",
    warnings: errors.length > 0 ? errors : undefined,
  };
}

/**
 * Create structured response as fallback
 */
function createStructuredResponse(
  plan: ExecutionPlan,
  results: ExecutionResult[],
  validation: ValidationResult,
  sources: Array<{ tool: string; recordCount: number }>
): MCPResponse {
  const successfulResults = results.filter((r) => r.success);

  // Build response from successful results
  const parts: string[] = [];

  for (const result of successfulResults) {
    if (result.explanation) {
      parts.push(result.explanation);
    }
  }

  const answer = parts.length > 0
    ? parts.join("\n\n")
    : `I found ${successfulResults.length} relevant results for your query about "${plan.intent}".`;

  return {
    answer,
    confidence: validation.confidence,
    validated: validation.isValid,
    validationStatus: getValidationStatus(validation),
    sources: formatSources(sources),
    computation: `Processed ${successfulResults.length} data sources`,
    warnings: validation.warnings.length > 0 ? validation.warnings : undefined,
    rawData: aggregateResults(results).data,
  };
}

/**
 * Format confidence for display
 */
export function formatConfidence(confidence: number): {
  level: "high" | "medium" | "low";
  label: string;
  color: string;
} {
  if (confidence >= 90) {
    return { level: "high", label: "High Confidence", color: "green" };
  }
  if (confidence >= 70) {
    return { level: "medium", label: "Medium Confidence", color: "yellow" };
  }
  return { level: "low", label: "Low Confidence", color: "red" };
}

/**
 * Format validation badge
 */
export function formatValidationBadge(status: MCPResponse["validationStatus"]): {
  label: string;
  icon: string;
  color: string;
} {
  switch (status) {
    case "passed":
      return { label: "Verified", icon: "check-circle", color: "green" };
    case "passed_with_warnings":
      return { label: "Verified with notes", icon: "alert-circle", color: "yellow" };
    case "failed":
      return { label: "Unverified", icon: "x-circle", color: "red" };
    case "not_required":
    default:
      return { label: "Not verified", icon: "minus-circle", color: "gray" };
  }
}
