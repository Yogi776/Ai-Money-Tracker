import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { SearchQuery, SearchResult, SearchResponse, CreateSavedSearch, SavedSearchResponse } from './search.schema.js';
import { logger } from '../../utils/logger.js';

interface SearchFilters {
  type?: 'expense' | 'income';
  categoryId?: string;
  paymentMethod?: string;
  platform?: string;
  transactionMode?: 'online' | 'offline';
  minAmount?: number;
  maxAmount?: number;
  from?: string;
  to?: string;
  sortBy: 'date' | 'amount' | 'relevance';
  sortOrder: 'asc' | 'desc';
  page: number;
  limit: number;
}

// Result from full-text search raw query
interface RawSearchResult {
  id: string;
  type: 'expense' | 'income';
  amount: number;
  currency: string;
  occurred_at: Date;
  category_id: string;
  category_name: string;
  merchant: string | null;
  notes: string | null;
  tags: string[];
  payment_method: string | null;
  platform: string | null;
  transaction_mode: 'online' | 'offline' | null;
  rank: number;
}

export class SearchService {
  // Unified search with optimized pagination
  async search(userId: string, query: SearchQuery): Promise<SearchResponse> {
    const { 
      query: searchTerm, 
      mode, 
      type,
      categoryId,
      paymentMethod,
      platform,
      transactionMode,
      minAmount, 
      maxAmount, 
      from, 
      to, 
      sortBy,
      sortOrder,
      page, 
      limit 
    } = query;

    const filters: SearchFilters = {
      type,
      categoryId,
      paymentMethod,
      platform,
      transactionMode,
      minAmount,
      maxAmount,
      from,
      to,
      sortBy,
      sortOrder,
      page,
      limit,
    };

    let results: SearchResult[] = [];
    let total = 0;

    switch (mode) {
      case 'keyword':
        // Try full-text search first if searchTsv is available
        const ftsResult = await this.fullTextSearch(userId, searchTerm, filters);
        if (ftsResult.used) {
          results = ftsResult.results;
          total = ftsResult.total;
        } else {
          // Fallback to ILIKE search
          const keywordResult = await this.keywordSearchWithCount(userId, searchTerm, filters);
          results = keywordResult.results;
          total = keywordResult.total;
        }
        break;
      case 'semantic':
        // Semantic search requires embeddings - fallback to keyword for now
        const semanticResult = await this.keywordSearchWithCount(userId, searchTerm, filters);
        results = semanticResult.results;
        total = semanticResult.total;
        break;
      case 'hybrid':
        const hybridResult = await this.hybridSearchWithCount(userId, searchTerm, filters);
        results = hybridResult.results;
        total = hybridResult.total;
        break;
    }

    // Apply sorting based on sortBy (only if not relevance - relevance is already sorted)
    if (filters.sortBy !== 'relevance') {
      results = this.sortResults(results, filters.sortBy, filters.sortOrder);
    }

    return {
      results,
      total,
      query: searchTerm,
      mode,
    };
  }

  // Full-text search using PostgreSQL tsvector (O(log N) with GIN index)
  // SECURITY: Uses Prisma.sql parameterized queries to prevent SQL injection
  private async fullTextSearch(
    userId: string,
    searchTerm: string,
    filters: SearchFilters
  ): Promise<{ results: SearchResult[]; total: number; used: boolean }> {
    // Skip full-text search for wildcard searches
    if (searchTerm === '*' || !searchTerm.trim()) {
      return { results: [], total: 0, used: false };
    }

    try {
      const { 
        type, 
        categoryId, 
        minAmount, 
        maxAmount, 
        from, 
        to, 
        page, 
        limit 
      } = filters;
      const offset = (page - 1) * limit;

      // Build WHERE conditions using Prisma.sql for parameterized queries (SQL injection safe)
      const conditions: Prisma.Sql[] = [
        Prisma.sql`t.user_id = ${userId}::uuid`,
        Prisma.sql`t.search_tsv IS NOT NULL`,
        Prisma.sql`t.search_tsv @@ plainto_tsquery('english', ${searchTerm})`
      ];

      if (type) conditions.push(Prisma.sql`t.type = ${type}`);
      if (categoryId) conditions.push(Prisma.sql`t.category_id = ${categoryId}::uuid`);
      if (minAmount !== undefined) conditions.push(Prisma.sql`t.amount >= ${minAmount}`);
      if (maxAmount !== undefined) conditions.push(Prisma.sql`t.amount <= ${maxAmount}`);
      if (from) conditions.push(Prisma.sql`t.occurred_at >= ${from}::timestamptz`);
      if (to) conditions.push(Prisma.sql`t.occurred_at <= ${to}::timestamptz`);

      const whereClause = Prisma.join(conditions, ' AND ');

      // Get total count and results in parallel using parameterized queries
      const [countResult, searchResults] = await Promise.all([
        prisma.$queryRaw<[{ count: bigint }]>(
          Prisma.sql`SELECT COUNT(*) as count FROM transactions t WHERE ${whereClause}`
        ),
        prisma.$queryRaw<RawSearchResult[]>(Prisma.sql`
          SELECT 
            t.id,
            t.type,
            t.amount::float,
            t.currency,
            t.occurred_at,
            t.category_id,
            c.name as category_name,
            t.merchant,
            t.notes,
            t.tags,
            t.payment_method,
            t.platform,
            t.transaction_mode,
            ts_rank(t.search_tsv, plainto_tsquery('english', ${searchTerm})) as rank
          FROM transactions t
          LEFT JOIN categories c ON t.category_id = c.id
          WHERE ${whereClause}
          ORDER BY rank DESC, t.occurred_at DESC
          LIMIT ${limit} OFFSET ${offset}
        `)
      ]);

      const total = Number(countResult[0]?.count || 0);
      
      if (searchResults.length === 0 && total === 0) {
        // searchTsv might not be populated - fallback
        return { results: [], total: 0, used: false };
      }

      const results: SearchResult[] = searchResults.map((row) => ({
        id: row.id,
        type: row.type,
        amount: row.amount,
        currency: row.currency,
        occurredAt: row.occurred_at,
        categoryName: row.category_name || 'Unknown',
        categoryId: row.category_id,
        merchant: row.merchant,
        notes: row.notes,
        tags: row.tags || [],
        paymentMethod: row.payment_method,
        platform: row.platform,
        transactionMode: row.transaction_mode,
        score: row.rank,
        matchType: 'fulltext' as const,
      }));

      logger.debug({ userId, searchTerm, total, resultCount: results.length }, 'Full-text search executed');
      return { results, total, used: true };
    } catch (error) {
      logger.warn({ error, userId, searchTerm }, 'Full-text search failed, falling back to ILIKE');
      return { results: [], total: 0, used: false };
    }
  }

  // Sort results
  private sortResults(results: SearchResult[], sortBy: 'date' | 'amount', sortOrder: 'asc' | 'desc'): SearchResult[] {
    return results.sort((a, b) => {
      let comparison = 0;
      
      if (sortBy === 'date') {
        comparison = new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime();
      } else if (sortBy === 'amount') {
        comparison = a.amount - b.amount;
      }
      
      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }

  // Build common WHERE clause for keyword search
  private buildKeywordWhereClause(
    userId: string,
    searchTerm: string,
    filters: SearchFilters
  ): Prisma.TransactionWhereInput {
    const { 
      type, 
      categoryId, 
      paymentMethod, 
      platform, 
      transactionMode,
      minAmount, 
      maxAmount, 
      from, 
      to 
    } = filters;

    const where: Prisma.TransactionWhereInput = { userId };

    // If search term is '*', match all (filter-only search from NLP)
    // Otherwise, apply text search
    if (searchTerm !== '*') {
      where.OR = [
        { merchant: { contains: searchTerm, mode: 'insensitive' } },
        { notes: { contains: searchTerm, mode: 'insensitive' } },
        { tags: { has: searchTerm } },
        { category: { name: { contains: searchTerm, mode: 'insensitive' } } },
      ];
    }

    if (type) where.type = type;
    if (categoryId) where.categoryId = categoryId;
    if (paymentMethod) where.paymentMethod = { contains: paymentMethod, mode: 'insensitive' };
    if (platform) where.platform = { contains: platform, mode: 'insensitive' };
    if (transactionMode) where.transactionMode = transactionMode;

    if (minAmount || maxAmount) {
      where.amount = {};
      if (minAmount) where.amount.gte = minAmount;
      if (maxAmount) where.amount.lte = maxAmount;
    }

    if (from || to) {
      where.occurredAt = {};
      if (from) where.occurredAt.gte = new Date(from);
      if (to) where.occurredAt.lte = new Date(to);
    }

    return where;
  }

  // Keyword search with total count (optimized: runs count and query in parallel)
  private async keywordSearchWithCount(
    userId: string,
    searchTerm: string,
    filters: SearchFilters
  ): Promise<{ results: SearchResult[]; total: number }> {
    const { page, limit } = filters;
    const skip = (page - 1) * limit;

    const where = this.buildKeywordWhereClause(userId, searchTerm, filters);

    // Run count and findMany in parallel
    const [total, transactions] = await Promise.all([
      prisma.transaction.count({ where }),
      prisma.transaction.findMany({
        where,
        include: {
          category: { select: { name: true } },
        },
        orderBy: { occurredAt: 'desc' },
        skip,
        take: limit,
      })
    ]);

    const results = transactions.map((tx, index) => ({
      id: tx.id,
      type: tx.type as 'expense' | 'income',
      amount: tx.amount.toNumber(),
      currency: tx.currency,
      occurredAt: tx.occurredAt,
      categoryName: tx.category?.name || 'Unknown',
      categoryId: tx.categoryId,
      merchant: tx.merchant,
      notes: tx.notes,
      tags: tx.tags,
      paymentMethod: tx.paymentMethod,
      platform: tx.platform,
      transactionMode: tx.transactionMode,
      score: 1 - index * 0.01,
      matchType: 'keyword' as const,
    }));

    return { results, total };
  }

  // Hybrid search with total count (keyword + relevance scoring)
  // OPTIMIZED: Only sorts by score if sortBy === 'relevance' to avoid redundant sorting
  private async hybridSearchWithCount(
    userId: string,
    searchTerm: string,
    filters: SearchFilters
  ): Promise<{ results: SearchResult[]; total: number }> {
    const { results, total } = await this.keywordSearchWithCount(userId, searchTerm, filters);

    // Score results based on match quality
    const term = searchTerm.toLowerCase();
    const scoredResults = results.map((result) => {
      let score = 0.5;

      // Exact merchant match
      if (result.merchant?.toLowerCase() === term) {
        score = 1.0;
      }
      // Merchant contains term
      else if (result.merchant?.toLowerCase().includes(term)) {
        score = 0.9;
      }
      // Category name matches
      else if (result.categoryName?.toLowerCase().includes(term)) {
        score = 0.85;
      }
      // Tag match
      else if (result.tags.some(t => t.toLowerCase() === term)) {
        score = 0.8;
      }
      // Notes contains term
      else if (result.notes?.toLowerCase().includes(term)) {
        score = 0.7;
      }

      return { ...result, score, matchType: 'hybrid' as const };
    });

    // Only sort by score if sortBy is 'relevance' (avoids redundant sort in search())
    if (filters.sortBy === 'relevance') {
      scoredResults.sort((a, b) => b.score - a.score);
    }

    return { results: scoredResults, total };
  }

  // Get search suggestions (merchants, categories, tags)
  // Optimized: Run all 3 queries in parallel for faster response
  async getSuggestions(userId: string, query: string): Promise<{
    merchants: { name: string; count: number }[];
    categories: { name: string; count: number }[];
    tags: { name: string; count: number }[];
  }> {
    const term = query.toLowerCase();

    // Run all queries in parallel for better performance
    const [merchantResults, categoryResults, tagResults] = await Promise.all([
      // Get matching merchants with count
      prisma.transaction.groupBy({
        by: ['merchant'],
        where: {
          userId,
          merchant: { 
            not: null,
            contains: term, 
            mode: 'insensitive' 
          },
        },
        _count: { merchant: true },
        orderBy: { _count: { merchant: 'desc' } },
        take: 5,
      }),
      // Get matching categories
      prisma.category.findMany({
        where: {
          userId,
          name: { contains: term, mode: 'insensitive' },
        },
        select: {
          name: true,
          _count: { select: { transactions: true } },
        },
        take: 5,
      }),
      // Get matching tags
      prisma.transaction.findMany({
        where: {
          userId,
          tags: { hasSome: [term] },
        },
        select: { tags: true },
        take: 50,
      }),
    ]);

    // Count tag occurrences
    const tagCounts = new Map<string, number>();
    tagResults.forEach(tx => {
      tx.tags.forEach(tag => {
        if (tag.toLowerCase().includes(term)) {
          tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
        }
      });
    });

    const merchants = merchantResults
      .filter(m => m.merchant)
      .map(m => ({ name: m.merchant!, count: m._count.merchant }));

    const categories = categoryResults.map(c => ({
      name: c.name,
      count: c._count.transactions,
    }));

    const tags = Array.from(tagCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return { merchants, categories, tags };
  }

  // Saved search methods
  async getSavedSearches(userId: string): Promise<SavedSearchResponse[]> {
    const savedSearches = await prisma.savedSearch.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    return savedSearches.map(s => ({
      id: s.id,
      name: s.name,
      query: s.query,
      filters: s.filters as Record<string, any> | null,
      createdAt: s.createdAt,
    }));
  }

  async createSavedSearch(userId: string, data: CreateSavedSearch): Promise<SavedSearchResponse> {
    const savedSearch = await prisma.savedSearch.create({
      data: {
        userId,
        name: data.name,
        query: data.query,
        filters: data.filters ?? undefined,
      },
    });

    return {
      id: savedSearch.id,
      name: savedSearch.name,
      query: savedSearch.query,
      filters: savedSearch.filters as Record<string, any> | null,
      createdAt: savedSearch.createdAt,
    };
  }

  async deleteSavedSearch(userId: string, id: string): Promise<void> {
    await prisma.savedSearch.deleteMany({
      where: { id, userId },
    });
  }
}

export const searchService = new SearchService();
