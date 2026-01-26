/**
 * Unit tests for MCP Agent components
 */

import { describe, it, expect } from "vitest";
import {
  TOOL_REGISTRY,
  getAllToolNames,
  getToolsByCategory,
  getToolDefinition,
  toolReturnsNumericData,
} from "./registry";
import { validatePlan, optimizePlan } from "./planner";
import { aggregateResults, hasFailures, getFailedSteps } from "./executor";
import { formatConfidence, formatValidationBadge } from "./responder";
import type { ExecutionPlan, ExecutionResult, PlanStep } from "./types";

// ============================================================================
// REGISTRY TESTS
// ============================================================================

describe("Tool Registry", () => {
  it("should have all expected tools registered", () => {
    const toolNames = getAllToolNames();
    
    expect(toolNames).toContain("getSpendSummary");
    expect(toolNames).toContain("getTopCategories");
    expect(toolNames).toContain("searchExpenses");
    expect(toolNames).toContain("createExpenseDraft");
    expect(toolNames).toContain("getBudgetVsActual");
    expect(toolNames).toContain("detectAnomalies");
    expect(toolNames.length).toBeGreaterThan(15);
  });

  it("should return tools by category", () => {
    const summaryTools = getToolsByCategory("summary");
    expect(summaryTools.length).toBeGreaterThan(0);
    expect(summaryTools.every(t => t.category === "summary")).toBe(true);

    const actionTools = getToolsByCategory("action");
    expect(actionTools.length).toBeGreaterThan(0);
    expect(actionTools.every(t => t.category === "action")).toBe(true);

    const indiaTools = getToolsByCategory("india");
    expect(indiaTools.length).toBeGreaterThan(0);
    expect(indiaTools.every(t => t.category === "india")).toBe(true);
  });

  it("should return correct tool definition", () => {
    const tool = getToolDefinition("getSpendSummary");
    
    expect(tool).toBeDefined();
    expect(tool?.name).toBe("getSpendSummary");
    expect(tool?.category).toBe("summary");
    expect(tool?.returnsNumericData).toBe(true);
    expect(tool?.parameters).toBeDefined();
  });

  it("should return undefined for unknown tool", () => {
    const tool = getToolDefinition("nonExistentTool");
    expect(tool).toBeUndefined();
  });

  it("should correctly identify numeric data tools", () => {
    expect(toolReturnsNumericData("getSpendSummary")).toBe(true);
    expect(toolReturnsNumericData("getTopCategories")).toBe(true);
    expect(toolReturnsNumericData("createExpenseDraft")).toBe(false);
    expect(toolReturnsNumericData("suggestCategories")).toBe(false);
  });
});

// ============================================================================
// PLANNER TESTS
// ============================================================================

describe("Plan Validation", () => {
  it("should validate a correct plan", () => {
    const validPlan: ExecutionPlan = {
      planId: "test-plan-1",
      userQuery: "What did I spend last month?",
      intent: "Get monthly spending summary",
      steps: [
        {
          stepId: "step_1",
          toolName: "getSpendSummary",
          arguments: { period: "month", monthsBack: 1 },
          purpose: "Get last month spending",
        },
      ],
      expectedOutputType: "summary",
      validationRequired: true,
    };

    const result = validatePlan(validPlan);
    expect(result.valid).toBe(true);
    expect(result.errors.length).toBe(0);
  });

  it("should reject plan with empty steps", () => {
    const emptyPlan: ExecutionPlan = {
      planId: "test-plan-2",
      userQuery: "What did I spend?",
      intent: "Get spending",
      steps: [],
      expectedOutputType: "summary",
      validationRequired: false,
    };

    const result = validatePlan(emptyPlan);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Plan has no steps");
  });

  it("should reject plan with unknown tools", () => {
    const invalidPlan: ExecutionPlan = {
      planId: "test-plan-3",
      userQuery: "Do something",
      intent: "Unknown action",
      steps: [
        {
          stepId: "step_1",
          toolName: "unknownTool",
          arguments: {},
          purpose: "Unknown",
        },
      ],
      expectedOutputType: "summary",
      validationRequired: false,
    };

    const result = validatePlan(invalidPlan);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes("Unknown tool"))).toBe(true);
  });

  it("should detect circular dependencies", () => {
    const circularPlan: ExecutionPlan = {
      planId: "test-plan-4",
      userQuery: "Complex query",
      intent: "Multiple steps",
      steps: [
        {
          stepId: "step_1",
          toolName: "getSpendSummary",
          arguments: {},
          purpose: "Step 1",
          dependsOn: ["step_2"], // Depends on step 2
        },
        {
          stepId: "step_2",
          toolName: "getTopCategories",
          arguments: {},
          purpose: "Step 2",
          dependsOn: ["step_3"], // Depends on non-existent step
        },
      ],
      expectedOutputType: "summary",
      validationRequired: false,
    };

    const result = validatePlan(circularPlan);
    expect(result.valid).toBe(false);
  });
});

describe("Plan Optimization", () => {
  it("should remove duplicate tool calls", () => {
    const duplicatePlan: ExecutionPlan = {
      planId: "test-plan-5",
      userQuery: "Query with duplicates",
      intent: "Test optimization",
      steps: [
        {
          stepId: "step_1",
          toolName: "getSpendSummary",
          arguments: { period: "month" },
          purpose: "Get summary",
        },
        {
          stepId: "step_2",
          toolName: "getSpendSummary",
          arguments: { period: "month" },
          purpose: "Get summary again",
        },
        {
          stepId: "step_3",
          toolName: "getTopCategories",
          arguments: {},
          purpose: "Get categories",
        },
      ],
      expectedOutputType: "summary",
      validationRequired: false,
    };

    const optimized = optimizePlan(duplicatePlan);
    expect(optimized.steps.length).toBe(2); // Should remove duplicate
  });

  it("should keep different tool calls", () => {
    const uniquePlan: ExecutionPlan = {
      planId: "test-plan-6",
      userQuery: "Unique steps",
      intent: "No duplicates",
      steps: [
        {
          stepId: "step_1",
          toolName: "getSpendSummary",
          arguments: { period: "month" },
          purpose: "Get month summary",
        },
        {
          stepId: "step_2",
          toolName: "getSpendSummary",
          arguments: { period: "year" },
          purpose: "Get year summary",
        },
      ],
      expectedOutputType: "comparison",
      validationRequired: true,
    };

    const optimized = optimizePlan(uniquePlan);
    expect(optimized.steps.length).toBe(2); // Should keep both
  });
});

// ============================================================================
// EXECUTOR TESTS
// ============================================================================

describe("Result Aggregation", () => {
  it("should aggregate successful results", () => {
    const results: ExecutionResult[] = [
      {
        stepId: "step_1",
        toolName: "getSpendSummary",
        success: true,
        data: { total: 50000, categoryBreakdown: {} },
        executionTimeMs: 100,
        recordCount: 50,
      },
      {
        stepId: "step_2",
        toolName: "getTopCategories",
        success: true,
        data: { categories: [{ name: "Food", total: 15000 }] },
        executionTimeMs: 80,
        recordCount: 10,
      },
    ];

    const { data, sources } = aggregateResults(results);
    
    expect(Object.keys(data).length).toBe(2);
    expect(data.getSpendSummary).toBeDefined();
    expect(data.getTopCategories).toBeDefined();
    expect(sources.length).toBe(2);
  });

  it("should exclude failed results from aggregation", () => {
    const results: ExecutionResult[] = [
      {
        stepId: "step_1",
        toolName: "getSpendSummary",
        success: true,
        data: { total: 50000 },
        executionTimeMs: 100,
      },
      {
        stepId: "step_2",
        toolName: "getTopCategories",
        success: false,
        error: "Database error",
        executionTimeMs: 50,
      },
    ];

    const { data, sources } = aggregateResults(results);
    
    expect(Object.keys(data).length).toBe(1);
    expect(data.getSpendSummary).toBeDefined();
    expect(data.getTopCategories).toBeUndefined();
    expect(sources.length).toBe(1);
  });

  it("should detect failures in results", () => {
    const successResults: ExecutionResult[] = [
      { stepId: "1", toolName: "test", success: true, executionTimeMs: 10 },
    ];
    expect(hasFailures(successResults)).toBe(false);

    const mixedResults: ExecutionResult[] = [
      { stepId: "1", toolName: "test", success: true, executionTimeMs: 10 },
      { stepId: "2", toolName: "test", success: false, error: "Error", executionTimeMs: 10 },
    ];
    expect(hasFailures(mixedResults)).toBe(true);
  });

  it("should get failed steps", () => {
    const results: ExecutionResult[] = [
      { stepId: "1", toolName: "tool1", success: true, executionTimeMs: 10 },
      { stepId: "2", toolName: "tool2", success: false, error: "Error 1", executionTimeMs: 10 },
      { stepId: "3", toolName: "tool3", success: false, error: "Error 2", executionTimeMs: 10 },
    ];

    const failed = getFailedSteps(results);
    expect(failed.length).toBe(2);
    expect(failed[0].stepId).toBe("2");
    expect(failed[1].stepId).toBe("3");
  });
});

// ============================================================================
// RESPONDER TESTS
// ============================================================================

describe("Confidence Formatting", () => {
  it("should format high confidence correctly", () => {
    const result = formatConfidence(95);
    expect(result.level).toBe("high");
    expect(result.color).toBe("green");
  });

  it("should format medium confidence correctly", () => {
    const result = formatConfidence(75);
    expect(result.level).toBe("medium");
    expect(result.color).toBe("yellow");
  });

  it("should format low confidence correctly", () => {
    const result = formatConfidence(50);
    expect(result.level).toBe("low");
    expect(result.color).toBe("red");
  });

  it("should handle edge cases", () => {
    expect(formatConfidence(90).level).toBe("high");
    expect(formatConfidence(89).level).toBe("medium");
    expect(formatConfidence(70).level).toBe("medium");
    expect(formatConfidence(69).level).toBe("low");
  });
});

describe("Validation Badge Formatting", () => {
  it("should format passed validation", () => {
    const badge = formatValidationBadge("passed");
    expect(badge.label).toBe("Verified");
    expect(badge.color).toBe("green");
  });

  it("should format passed with warnings", () => {
    const badge = formatValidationBadge("passed_with_warnings");
    expect(badge.label).toBe("Verified with notes");
    expect(badge.color).toBe("yellow");
  });

  it("should format failed validation", () => {
    const badge = formatValidationBadge("failed");
    expect(badge.label).toBe("Unverified");
    expect(badge.color).toBe("red");
  });

  it("should format not required validation", () => {
    const badge = formatValidationBadge("not_required");
    expect(badge.label).toBe("Not verified");
    expect(badge.color).toBe("gray");
  });
});
