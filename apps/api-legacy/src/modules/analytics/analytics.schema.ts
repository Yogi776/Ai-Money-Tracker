import { z } from 'zod';

// Summary query schema
export const summaryQuerySchema = z.object({
  period: z.enum(['monthly', 'quarterly', 'yearly']).default('monthly'),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type SummaryQuery = z.infer<typeof summaryQuerySchema>;

// Categories query schema
export const categoriesQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  type: z.enum(['expense', 'income']).optional(),
});

export type CategoriesQuery = z.infer<typeof categoriesQuerySchema>;

// Trends query schema
export const trendsQuerySchema = z.object({
  interval: z.enum(['day', 'week', 'month']).default('month'),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type TrendsQuery = z.infer<typeof trendsQuerySchema>;

// Top merchants query schema
export const topMerchantsQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  limit: z.string().transform(Number).pipe(z.number().int().positive().max(50)).default('10'),
});

export type TopMerchantsQuery = z.infer<typeof topMerchantsQuerySchema>;

// Response types
export interface SummaryResponse {
  period: string;
  totalIncome: number;
  totalExpense: number;
  netSavings: number;
  transactionCount: number;
}

export interface CategoryBreakdown {
  categoryId: string;
  categoryName: string;
  type: 'expense' | 'income';
  total: number;
  count: number;
  percentage: number;
}

export interface TrendDataPoint {
  period: string;
  income: number;
  expense: number;
  net: number;
}

export interface TopMerchant {
  merchant: string;
  total: number;
  count: number;
  percentage: number;
}
