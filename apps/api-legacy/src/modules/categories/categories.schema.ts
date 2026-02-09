import { z } from 'zod';
import { transactionTypeSchema, uuidSchema } from '../../utils/validation.js';

// Create category schema
export const createCategorySchema = z.object({
  name: z.string().min(1, 'Name is required').max(100, 'Name too long').trim(),
  type: transactionTypeSchema,
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

// Update category schema
export const updateCategorySchema = z.object({
  name: z.string().min(1, 'Name is required').max(100, 'Name too long').trim().optional(),
});

export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

// Category params schema
export const categoryParamsSchema = z.object({
  id: uuidSchema,
});

// Category query schema
export const categoryQuerySchema = z.object({
  type: transactionTypeSchema.optional(),
});

// Category response
export interface CategoryResponse {
  id: string;
  name: string;
  type: 'expense' | 'income';
  isSystemDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}
