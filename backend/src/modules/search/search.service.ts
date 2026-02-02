import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { SearchQuery, SearchResult, SearchResponse, CreateSavedSearch, SavedSearchResponse } from './search.schema.js';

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

export class SearchService {
  // Unified search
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

    switch (mode) {
      case 'keyword':
        results = await this.keywordSearch(userId, searchTerm, filters);
        break;
      case 'semantic':
        // Semantic search requires embeddings - fallback to keyword for now
        results = await this.keywordSearch(userId, searchTerm, filters);
        break;
      case 'hybrid':
        results = await this.hybridSearch(userId, searchTerm, filters);
        break;
    }

    // Apply sorting based on sortBy
    if (filters.sortBy !== 'relevance') {
      results = this.sortResults(results, filters.sortBy, filters.sortOrder);
    }

    return {
      results,
      total: results.length,
      query: searchTerm,
      mode,
    };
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

  // Keyword search using PostgreSQL ILIKE
  private async keywordSearch(
    userId: string,
    searchTerm: string,
    filters: SearchFilters
  ): Promise<SearchResult[]> {
    const { 
      type, 
      categoryId, 
      paymentMethod, 
      platform, 
      transactionMode,
      minAmount, 
      maxAmount, 
      from, 
      to, 
      page, 
      limit 
    } = filters;
    const skip = (page - 1) * limit;

    const where: Prisma.TransactionWhereInput = {
      userId,
    };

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

    // Apply type filter
    if (type) {
      where.type = type;
    }

    // Apply category filter
    if (categoryId) {
      where.categoryId = categoryId;
    }

    // Apply payment method filter
    if (paymentMethod) {
      where.paymentMethod = { contains: paymentMethod, mode: 'insensitive' };
    }

    // Apply platform filter
    if (platform) {
      where.platform = { contains: platform, mode: 'insensitive' };
    }

    // Apply transaction mode filter
    if (transactionMode) {
      where.transactionMode = transactionMode;
    }

    // Apply amount filters
    if (minAmount || maxAmount) {
      where.amount = {};
      if (minAmount) where.amount.gte = minAmount;
      if (maxAmount) where.amount.lte = maxAmount;
    }

    // Apply date filters
    if (from || to) {
      where.occurredAt = {};
      if (from) where.occurredAt.gte = new Date(from);
      if (to) where.occurredAt.lte = new Date(to);
    }

    const transactions = await prisma.transaction.findMany({
      where,
      include: {
        category: {
          select: { name: true },
        },
      },
      orderBy: { occurredAt: 'desc' },
      skip,
      take: limit,
    });

    return transactions.map((tx, index) => ({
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
      score: 1 - index * 0.01, // Simple relevance scoring
      matchType: 'keyword' as const,
    }));
  }

  // Hybrid search (keyword + basic relevance scoring)
  private async hybridSearch(
    userId: string,
    searchTerm: string,
    filters: SearchFilters
  ): Promise<SearchResult[]> {
    const results = await this.keywordSearch(userId, searchTerm, filters);

    // Score results based on match quality
    const scoredResults = results.map((result) => {
      let score = 0.5;
      const term = searchTerm.toLowerCase();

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

      return { ...result, score };
    });

    // Sort by score (will be overridden by sortResults if sortBy !== 'relevance')
    scoredResults.sort((a, b) => b.score - a.score);

    return scoredResults;
  }

  // Get search suggestions (merchants, categories, tags)
  async getSuggestions(userId: string, query: string): Promise<{
    merchants: { name: string; count: number }[];
    categories: { name: string; count: number }[];
    tags: { name: string; count: number }[];
  }> {
    const term = query.toLowerCase();

    // Get matching merchants with count
    const merchantResults = await prisma.transaction.groupBy({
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
    });

    // Get matching categories
    const categoryResults = await prisma.category.findMany({
      where: {
        userId,
        name: { contains: term, mode: 'insensitive' },
      },
      select: {
        name: true,
        _count: { select: { transactions: true } },
      },
      take: 5,
    });

    // Get matching tags
    const tagResults = await prisma.transaction.findMany({
      where: {
        userId,
        tags: { hasSome: [term] },
      },
      select: { tags: true },
      take: 50,
    });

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
