/**
 * MCP Agent Module
 * 
 * Complete MCP (Model Context Protocol) implementation for AI-powered
 * expense tracking with validation and confidence scoring.
 */

// Types
export type {
  ToolResult,
  ToolDefinition,
  PlanStep,
  ExecutionPlan,
  ExecutionResult,
  ValidationCheck,
  ValidationResult,
  DataSource,
  MCPResponse,
  MCPContext,
} from "./types";

export {
  MCPPlanningError,
  MCPExecutionError,
  MCPValidationError,
} from "./types";

// Registry
export {
  TOOL_REGISTRY,
  getAllToolNames,
  getToolsByCategory,
  getToolDefinition,
  toolReturnsNumericData,
  getOpenAIToolDefinitions,
} from "./registry";

// Planner
export {
  generatePlan,
  optimizePlan,
  validatePlan,
} from "./planner";

// Executor
export {
  executePlan,
  retryStep,
  aggregateResults,
  getTotalExecutionTime,
  hasFailures,
  getFailedSteps,
} from "./executor";

// Validator
export {
  validateResults,
  attemptCorrection,
} from "./validator";

// Responder
export {
  generateResponse,
  formatConfidence,
  formatValidationBadge,
} from "./responder";

// Main MCP Agent orchestration
import { generatePlan, optimizePlan, validatePlan } from "./planner";
import { executePlan, hasFailures } from "./executor";
import { validateResults, attemptCorrection } from "./validator";
import { generateResponse } from "./responder";
import type { MCPContext, MCPResponse } from "./types";

/**
 * Main MCP Agent - orchestrates the full pipeline
 * 
 * Flow:
 * 1. Planner analyzes query and creates execution plan
 * 2. Executor runs tools with user scoping
 * 3. Validator checks results for accuracy
 * 4. Responder formats final response with confidence
 */
export async function runMCPAgent(
  userQuery: string,
  context: MCPContext,
  conversationHistory?: Array<{ role: "user" | "assistant"; content: string }>
): Promise<MCPResponse> {
  try {
    // Step 1: Generate execution plan
    const plan = await generatePlan(userQuery, context, conversationHistory);
    
    // Validate and optimize plan
    const planValidation = validatePlan(plan);
    if (!planValidation.valid) {
      // Plan validation failed - don't log query details
      console.error("MCP plan validation failed");
      // Fall back to simpler plan or return error
    }
    
    const optimizedPlan = optimizePlan(plan);

    // Step 2: Execute plan
    const results = await executePlan(optimizedPlan, context);

    // Check for critical failures
    if (hasFailures(results)) {
      const failedSteps = results.filter((r) => !r.success);
      // Log count only, not tool names which may indicate query intent
      console.warn(`MCP execution: ${failedSteps.length} steps failed`);
    }

    // Step 3: Validate results
    const validation = await validateResults(results, context);

    // Attempt correction if validation failed
    if (!validation.isValid && validation.errors.length > 0) {
      const correction = await attemptCorrection(results, validation, context);
      if (correction.corrected) {
        // Re-validate with corrected data
        validation.correctionAttempted = true;
        validation.correctedData = correction.correctedData;
      }
    }

    // Step 4: Generate response
    const response = await generateResponse(
      optimizedPlan,
      results,
      validation,
      context
    );

    return response;
  } catch (error) {
    // SECURITY: Only log error type, not query or user data
    const errorType = error instanceof Error ? error.name : "Unknown";
    console.error(`MCP Agent error: ${errorType}`);

    // Return error response
    return {
      answer: "I encountered an error processing your request. Please try rephrasing your question or try again later.",
      confidence: 0,
      validated: false,
      validationStatus: "failed",
      sources: [],
      computation: "Error during processing",
      warnings: [error instanceof Error ? error.message : "Unknown error"],
    };
  }
}

/**
 * Quick query - simplified interface for common queries
 */
export async function quickQuery(
  userQuery: string,
  userId: string,
  options?: {
    useFiscalYear?: boolean;
    currency?: string;
    locale?: string;
  }
): Promise<MCPResponse> {
  const context: MCPContext = {
    userId,
    useFiscalYear: options?.useFiscalYear ?? true,
    currency: options?.currency ?? "INR",
    locale: options?.locale ?? "en-IN",
  };

  return runMCPAgent(userQuery, context);
}
