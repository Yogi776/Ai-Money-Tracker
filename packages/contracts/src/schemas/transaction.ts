import { z } from 'zod';

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export const TransactionTypeEnum = z.enum(['expense', 'income']);
export const TransactionModeEnum = z.enum(['online', 'offline']);

// ---------------------------------------------------------------------------
// Transaction request schemas
// ---------------------------------------------------------------------------

export const CreateTransactionSchema = z.object({
  type: TransactionTypeEnum,
  amount: z.number().positive().max(999_999_999),
  currency: z.string().length(3).default('INR'),
  categoryId: z.string().uuid(),
  merchant: z.string().max(255).optional(),
  occurredAt: z.string().datetime(),
  notes: z.string().max(2000).optional(),
  paymentMethod: z.string().max(50).optional(),
  transactionMode: TransactionModeEnum.optional(),
  platform: z.string().max(100).optional(),
  tags: z.array(z.string().max(50)).max(10).optional(),
});

export const UpdateTransactionSchema = CreateTransactionSchema.partial();

export const TransactionFilterSchema = z.object({
  type: TransactionTypeEnum.optional(),
  categoryId: z.string().uuid().optional(),
  merchant: z.string().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  minAmount: z.number().optional(),
  maxAmount: z.number().optional(),
  paymentMethod: z.string().optional(),
  transactionMode: TransactionModeEnum.optional(),
  tags: z.array(z.string()).optional(),
  search: z.string().optional(),
});

// ---------------------------------------------------------------------------
// Pagination schemas
// ---------------------------------------------------------------------------

export const PaginationSchema = z.object({
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(100).default(20),
  sort: z
    .string()
    .regex(/^[a-zA-Z]+:(asc|desc)$/)
    .default('occurredAt:desc'),
});

export const PaginatedResponseSchema = <T extends z.ZodType>(itemSchema: T) =>
  z.object({
    data: z.array(itemSchema),
    pagination: z.object({
      cursor: z.string().nullable(),
      hasMore: z.boolean(),
      total: z.number().optional(),
    }),
  });

// ---------------------------------------------------------------------------
// Type exports
// ---------------------------------------------------------------------------

export type CreateTransactionDto = z.infer<typeof CreateTransactionSchema>;
export type UpdateTransactionDto = z.infer<typeof UpdateTransactionSchema>;
export type TransactionFilter = z.infer<typeof TransactionFilterSchema>;
export type Pagination = z.infer<typeof PaginationSchema>;
