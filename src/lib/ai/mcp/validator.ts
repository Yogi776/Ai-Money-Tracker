/**
 * MCP Validator Service
 * 
 * Validates execution results with:
 * - Totals verification (category sums match total)
 * - Date boundary checks
 * - Refund handling verification
 * - Duplicate detection
 * - Cross-check between related tools
 */

import {
  ExecutionResult,
  ValidationResult,
  ValidationCheck,
  MCPContext,
} from "./types";
import { TOOL_REGISTRY } from "./registry";

/**
 * Validate execution results
 */
export async function validateResults(
  results: ExecutionResult[],
  context: MCPContext
): Promise<ValidationResult> {
  const checks: ValidationCheck[] = [];
  const warnings: string[] = [];
  const errors: string[] = [];

  // Skip validation if no numeric data
  const hasNumericResults = results.some(
    (r) => r.success && TOOL_REGISTRY[r.toolName]?.returnsNumericData
  );

  if (!hasNumericResults) {
    return {
      isValid: true,
      confidence: 100,
      checks: [],
      warnings: [],
      errors: [],
      correctionAttempted: false,
    };
  }

  // Run validation checks
  const summaryResults = results.filter((r) => 
    r.success && ["getSpendSummary", "getTopCategories"].includes(r.toolName)
  );

  // 1. Totals match check
  const totalsCheck = validateTotalsMatch(summaryResults);
  if (totalsCheck) {
    checks.push(totalsCheck);
    if (!totalsCheck.passed) {
      if (totalsCheck.severity === "error") {
        errors.push(totalsCheck.discrepancy || "Totals mismatch");
      } else {
        warnings.push(totalsCheck.discrepancy || "Totals minor discrepancy");
      }
    }
  }

  // 2. Category sum check
  const categorySumCheck = validateCategorySum(summaryResults);
  if (categorySumCheck) {
    checks.push(categorySumCheck);
    if (!categorySumCheck.passed) {
      if (categorySumCheck.severity === "error") {
        errors.push(categorySumCheck.discrepancy || "Category sum mismatch");
      } else {
        warnings.push(categorySumCheck.discrepancy || "Category sum discrepancy");
      }
    }
  }

  // 3. Date boundary check
  const dateCheck = validateDateBoundaries(results, context);
  if (dateCheck) {
    checks.push(dateCheck);
    if (!dateCheck.passed) {
      warnings.push(dateCheck.discrepancy || "Date boundary issue");
    }
  }

  // 4. Refund handling check
  const refundCheck = validateRefundHandling(results);
  if (refundCheck) {
    checks.push(refundCheck);
    if (!refundCheck.passed) {
      warnings.push(refundCheck.discrepancy || "Refund handling issue");
    }
  }

  // 5. Duplicate check (if duplicates tool was run)
  const duplicateResults = results.find((r) => r.toolName === "findDuplicates" && r.success);
  if (duplicateResults?.data) {
    const duplicateCheck = validateNoDuplicates(duplicateResults);
    if (duplicateCheck) {
      checks.push(duplicateCheck);
      if (!duplicateCheck.passed) {
        warnings.push(duplicateCheck.discrepancy || "Potential duplicates found");
      }
    }
  }

  // Calculate confidence score
  const confidence = calculateConfidence(checks, errors, warnings);

  return {
    isValid: errors.length === 0,
    confidence,
    checks,
    warnings,
    errors,
    correctionAttempted: false,
  };
}

/**
 * Validate that totals match between different tools
 */
function validateTotalsMatch(results: ExecutionResult[]): ValidationCheck | null {
  const summaryResult = results.find((r) => r.toolName === "getSpendSummary");
  const categoriesResult = results.find((r) => r.toolName === "getTopCategories");

  if (!summaryResult?.data || !categoriesResult?.data) return null;

  const summaryData = summaryResult.data as { total?: number; totalSpend?: number };
  const categoriesData = categoriesResult.data as { categories?: Array<{ total: number }> };

  const summaryTotal = summaryData.total || summaryData.totalSpend || 0;
  const categoriesTotal = categoriesData.categories?.reduce(
    (sum, cat) => sum + (cat.total || 0),
    0
  ) || 0;

  // Allow small discrepancy (rounding)
  const discrepancy = Math.abs(summaryTotal - categoriesTotal);
  const percentDiff = summaryTotal > 0 ? (discrepancy / summaryTotal) * 100 : 0;

  if (percentDiff < 0.1) {
    return {
      checkType: "totals_match",
      passed: true,
      expected: summaryTotal,
      actual: categoriesTotal,
      severity: "info",
    };
  }

  return {
    checkType: "totals_match",
    passed: percentDiff < 1, // Pass if less than 1% difference
    expected: summaryTotal,
    actual: categoriesTotal,
    discrepancy: `Total from summary (${formatCurrency(summaryTotal)}) differs from category sum (${formatCurrency(categoriesTotal)}) by ${percentDiff.toFixed(2)}%`,
    severity: percentDiff < 1 ? "warning" : "error",
  };
}

/**
 * Validate category breakdown sums to total
 */
function validateCategorySum(results: ExecutionResult[]): ValidationCheck | null {
  const summaryResult = results.find((r) => r.toolName === "getSpendSummary");
  
  if (!summaryResult?.data) return null;

  const data = summaryResult.data as {
    total?: number;
    totalSpend?: number;
    categoryBreakdown?: Record<string, number>;
    categories?: Array<{ total: number }>;
  };

  const total = data.total || data.totalSpend || 0;
  
  let categorySum = 0;
  if (data.categoryBreakdown) {
    categorySum = Object.values(data.categoryBreakdown).reduce((sum, val) => sum + val, 0);
  } else if (data.categories) {
    categorySum = data.categories.reduce((sum, cat) => sum + (cat.total || 0), 0);
  } else {
    return null;
  }

  const discrepancy = Math.abs(total - categorySum);
  const percentDiff = total > 0 ? (discrepancy / total) * 100 : 0;

  return {
    checkType: "category_sum",
    passed: percentDiff < 1,
    expected: total,
    actual: categorySum,
    discrepancy: percentDiff >= 1 
      ? `Category breakdown (${formatCurrency(categorySum)}) doesn't sum to total (${formatCurrency(total)})`
      : undefined,
    severity: percentDiff < 0.1 ? "info" : percentDiff < 1 ? "warning" : "error",
  };
}

/**
 * Validate date boundaries respect fiscal year settings
 */
function validateDateBoundaries(
  results: ExecutionResult[],
  context: MCPContext
): ValidationCheck | null {
  // Check if any results have date ranges
  for (const result of results) {
    if (!result.success || !result.data) continue;

    const data = result.data as {
      dateRange?: { start: string; end: string };
      startDate?: string;
      endDate?: string;
    };

    const startDate = data.dateRange?.start || data.startDate;
    const endDate = data.dateRange?.end || data.endDate;

    if (!startDate || !endDate) continue;

    // Check if fiscal year is being used correctly
    if (context.useFiscalYear) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      
      // FY starts in April
      const fyStartMonth = 3; // April (0-indexed)
      
      // Check if "year" queries respect FY
      if (result.toolName === "getSpendSummary") {
        const args = result.data as { period?: string };
        if (args.period === "year") {
          // Should start in April
          if (start.getMonth() !== fyStartMonth) {
            return {
              checkType: "date_boundary",
              passed: false,
              expected: "Fiscal year should start in April",
              actual: `Started in ${start.toLocaleString("default", { month: "long" })}`,
              discrepancy: "Query used calendar year instead of Indian fiscal year (Apr-Mar)",
              severity: "warning",
            };
          }
        }
      }
    }
  }

  return {
    checkType: "date_boundary",
    passed: true,
    severity: "info",
  };
}

/**
 * Validate refunds are handled correctly
 */
function validateRefundHandling(results: ExecutionResult[]): ValidationCheck | null {
  const refundResult = results.find((r) => r.toolName === "getRefundSummary");
  const summaryResult = results.find((r) => r.toolName === "getSpendSummary");

  if (!refundResult?.data || !summaryResult?.data) return null;

  const refundData = refundResult.data as {
    totalRefunds?: number;
    refundCount?: number;
  };

  const summaryData = summaryResult.data as {
    refunds?: number;
    includesRefunds?: boolean;
  };

  // Check if refunds are properly excluded or accounted for
  if (refundData.totalRefunds && refundData.totalRefunds > 0) {
    if (summaryData.includesRefunds === undefined) {
      return {
        checkType: "refund_handling",
        passed: true,
        discrepancy: `Note: There are ${formatCurrency(refundData.totalRefunds)} in refunds. Net spending may differ.`,
        severity: "info",
      };
    }
  }

  return {
    checkType: "refund_handling",
    passed: true,
    severity: "info",
  };
}

/**
 * Validate no significant duplicates
 */
function validateNoDuplicates(duplicateResult: ExecutionResult): ValidationCheck | null {
  const data = duplicateResult.data as {
    duplicates?: Array<{ count: number }>;
    potentialDuplicates?: number;
  };

  const duplicateCount = data.potentialDuplicates || data.duplicates?.length || 0;

  return {
    checkType: "duplicate_check",
    passed: duplicateCount === 0,
    expected: 0,
    actual: duplicateCount,
    discrepancy: duplicateCount > 0 
      ? `Found ${duplicateCount} potential duplicate transactions`
      : undefined,
    severity: duplicateCount > 5 ? "warning" : "info",
  };
}

/**
 * Calculate confidence score based on validation results
 */
function calculateConfidence(
  checks: ValidationCheck[],
  errors: string[],
  warnings: string[]
): number {
  // Start at 100
  let confidence = 100;

  // Deduct for errors (major issues)
  confidence -= errors.length * 20;

  // Deduct for warnings (minor issues)
  confidence -= warnings.length * 5;

  // Deduct for failed checks
  const failedChecks = checks.filter((c) => !c.passed);
  for (const check of failedChecks) {
    if (check.severity === "error") {
      confidence -= 15;
    } else if (check.severity === "warning") {
      confidence -= 5;
    }
  }

  // Bonus for passing important checks
  const passedCritical = checks.filter(
    (c) => c.passed && ["totals_match", "category_sum"].includes(c.checkType)
  );
  confidence += passedCritical.length * 2;

  // Clamp between 0 and 100
  return Math.max(0, Math.min(100, confidence));
}

/**
 * Format currency for display in validation messages
 */
function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Attempt to correct validation errors
 */
export async function attemptCorrection(
  results: ExecutionResult[],
  validationResult: ValidationResult,
  context: MCPContext
): Promise<{ corrected: boolean; correctedData?: unknown; message?: string }> {
  // Only attempt correction for specific issues
  const correctableErrors = validationResult.checks.filter(
    (c) => !c.passed && c.checkType === "date_boundary"
  );

  if (correctableErrors.length === 0) {
    return { corrected: false };
  }

  // For date boundary issues, we'd re-run with corrected dates
  // This is a placeholder for actual correction logic
  return {
    corrected: false,
    message: "Automatic correction not available. Please specify the date range explicitly.",
  };
}
