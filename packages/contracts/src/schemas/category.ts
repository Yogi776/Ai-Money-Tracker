import { z } from 'zod';
import { TransactionTypeEnum } from './transaction.js';

// ---------------------------------------------------------------------------
// Category schemas
// ---------------------------------------------------------------------------

export const CreateCategorySchema = z.object({
  name: z.string().min(1).max(100),
  type: TransactionTypeEnum,
});

export const UpdateCategorySchema = z.object({
  name: z.string().min(1).max(100).optional(),
});

export const CategoryResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  type: TransactionTypeEnum,
  isSystemDefault: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

// ---------------------------------------------------------------------------
// Type exports
// ---------------------------------------------------------------------------

export type CreateCategoryDto = z.infer<typeof CreateCategorySchema>;
export type UpdateCategoryDto = z.infer<typeof UpdateCategorySchema>;
export type CategoryResponse = z.infer<typeof CategoryResponseSchema>;
