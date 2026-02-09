import { z } from 'zod';
import { TransactionTypeEnum } from './transaction.js';

export const FrequencyTypeEnum = z.enum(['daily', 'weekly', 'monthly', 'quarterly', 'yearly']);

export const CreateRecurringRuleSchema = z.object({
  name: z.string().min(1).max(200),
  type: TransactionTypeEnum,
  amount: z.number().positive().max(999_999_999),
  currency: z.string().length(3).default('INR'),
  categoryId: z.string().uuid(),
  merchant: z.string().max(255).optional(),
  notes: z.string().max(2000).optional(),
  tags: z.array(z.string().max(50)).max(10).optional(),
  frequency: FrequencyTypeEnum,
  interval: z.number().int().positive().default(1),
  dayOfMonth: z.number().int().min(1).max(31).optional(),
  dayOfWeek: z.number().int().min(0).max(6).optional(),
  startDate: z.string(),
  endDate: z.string().optional(),
});

export const UpdateRecurringRuleSchema = CreateRecurringRuleSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export type CreateRecurringRuleDto = z.infer<typeof CreateRecurringRuleSchema>;
export type UpdateRecurringRuleDto = z.infer<typeof UpdateRecurringRuleSchema>;
