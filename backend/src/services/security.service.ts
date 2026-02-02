import { createClient, RedisClientType } from 'redis';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

// Constants for account lockout
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes
const ATTEMPT_WINDOW_MS = 60 * 60 * 1000; // 1 hour window for attempts

// In-memory store as fallback when Redis is not available
interface LoginAttempt {
  count: number;
  firstAttemptAt: number;
  lockedUntil: number | null;
}

class SecurityService {
  private redisClient: RedisClientType | null = null;
  private inMemoryStore: Map<string, LoginAttempt> = new Map();
  private isRedisConnected = false;

  async initialize(): Promise<void> {
    if (env.REDIS_URL) {
      try {
        this.redisClient = createClient({ url: env.REDIS_URL });
        
        this.redisClient.on('error', (err) => {
          // Suppress repeated error logs
          if (this.isRedisConnected) {
            logger.error({ error: err.message }, 'Redis client error');
          }
          this.isRedisConnected = false;
        });

        this.redisClient.on('connect', () => {
          logger.info('Redis connected for security service');
          this.isRedisConnected = true;
        });

        // Add timeout for Redis connection (5 seconds)
        const connectPromise = this.redisClient.connect();
        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Redis connection timeout')), 5000)
        );

        await Promise.race([connectPromise, timeoutPromise]);
      } catch (error) {
        logger.warn('Redis not available, using in-memory store for login attempts');
        this.redisClient = null;
        this.isRedisConnected = false;
      }
    } else {
      logger.info('Redis URL not configured, using in-memory store for login attempts');
    }
  }

  // Check if account is locked
  async isAccountLocked(email: string): Promise<{ locked: boolean; remainingMs?: number }> {
    const key = this.getKey(email);
    const attempt = await this.getAttempt(key);

    if (!attempt || !attempt.lockedUntil) {
      return { locked: false };
    }

    const now = Date.now();
    if (attempt.lockedUntil > now) {
      const remainingMs = attempt.lockedUntil - now;
      return { locked: true, remainingMs };
    }

    // Lock has expired, clear it
    await this.clearAttempts(key);
    return { locked: false };
  }

  // Record a failed login attempt
  async recordFailedAttempt(email: string, ip?: string): Promise<{ locked: boolean; attemptsRemaining: number }> {
    const key = this.getKey(email);
    const now = Date.now();
    let attempt = await this.getAttempt(key);

    if (!attempt) {
      attempt = { count: 0, firstAttemptAt: now, lockedUntil: null };
    }

    // Reset if outside the attempt window
    if (now - attempt.firstAttemptAt > ATTEMPT_WINDOW_MS) {
      attempt = { count: 0, firstAttemptAt: now, lockedUntil: null };
    }

    attempt.count++;

    // Check if we should lock the account
    if (attempt.count >= MAX_FAILED_ATTEMPTS) {
      attempt.lockedUntil = now + LOCKOUT_DURATION_MS;
      await this.setAttempt(key, attempt);
      
      this.logSecurityEvent('account_locked', {
        email,
        ip,
        failedAttempts: attempt.count,
        lockedUntilMs: LOCKOUT_DURATION_MS,
      });

      return { locked: true, attemptsRemaining: 0 };
    }

    await this.setAttempt(key, attempt);
    
    this.logSecurityEvent('failed_login', {
      email,
      ip,
      attemptNumber: attempt.count,
    });

    return { locked: false, attemptsRemaining: MAX_FAILED_ATTEMPTS - attempt.count };
  }

  // Clear attempts on successful login
  async clearAttempts(emailOrKey: string): Promise<void> {
    const key = emailOrKey.startsWith('login_attempt:') ? emailOrKey : this.getKey(emailOrKey);
    
    if (this.isRedisConnected && this.redisClient) {
      try {
        await this.redisClient.del(key);
      } catch (error) {
        logger.warn({ error, key }, 'Redis del failed, falling back to in-memory store');
        this.inMemoryStore.delete(key);
      }
    } else {
      this.inMemoryStore.delete(key);
    }
  }

  // Record successful login
  async recordSuccessfulLogin(email: string, ip?: string): Promise<void> {
    await this.clearAttempts(email);
    
    this.logSecurityEvent('successful_login', {
      email,
      ip,
    });
  }

  // Log security events
  logSecurityEvent(
    event: 'failed_login' | 'successful_login' | 'account_locked' | 'password_changed' | 'password_reset_requested' | 'password_reset_completed',
    data: Record<string, unknown>
  ): void {
    const logData = {
      securityEvent: event,
      timestamp: new Date().toISOString(),
      ...data,
    };

    switch (event) {
      case 'account_locked':
        logger.warn(logData, `Security: Account locked - ${data.email}`);
        break;
      case 'failed_login':
        logger.info(logData, `Security: Failed login attempt - ${data.email}`);
        break;
      case 'successful_login':
        logger.info(logData, `Security: Successful login - ${data.email}`);
        break;
      case 'password_changed':
        logger.info(logData, `Security: Password changed - ${data.email}`);
        break;
      case 'password_reset_requested':
        logger.info(logData, `Security: Password reset requested - ${data.email}`);
        break;
      case 'password_reset_completed':
        logger.info(logData, `Security: Password reset completed - ${data.email}`);
        break;
      default:
        logger.info(logData, 'Security event');
    }
  }

  // Private helpers
  private getKey(email: string): string {
    return `login_attempt:${email.toLowerCase()}`;
  }

  private async getAttempt(key: string): Promise<LoginAttempt | null> {
    if (this.isRedisConnected && this.redisClient) {
      try {
        const data = await this.redisClient.get(key);
        if (data) {
          try {
            return JSON.parse(data);
          } catch (parseError) {
            logger.warn({ parseError, key }, 'Failed to parse Redis data, clearing key');
            await this.redisClient.del(key);
            return null;
          }
        }
        return null;
      } catch (error) {
        logger.warn({ error, key }, 'Redis get failed, falling back to in-memory store');
        return this.inMemoryStore.get(key) || null;
      }
    }
    return this.inMemoryStore.get(key) || null;
  }

  private async setAttempt(key: string, attempt: LoginAttempt): Promise<void> {
    if (this.isRedisConnected && this.redisClient) {
      try {
        // Set with TTL of attempt window + lockout duration
        const ttlSeconds = Math.ceil((ATTEMPT_WINDOW_MS + LOCKOUT_DURATION_MS) / 1000);
        await this.redisClient.setEx(key, ttlSeconds, JSON.stringify(attempt));
      } catch (error) {
        logger.warn({ error, key }, 'Redis setEx failed, falling back to in-memory store');
        this.inMemoryStore.set(key, attempt);
      }
    } else {
      this.inMemoryStore.set(key, attempt);
      
      // Clean up old entries periodically (every 100 operations)
      if (this.inMemoryStore.size > 100) {
        this.cleanupInMemoryStore();
      }
    }
  }

  private cleanupInMemoryStore(): void {
    const now = Date.now();
    const maxAge = ATTEMPT_WINDOW_MS + LOCKOUT_DURATION_MS;

    for (const [key, attempt] of this.inMemoryStore.entries()) {
      if (now - attempt.firstAttemptAt > maxAge) {
        this.inMemoryStore.delete(key);
      }
    }
  }

  // Graceful shutdown
  async disconnect(): Promise<void> {
    if (this.redisClient && this.isRedisConnected) {
      await this.redisClient.quit();
      logger.info('Security service Redis disconnected');
    }
  }
}

// Export singleton instance
export const securityService = new SecurityService();
