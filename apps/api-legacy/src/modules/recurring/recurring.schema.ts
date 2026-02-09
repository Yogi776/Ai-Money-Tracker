import { z } from 'zod';
import {
  transactionTypeSchema,
  frequencyTypeSchema,
  uuidSchema,
  amountSchema,
  currencySchema,
  tagsSchema,
  paginationSchema,
  optionalString,
} from '../../utils/validation.js';

// Create recurring rule schema
export const createRecurringSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100, 'Name too long').trim(),
  type: transactionTypeSchema,
  amount: z.number().pipe(amountSchema),
  currency: currencySchema.optional(),
  categoryId: uuidSchema,
  merchant: optionalString.pipe(z.string().max(255).optional()),
  notes: optionalString.pipe(z.string().max(1000).optional()),
  tags: tagsSchema.optional(),
  frequency: frequencyTypeSchema,
  interval: z.number().int().positive().max(365).default(1),
  dayOfMonth: z.number().int().min(1).max(31).optional(),
  dayOfWeek: z.number().int().min(0).max(6).optional(),
  startDate: z.string().datetime().or(z.date()),
  endDate: z.string().datetime().or(z.date()).optional().nullable(),
});

export type CreateRecurringInput = z.infer<typeof createRecurringSchema>;

// Update recurring rule schema
export const updateRecurringSchema = z.object({
  name: z.string().min(1).max(100).trim().optional(),
  type: transactionTypeSchema.optional(),
  amount: z.number().pipe(amountSchema).optional(),
  currency: currencySchema.optional(),
  categoryId: uuidSchema.optional(),
  merchant: optionalString.pipe(z.string().max(255).optional()),
  notes: optionalString.pipe(z.string().max(1000).optional()),
  tags: tagsSchema.optional(),
  frequency: frequencyTypeSchema.optional(),
  interval: z.number().int().positive().max(365).optional(),
  dayOfMonth: z.number().int().min(1).max(31).optional().nullable(),
  dayOfWeek: z.number().int().min(0).max(6).optional().nullable(),
  startDate: z.string().datetime().or(z.date()).optional(),
  endDate: z.string().datetime().or(z.date()).optional().nullable(),
});

export type UpdateRecurringInput = z.infer<typeof updateRecurringSchema>;

// Recurring rule params schema
export const recurringParamsSchema = z.object({
  id: uuidSchema,
});

// Recurring rule query schema
export const recurringQuerySchema = paginationSchema.extend({
  isActive: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
});

// Recurring response
export interface RecurringResponse {
  id: string;
  name: string;
  type: 'expense' | 'income';
  amount: number;
  currency: string;
  categoryId: string;
  category?: {
    id: string;
    name: string;
    type: 'expense' | 'income';
  };
  merchant: string | null;
  notes: string | null;
  tags: string[];
  frequency: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
  interval: number;
  dayOfMonth: number | null;
  dayOfWeek: number | null;
  startDate: Date;
  endDate: Date | null;
  nextRunAt: Date;
  lastRunAt: Date | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Run due response
export interface RunDueResponse {
  generated: number;
  skipped: number;
  transactions: { id: string; amount: number; categoryName: string }[];
}
