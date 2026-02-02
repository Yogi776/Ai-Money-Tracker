import { z } from 'zod';

// Transaction type enum
export const transactionTypeSchema = z.enum(['expense', 'income']);

// Transaction mode enum
export const transactionModeSchema = z.enum(['online', 'offline']).optional();

// Amount validation - must be positive number
export const amountSchema = z
  .number({ invalid_type_error: 'Amount must be a number' })
  .positive('Amount must be greater than 0');

// String to number transformation for form inputs
export const amountStringSchema = z
  .string()
  .min(1, 'Amount is required')
  .transform((val) => parseFloat(val))
  .pipe(amountSchema);

// Date validation
export const dateSchema = z
  .date({ invalid_type_error: 'Invalid date' });

// Date string transformation for form inputs
export const dateStringSchema = z
  .string()
  .min(1, 'Date is required')
  .transform((val) => new Date(val))
  .pipe(dateSchema);

// Create transaction schema
export const createTransactionSchema = z.object({
  type: transactionTypeSchema,
  amount: amountStringSchema,
  categoryId: z.string().min(1, 'Category is required'),
  occurredAt: dateStringSchema,
  merchant: z.string().optional(),
  notes: z.string().optional(),
  paymentMethod: z.string().optional(),
  transactionMode: transactionModeSchema,
  platform: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

// Update transaction schema (all fields optional except what's being updated)
export const updateTransactionSchema = createTransactionSchema.partial();

// Transaction filter schema
export const transactionFilterSchema = z.object({
  type: transactionTypeSchema.optional(),
  categoryId: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  minAmount: z.number().optional(),
  maxAmount: z.number().optional(),
  merchant: z.string().optional(),
  limit: z.number().int().positive().max(100).optional(),
  offset: z.number().int().min(0).optional(),
});

// Type exports
export type TransactionType = z.infer<typeof transactionTypeSchema>;
export type TransactionMode = z.infer<typeof transactionModeSchema>;
export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;
export type TransactionFilters = z.infer<typeof transactionFilterSchema>;
