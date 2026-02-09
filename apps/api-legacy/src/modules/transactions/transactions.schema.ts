import { z } from 'zod';
import {
  transactionTypeSchema,
  uuidSchema,
  amountSchema,
  currencySchema,
  tagsSchema,
  paginationSchema,
  optionalString,
} from '../../utils/validation.js';

// Transaction mode schema
export const transactionModeSchema = z.enum(['online', 'offline']);

// Create transaction schema
export const createTransactionSchema = z.object({
  type: transactionTypeSchema,
  amount: z.number().pipe(amountSchema),
  currency: currencySchema.optional(),
  occurredAt: z.string().datetime().or(z.date()),
  categoryId: uuidSchema,
  merchant: optionalString.pipe(z.string().max(255).optional()),
  notes: optionalString.pipe(z.string().max(1000).optional()),
  paymentMethod: optionalString.pipe(z.string().max(100).optional()),
  transactionMode: transactionModeSchema.optional(),
  platform: optionalString.pipe(z.string().max(100).optional()),
  tags: tagsSchema.optional(),
});

export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;

// Update transaction schema
export const updateTransactionSchema = z.object({
  type: transactionTypeSchema.optional(),
  amount: z.number().pipe(amountSchema).optional(),
  currency: currencySchema.optional(),
  occurredAt: z.string().datetime().or(z.date()).optional(),
  categoryId: uuidSchema.optional(),
  merchant: optionalString.pipe(z.string().max(255).optional()),
  notes: optionalString.pipe(z.string().max(1000).optional()),
  paymentMethod: optionalString.pipe(z.string().max(100).optional()),
  transactionMode: transactionModeSchema.optional().nullable(),
  platform: optionalString.pipe(z.string().max(100).optional()),
  tags: tagsSchema.optional(),
});

export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;

// Transaction params schema
export const transactionParamsSchema = z.object({
  id: uuidSchema,
});

// Transaction query schema
export const transactionQuerySchema = paginationSchema.extend({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  type: transactionTypeSchema.optional(),
  categoryId: uuidSchema.optional(),
  q: z.string().max(100).optional(),
  minAmount: z.string().transform(Number).pipe(z.number().positive()).optional(),
  maxAmount: z.string().transform(Number).pipe(z.number().positive()).optional(),
});

export type TransactionQuery = z.infer<typeof transactionQuerySchema>;

// Transaction response
export interface TransactionResponse {
  id: string;
  type: 'expense' | 'income';
  amount: number;
  currency: string;
  occurredAt: Date;
  categoryId: string;
  category?: {
    id: string;
    name: string;
    type: 'expense' | 'income';
  };
  merchant: string | null;
  notes: string | null;
  paymentMethod: string | null;
  transactionMode: 'online' | 'offline' | null;
  platform: string | null;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

// Paginated response
export interface PaginatedTransactions {
  transactions: TransactionResponse[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
