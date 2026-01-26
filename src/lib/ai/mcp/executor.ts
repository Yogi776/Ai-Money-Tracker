/**
 * MCP Executor Service
 * 
 * Executes tool calls with:
 * - User ID scoping for data isolation
 * - Error handling and retries
 * - Execution timing metrics
 */

import { 
  ExecutionPlan, 
  ExecutionResult, 
  MCPContext, 
  MCPExecutionError 
} from "./types";
import { executeAiTool } from "../tools";
import { TOOL_REGISTRY } from "./registry";

/**
 * Execute a single step of the plan
 */
async function executeStep(
  stepId: string,
  toolName: string,
  args: Record<string, unknown>,
  userId: string
): Promise<ExecutionResult> {
  const startTime = Date.now();

  try {
    // Check if tool exists in registry
    if (!TOOL_REGISTRY[toolName]) {
      throw new MCPExecutionError(`Tool not found: ${toolName}`, toolName);
    }

    // Execute with userId for data isolation
    const result = await executeAiTool(userId, toolName, args);

    const executionTimeMs = Date.now() - startTime;

    // Extract record count if available
    let recordCount: number | undefined;
    if (result.data) {
      if (Array.isArray(result.data)) {
        recordCount = result.data.length;
      } else if (typeof result.data === "object" && result.data !== null) {
        const data = result.data as Record<string, unknown>;
        if ("count" in data && typeof data.count === "number") {
          recordCount = data.count;
        } else if ("expenses" in data && Array.isArray(data.expenses)) {
          recordCount = (data.expenses as unknown[]).length;
        } else if ("categories" in data && Array.isArray(data.categories)) {
          recordCount = (data.categories as unknown[]).length;
        } else if ("transactions" in data && Array.isArray(data.transactions)) {
          recordCount = (data.transactions as unknown[]).length;
        }
      }
    }

    return {
      stepId,
      toolName,
      success: result.success !== false,
      data: result.data,
      explanation: result.explanation,
      error: result.error,
      executionTimeMs,
      recordCount,
    };
  } catch (error) {
    const executionTimeMs = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    
    // SECURITY: Only log error type, not tool params which may contain user data
    const errorType = error instanceof Error ? error.name : "Unknown";
    console.error(`Tool execution error [${toolName}]: ${errorType}`);

    return {
      stepId,
      toolName,
      success: false,
      error: errorMessage,
      executionTimeMs,
    };
  }
}

/**
 * Execute all steps in a plan
 */
export async function executePlan(
  plan: ExecutionPlan,
  context: MCPContext
): Promise<ExecutionResult[]> {
  const results: ExecutionResult[] = [];
  const resultMap = new Map<string, ExecutionResult>();

  // Build dependency graph
  const dependencyGraph = new Map<string, string[]>();
  const pendingSteps = new Set<string>();

  for (const step of plan.steps) {
    dependencyGraph.set(step.stepId, step.dependsOn || []);
    pendingSteps.add(step.stepId);
  }

  // Execute steps respecting dependencies
  while (pendingSteps.size > 0) {
    // Find steps that can be executed (all dependencies satisfied)
    const readySteps = plan.steps.filter((step) => {
      if (!pendingSteps.has(step.stepId)) return false;
      
      const deps = dependencyGraph.get(step.stepId) || [];
      return deps.every((depId) => resultMap.has(depId));
    });

    if (readySteps.length === 0 && pendingSteps.size > 0) {
      // Circular dependency or unresolved dependencies
      console.error("MCP execution stalled - circular dependency");
      break;
    }

    // Execute ready steps in parallel
    const stepPromises = readySteps.map((step) =>
      executeStep(step.stepId, step.toolName, step.arguments, context.userId)
    );

    const stepResults = await Promise.all(stepPromises);

    // Store results
    for (const result of stepResults) {
      results.push(result);
      resultMap.set(result.stepId, result);
      pendingSteps.delete(result.stepId);
    }

    // Check for critical failures
    const criticalFailures = stepResults.filter(
      (r) => !r.success && !isOptionalStep(plan, r.stepId)
    );

    if (criticalFailures.length > 0) {
      // Log count only, not step details
      console.error(`MCP critical failures: ${criticalFailures.length} steps`);
      // Continue execution but mark plan as partially failed
    }
  }

  return results;
}

/**
 * Check if a step is optional (failure won't break the plan)
 */
function isOptionalStep(plan: ExecutionPlan, stepId: string): boolean {
  // Steps that are only used for validation or enhancement are optional
  const step = plan.steps.find((s) => s.stepId === stepId);
  if (!step) return true;

  // Action tools are critical
  const tool = TOOL_REGISTRY[step.toolName];
  if (tool?.category === "action") return false;

  // If other steps depend on this, it's critical
  const hasDependents = plan.steps.some(
    (s) => s.dependsOn?.includes(stepId)
  );
  return !hasDependents;
}

/**
 * Retry a failed step with exponential backoff
 */
export async function retryStep(
  stepId: string,
  toolName: string,
  args: Record<string, unknown>,
  userId: string,
  maxRetries: number = 3
): Promise<ExecutionResult> {
  let lastResult: ExecutionResult | null = null;
  let delay = 1000; // Start with 1 second

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const result = await executeStep(stepId, toolName, args, userId);

    if (result.success) {
      return result;
    }

    lastResult = result;

    // Check if error is retryable
    if (!isRetryableError(result.error)) {
      break;
    }

    // Wait before retry
    await new Promise((resolve) => setTimeout(resolve, delay));
    delay *= 2; // Exponential backoff
  }

  return lastResult || {
    stepId,
    toolName,
    success: false,
    error: "Max retries exceeded",
    executionTimeMs: 0,
  };
}

/**
 * Check if an error is retryable
 */
function isRetryableError(error?: string): boolean {
  if (!error) return false;

  const retryablePatterns = [
    "timeout",
    "connection",
    "rate limit",
    "temporarily unavailable",
    "service unavailable",
    "too many requests",
  ];

  const lowerError = error.toLowerCase();
  return retryablePatterns.some((pattern) => lowerError.includes(pattern));
}

/**
 * Aggregate results from multiple steps into a single dataset
 */
export function aggregateResults(
  results: ExecutionResult[]
): { data: Record<string, unknown>; sources: Array<{ tool: string; recordCount: number }> } {
  const aggregated: Record<string, unknown> = {};
  const sources: Array<{ tool: string; recordCount: number }> = [];

  for (const result of results) {
    if (result.success && result.data) {
      // Use tool name as key
      aggregated[result.toolName] = result.data;
      
      sources.push({
        tool: result.toolName,
        recordCount: result.recordCount || 0,
      });
    }
  }

  return { data: aggregated, sources };
}

/**
 * Get total execution time for all steps
 */
export function getTotalExecutionTime(results: ExecutionResult[]): number {
  return results.reduce((total, r) => total + r.executionTimeMs, 0);
}

/**
 * Check if execution had any failures
 */
export function hasFailures(results: ExecutionResult[]): boolean {
  return results.some((r) => !r.success);
}

/**
 * Get failed steps
 */
export function getFailedSteps(results: ExecutionResult[]): ExecutionResult[] {
  return results.filter((r) => !r.success);
}
