import { z } from 'zod';

export const budgetPeriodEnum = z.enum(['weekly', 'monthly', 'quarterly', 'yearly']);

export const createBudgetSchema = z.object({
  categoryId: z.string().uuid('Invalid category ID'),
  amountLimit: z.number().positive('Amount limit must be positive'),
  period: budgetPeriodEnum.default('monthly'),
  alertAt: z.number().int().min(1).max(100).default(80),
});

export const updateBudgetSchema = z.object({
  amountLimit: z.number().positive('Amount limit must be positive').optional(),
  period: budgetPeriodEnum.optional(),
  alertAt: z.number().int().min(1).max(100).optional(),
  isActive: z.boolean().optional(),
});

export const budgetQuerySchema = z.object({
  isActive: z.string().transform(val => val === 'true').optional(),
  period: budgetPeriodEnum.optional(),
});

export type CreateBudgetInput = z.infer<typeof createBudgetSchema>;
export type UpdateBudgetInput = z.infer<typeof updateBudgetSchema>;
export type BudgetQuery = z.infer<typeof budgetQuerySchema>;
