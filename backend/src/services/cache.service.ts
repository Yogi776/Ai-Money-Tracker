import { createClient, RedisClientType } from 'redis';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { CACHE_TTL } from '../config/constants.js';

/**
 * Redis-based caching service with automatic fallback
 * Provides get/set operations with TTL and key prefixing
 */
class CacheService {
  private redisClient: RedisClientType | null = null;
  private isConnected = false;
  private readonly keyPrefix = 'mt:'; // Money Tracker prefix

  async initialize(): Promise<void> {
    if (!env.REDIS_URL) {
      logger.info('Redis URL not configured, caching disabled');
      return;
    }

    try {
      this.redisClient = createClient({
        url: env.REDIS_URL,
        socket: {
          reconnectStrategy: (retries: number) => {
            if (retries > 5) {
              logger.warn('Redis max reconnect attempts reached, giving up');
              return false; // Stop reconnecting
            }
            return Math.min(retries * 500, 3000); // Exponential backoff, max 3s
          },
          connectTimeout: 10000, // 10 second connection timeout
        },
      });

      this.redisClient.on('error', (err) => {
        if (this.isConnected) {
          logger.error({ error: err.message }, 'Redis cache client error');
        }
        this.isConnected = false;
      });

      this.redisClient.on('connect', () => {
        logger.info('Redis cache connected');
        this.isConnected = true;
      });

      this.redisClient.on('reconnecting', () => {
        logger.info('Redis cache reconnecting');
      });

      await this.redisClient.connect();
    } catch (error) {
      logger.warn({ error }, 'Failed to connect to Redis cache, running without cache');
      // Ensure client is fully cleaned up on connection failure
      try {
        if (this.redisClient) {
          await this.redisClient.disconnect();
        }
      } catch {
        // Ignore disconnect errors
      }
      this.redisClient = null;
      this.isConnected = false;
    }
  }

  /**
   * Get or set a cached value
   * If the value exists in cache, return it
   * Otherwise, execute the function and cache the result
   * @param key - Cache key
   * @param fn - Function to execute if cache miss
   * @param ttlSeconds - Time to live in seconds (default: 300)
   */
  async getOrSet<T>(
    key: string,
    fn: () => Promise<T>,
    ttlSeconds: number = 300
  ): Promise<T> {
    const prefixedKey = this.keyPrefix + key;

    // Try to get from cache
    if (this.isConnected && this.redisClient) {
      try {
        const cached = await this.redisClient.get(prefixedKey);
        if (cached) {
          logger.debug({ key: prefixedKey }, 'Cache hit');
          return JSON.parse(cached) as T;
        }
        logger.debug({ key: prefixedKey }, 'Cache miss');
      } catch (error) {
        logger.warn({ error, key: prefixedKey }, 'Cache get failed');
      }
    }

    // Execute the function
    const result = await fn();

    // Cache the result
    if (this.isConnected && this.redisClient) {
      try {
        await this.redisClient.setEx(
          prefixedKey,
          ttlSeconds,
          JSON.stringify(result)
        );
        logger.debug({ key: prefixedKey, ttl: ttlSeconds }, 'Cache set');
      } catch (error) {
        logger.warn({ error, key: prefixedKey }, 'Cache set failed');
      }
    }

    return result;
  }

  /**
   * Get a value from cache
   */
  async get<T>(key: string): Promise<T | null> {
    if (!this.isConnected || !this.redisClient) {
      return null;
    }

    const prefixedKey = this.keyPrefix + key;

    try {
      const cached = await this.redisClient.get(prefixedKey);
      if (cached) {
        return JSON.parse(cached) as T;
      }
    } catch (error) {
      logger.warn({ error, key: prefixedKey }, 'Cache get failed');
    }

    return null;
  }

  /**
   * Set a value in cache
   */
  async set<T>(key: string, value: T, ttlSeconds: number = CACHE_TTL.MEDIUM): Promise<void> {
    if (!this.isConnected || !this.redisClient) {
      return;
    }

    const prefixedKey = this.keyPrefix + key;

    try {
      await this.redisClient.setEx(prefixedKey, ttlSeconds, JSON.stringify(value));
    } catch (error) {
      logger.warn({ error, key: prefixedKey }, 'Cache set failed');
    }
  }

  /**
   * Delete a key from cache
   */
  async delete(key: string): Promise<void> {
    if (!this.isConnected || !this.redisClient) {
      return;
    }

    const prefixedKey = this.keyPrefix + key;

    try {
      await this.redisClient.del(prefixedKey);
      logger.debug({ key: prefixedKey }, 'Cache deleted');
    } catch (error) {
      logger.warn({ error, key: prefixedKey }, 'Cache delete failed');
    }
  }

  /**
   * Delete all keys matching a pattern
   * Uses SCAN instead of KEYS to avoid blocking Redis in production
   */
  async deletePattern(pattern: string): Promise<void> {
    if (!this.isConnected || !this.redisClient) {
      return;
    }

    const prefixedPattern = this.keyPrefix + pattern;

    try {
      // Use SCAN iterator instead of KEYS to avoid blocking Redis
      let deletedCount = 0;
      const keysToDelete: string[] = [];
      
      for await (const key of this.redisClient.scanIterator({ MATCH: prefixedPattern, COUNT: 100 })) {
        keysToDelete.push(key);
        // Delete in batches of 100 to avoid memory issues
        if (keysToDelete.length >= 100) {
          await this.redisClient.del(keysToDelete);
          deletedCount += keysToDelete.length;
          keysToDelete.length = 0;
        }
      }
      
      // Delete remaining keys
      if (keysToDelete.length > 0) {
        await this.redisClient.del(keysToDelete);
        deletedCount += keysToDelete.length;
      }
      
      if (deletedCount > 0) {
        logger.debug({ pattern: prefixedPattern, count: deletedCount }, 'Cache pattern deleted');
      }
    } catch (error) {
      logger.warn({ error, pattern: prefixedPattern }, 'Cache pattern delete failed');
    }
  }

  /**
   * Invalidate user-specific cache
   */
  async invalidateUser(userId: string): Promise<void> {
    await this.deletePattern(`user:${userId}:*`);
  }

  /**
   * Generate cache key for analytics
   */
  analyticsKey(userId: string, type: string, params: Record<string, unknown>): string {
    const sortedParams = Object.keys(params)
      .sort()
      .map((k) => `${k}=${params[k]}`)
      .join('&');
    return `user:${userId}:analytics:${type}:${sortedParams}`;
  }

  /**
   * Check if cache is available
   */
  isAvailable(): boolean {
    return this.isConnected && this.redisClient !== null;
  }

  /**
   * Graceful shutdown
   */
  async disconnect(): Promise<void> {
    if (this.redisClient && this.isConnected) {
      await this.redisClient.quit();
      logger.info('Cache service disconnected');
    }
  }
}

// Export singleton instance
export const cacheService = new CacheService();
