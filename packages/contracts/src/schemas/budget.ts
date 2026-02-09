import { z } from 'zod';

export const BudgetPeriodEnum = z.enum(['weekly', 'monthly', 'quarterly', 'yearly']);

export const CreateBudgetSchema = z.object({
  categoryId: z.string().uuid(),
  amountLimit: z.number().positive().max(999_999_999),
  period: BudgetPeriodEnum.default('monthly'),
  alertAt: z.number().int().min(1).max(100).default(80),
});

export const UpdateBudgetSchema = z.object({
  amountLimit: z.number().positive().max(999_999_999).optional(),
  period: BudgetPeriodEnum.optional(),
  alertAt: z.number().int().min(1).max(100).optional(),
  isActive: z.boolean().optional(),
});

export type CreateBudgetDto = z.infer<typeof CreateBudgetSchema>;
export type UpdateBudgetDto = z.infer<typeof UpdateBudgetSchema>;
