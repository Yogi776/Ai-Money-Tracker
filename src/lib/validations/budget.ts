import { z } from "zod";

// Base schema without refinement - used for partial() operations
const budgetBaseSchema = z.object({
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(0).max(12), // 0 = yearly budget
  totalBudget: z.number().positive().optional(),
  categoryId: z.string().optional(),
  categoryBudget: z.number().positive().optional(),
  alertAt80: z.boolean().default(true),
  alertAt100: z.boolean().default(true),
});

// Create schema with refinement for validation
export const budgetCreateSchema = budgetBaseSchema.refine(
  (data) => {
    // Either totalBudget or categoryBudget must be provided
    return data.totalBudget !== undefined || data.categoryBudget !== undefined;
  },
  {
    message: "Either totalBudget or categoryBudget must be provided",
  }
).refine(
  (data) => data.categoryBudget === undefined || !!data.categoryId,
  {
    message: "categoryId is required when categoryBudget is provided",
  }
);

// Update schema uses partial of base schema
export const budgetUpdateSchema = budgetBaseSchema.partial();

export type BudgetCreate = z.infer<typeof budgetCreateSchema>;
export type BudgetUpdate = z.infer<typeof budgetUpdateSchema>;
