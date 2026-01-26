/**
 * MCP (Model Context Protocol) Types
 * 
 * Defines types for the MCP agent architecture:
 * - Tool definitions and results
 * - Execution plans
 * - Validation results
 * - Response formats
 */

// Tool result from existing tools
export interface ToolResult {
  success: boolean;
  data?: unknown;
  error?: string;
  explanation?: string;
}

// JSON Schema property type
export interface JSONSchemaProperty {
  type: string;
  description?: string;
  enum?: string[];
  items?: unknown;
  required?: string[];
  properties?: Record<string, JSONSchemaProperty>;
}

// Tool definition for the registry
export interface ToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: "object";
    properties: Record<string, JSONSchemaProperty>;
    required?: string[];
  };
  category: "summary" | "analysis" | "search" | "action" | "budget" | "india";
  returnsNumericData: boolean;
}

// Execution plan step
export interface PlanStep {
  stepId: string;
  toolName: string;
  arguments: Record<string, unknown>;
  purpose: string;
  dependsOn?: string[];  // Step IDs this depends on
}

// Execution plan
export interface ExecutionPlan {
  planId: string;
  userQuery: string;
  intent: string;
  steps: PlanStep[];
  expectedOutputType: "summary" | "list" | "comparison" | "prediction" | "action";
  validationRequired: boolean;
}

// Tool execution result
export interface ExecutionResult {
  stepId: string;
  toolName: string;
  success: boolean;
  data?: unknown;
  error?: string;
  explanation?: string;
  executionTimeMs: number;
  recordCount?: number;
}

// Validation check result
export interface ValidationCheck {
  checkType: "totals_match" | "date_boundary" | "refund_handling" | "duplicate_check" | "category_sum";
  passed: boolean;
  expected?: unknown;
  actual?: unknown;
  discrepancy?: string;
  severity: "error" | "warning" | "info";
}

// Validation result
export interface ValidationResult {
  isValid: boolean;
  confidence: number;  // 0-100
  checks: ValidationCheck[];
  warnings: string[];
  errors: string[];
  correctionAttempted: boolean;
  correctedData?: unknown;
}

// Source reference
export interface DataSource {
  tool: string;
  recordCount: number;
  dateRange?: {
    start: string;
    end: string;
  };
}

// Final response format
export interface MCPResponse {
  answer: string;
  confidence: number;  // 0-100
  validated: boolean;
  validationStatus: "passed" | "passed_with_warnings" | "failed" | "not_required";
  sources: DataSource[];
  computation: string;  // Explanation of how answer was computed
  warnings?: string[];
  rawData?: unknown;    // For frontend visualization
  hasDraft?: boolean;   // If response includes a draft for user confirmation
  draftData?: unknown;  // Draft expense/budget data
}

// MCP Agent context
export interface MCPContext {
  userId: string;
  sessionId?: string;
  useFiscalYear: boolean;  // Indian FY (Apr-Mar)
  currency: string;
  locale: string;
  conversationHistory?: Array<{ role: string; content: string }>;
}

// Error types
export class MCPPlanningError extends Error {
  constructor(message: string, public readonly userQuery: string) {
    super(message);
    this.name = "MCPPlanningError";
  }
}

export class MCPExecutionError extends Error {
  constructor(
    message: string,
    public readonly toolName: string,
    public readonly originalError?: Error
  ) {
    super(message);
    this.name = "MCPExecutionError";
  }
}

export class MCPValidationError extends Error {
  constructor(
    message: string,
    public readonly checks: ValidationCheck[]
  ) {
    super(message);
    this.name = "MCPValidationError";
  }
}
