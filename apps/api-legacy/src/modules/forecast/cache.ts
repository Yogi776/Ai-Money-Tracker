/**
 * Forecast Caching Module
 * Implements caching with intelligent invalidation for forecasts
 */

import { EnhancedForecastResult, ForecastAnalysis } from './forecast.schema.js';

// =============================================================================
// INTERFACES
// =============================================================================

interface CacheEntry<T> {
  data: T;
  timestamp: Date;
  expiresAt: Date;
  version: number;
}

interface CacheStats {
  hits: number;
  misses: number;
  invalidations: number;
  evictions: number;
}

type CacheKey = string;

// =============================================================================
// CACHE CONFIGURATION
// =============================================================================

const DEFAULT_TTL_MS = 30 * 60 * 1000; // 30 minutes
const MAX_CACHE_SIZE = 100; // Maximum entries per cache type
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

// =============================================================================
// FORECAST CACHE CLASS
// =============================================================================

export class ForecastCache {
  private forecastCache: Map<CacheKey, CacheEntry<EnhancedForecastResult>> = new Map();
  private analysisCache: Map<CacheKey, CacheEntry<ForecastAnalysis>> = new Map();
  private userVersions: Map<string, number> = new Map();
  private stats: CacheStats = { hits: 0, misses: 0, invalidations: 0, evictions: 0 };
  private cleanupTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.startCleanupTimer();
  }

  /**
   * Get cached forecast for user
   */
  getForecast(userId: string, targetMonth?: string): EnhancedForecastResult | null {
    const key = this.buildKey(userId, 'forecast', targetMonth);
    const entry = this.forecastCache.get(key);

    if (!entry) {
      this.stats.misses++;
      return null;
    }

    // Check expiration
    if (new Date() > entry.expiresAt) {
      this.forecastCache.delete(key);
      this.stats.misses++;
      return null;
    }

    // Check version (invalidated if user data changed)
    const currentVersion = this.userVersions.get(userId) || 0;
    if (entry.version !== currentVersion) {
      this.forecastCache.delete(key);
      this.stats.misses++;
      return null;
    }

    this.stats.hits++;
    return entry.data;
  }

  /**
   * Cache forecast for user
   */
  setForecast(
    userId: string,
    forecast: EnhancedForecastResult,
    targetMonth?: string,
    ttlMs: number = DEFAULT_TTL_MS
  ): void {
    const key = this.buildKey(userId, 'forecast', targetMonth);
    
    // Evict if at capacity
    if (this.forecastCache.size >= MAX_CACHE_SIZE) {
      this.evictOldest(this.forecastCache);
    }

    const now = new Date();
    const version = this.userVersions.get(userId) || 0;

    this.forecastCache.set(key, {
      data: forecast,
      timestamp: now,
      expiresAt: new Date(now.getTime() + ttlMs),
      version,
    });
  }

  /**
   * Get cached analysis for user
   */
  getAnalysis(userId: string, targetMonth?: string): ForecastAnalysis | null {
    const key = this.buildKey(userId, 'analysis', targetMonth);
    const entry = this.analysisCache.get(key);

    if (!entry) {
      this.stats.misses++;
      return null;
    }

    if (new Date() > entry.expiresAt) {
      this.analysisCache.delete(key);
      this.stats.misses++;
      return null;
    }

    const currentVersion = this.userVersions.get(userId) || 0;
    if (entry.version !== currentVersion) {
      this.analysisCache.delete(key);
      this.stats.misses++;
      return null;
    }

    this.stats.hits++;
    return entry.data;
  }

  /**
   * Cache analysis for user
   */
  setAnalysis(
    userId: string,
    analysis: ForecastAnalysis,
    targetMonth?: string,
    ttlMs: number = DEFAULT_TTL_MS
  ): void {
    const key = this.buildKey(userId, 'analysis', targetMonth);
    
    if (this.analysisCache.size >= MAX_CACHE_SIZE) {
      this.evictOldest(this.analysisCache);
    }

    const now = new Date();
    const version = this.userVersions.get(userId) || 0;

    this.analysisCache.set(key, {
      data: analysis,
      timestamp: now,
      expiresAt: new Date(now.getTime() + ttlMs),
      version,
    });
  }

  /**
   * Invalidate all cached data for a user
   * Call this when user adds/updates/deletes transactions
   */
  invalidateUser(userId: string): void {
    // Increment version to invalidate all cached entries
    const currentVersion = this.userVersions.get(userId) || 0;
    this.userVersions.set(userId, currentVersion + 1);
    this.stats.invalidations++;

    // Optionally, proactively delete entries (saves memory)
    for (const [key] of this.forecastCache) {
      if (key.startsWith(`${userId}:`)) {
        this.forecastCache.delete(key);
      }
    }
    for (const [key] of this.analysisCache) {
      if (key.startsWith(`${userId}:`)) {
        this.analysisCache.delete(key);
      }
    }
  }

  /**
   * Invalidate forecast for specific month
   */
  invalidateMonth(userId: string, targetMonth?: string): void {
    const forecastKey = this.buildKey(userId, 'forecast', targetMonth);
    const analysisKey = this.buildKey(userId, 'analysis', targetMonth);
    
    this.forecastCache.delete(forecastKey);
    this.analysisCache.delete(analysisKey);
    this.stats.invalidations++;
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats & { forecastSize: number; analysisSize: number } {
    return {
      ...this.stats,
      forecastSize: this.forecastCache.size,
      analysisSize: this.analysisCache.size,
    };
  }

  /**
   * Clear all caches
   */
  clear(): void {
    this.forecastCache.clear();
    this.analysisCache.clear();
    this.userVersions.clear();
    this.stats = { hits: 0, misses: 0, invalidations: 0, evictions: 0 };
  }

  /**
   * Shutdown - cleanup resources
   */
  shutdown(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    this.clear();
  }

  // ==========================================================================
  // PRIVATE METHODS
  // ==========================================================================

  private buildKey(userId: string, type: string, targetMonth?: string): CacheKey {
    const month = targetMonth || this.getCurrentTargetMonth();
    return `${userId}:${type}:${month}`;
  }

  private getCurrentTargetMonth(): string {
    const now = new Date();
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    return `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, '0')}`;
  }

  private evictOldest<T>(cache: Map<CacheKey, CacheEntry<T>>): void {
    let oldestKey: CacheKey | null = null;
    let oldestTime: Date | null = null;

    for (const [key, entry] of cache) {
      if (!oldestTime || entry.timestamp < oldestTime) {
        oldestTime = entry.timestamp;
        oldestKey = key;
      }
    }

    if (oldestKey) {
      cache.delete(oldestKey);
      this.stats.evictions++;
    }
  }

  private startCleanupTimer(): void {
    this.cleanupTimer = setInterval(() => {
      this.cleanup();
    }, CLEANUP_INTERVAL_MS);
  }

  private cleanup(): void {
    const now = new Date();

    // Cleanup expired forecast entries
    for (const [key, entry] of this.forecastCache) {
      if (now > entry.expiresAt) {
        this.forecastCache.delete(key);
      }
    }

    // Cleanup expired analysis entries
    for (const [key, entry] of this.analysisCache) {
      if (now > entry.expiresAt) {
        this.analysisCache.delete(key);
      }
    }
  }
}

// =============================================================================
// SINGLETON INSTANCE
// =============================================================================

export const forecastCache = new ForecastCache();

// =============================================================================
// CACHE INVALIDATION HELPERS
// =============================================================================

/**
 * Helper to be called when user transactions change
 */
export function invalidateForecastCache(userId: string): void {
  forecastCache.invalidateUser(userId);
}

/**
 * Get cache decorator for forecast service methods
 */
export function withForecastCache<T>(
  _userId: string,
  _cacheKey: string,
  fetcher: () => Promise<T>,
  setter: (data: T) => void,
  getter: () => T | null
): Promise<T> {
  const cached = getter();
  if (cached) {
    return Promise.resolve(cached);
  }

  return fetcher().then(data => {
    setter(data);
    return data;
  });
}
