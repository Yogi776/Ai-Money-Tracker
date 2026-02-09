import { z } from 'zod';
import { paginationSchema } from '../../utils/validation.js';

// Search query schema
export const searchQuerySchema = paginationSchema.extend({
  query: z.string().min(1).max(200), // '*' is allowed for filter-only searches
  mode: z.enum(['keyword', 'semantic', 'hybrid']).default('keyword'),
  // Filter by type
  type: z.enum(['expense', 'income']).optional(),
  // Filter by category
  categoryId: z.string().uuid().optional(),
  // Filter by payment method
  paymentMethod: z.string().optional(),
  // Filter by platform
  platform: z.string().optional(),
  // Filter by transaction mode
  transactionMode: z.enum(['online', 'offline']).optional(),
  // Amount filters
  minAmount: z.string().transform(Number).pipe(z.number().positive()).optional(),
  maxAmount: z.string().transform(Number).pipe(z.number().positive()).optional(),
  // Date filters
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  // Sorting
  sortBy: z.enum(['date', 'amount', 'relevance']).default('relevance'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type SearchQuery = z.infer<typeof searchQuerySchema>;

// Search result
export interface SearchResult {
  id: string;
  type: 'expense' | 'income';
  amount: number;
  currency: string;
  occurredAt: Date;
  categoryId: string;
  categoryName: string;
  merchant: string | null;
  notes: string | null;
  tags: string[];
  paymentMethod: string | null;
  platform: string | null;
  transactionMode: 'online' | 'offline' | null;
  score: number;
  matchType: 'keyword' | 'semantic' | 'fulltext' | 'hybrid';
}

export interface SearchResponse {
  results: SearchResult[];
  total: number;
  query: string;
  mode: string;
}

// Saved search schemas
export const createSavedSearchSchema = z.object({
  name: z.string().min(1).max(100),
  query: z.string().min(1).max(200),
  filters: z.object({
    type: z.enum(['expense', 'income']).optional(),
    categoryId: z.string().uuid().optional(),
    paymentMethod: z.string().optional(),
    platform: z.string().optional(),
    transactionMode: z.enum(['online', 'offline']).optional(),
    datePreset: z.string().optional(),
    customDateFrom: z.string().optional(),
    customDateTo: z.string().optional(),
    amountPreset: z.string().optional(),
    customMinAmount: z.number().optional(),
    customMaxAmount: z.number().optional(),
  }).optional(),
});

export type CreateSavedSearch = z.infer<typeof createSavedSearchSchema>;

export interface SavedSearchResponse {
  id: string;
  name: string;
  query: string;
  filters: Record<string, any> | null;
  createdAt: Date;
}
