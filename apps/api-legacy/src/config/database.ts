import { PrismaClient } from '@prisma/client';
import { env, isTest } from './env.js';
import { logger } from '../utils/logger.js';

// Extend PrismaClient to add RLS context setting
const prismaClientSingleton = () => {
  // Configure connection pool for Neon serverless (Singapore region)
  // connection_limit: Max connections in pool (keep low for free tier)
  // pool_timeout: Time to wait for connection (seconds)
  // connect_timeout: Connection timeout for serverless cold starts
  const connectionUrl = new URL(env.DATABASE_URL);
  connectionUrl.searchParams.set('connection_limit', String(env.DB_POOL_SIZE));
  connectionUrl.searchParams.set('pool_timeout', String(env.DB_POOL_TIMEOUT));
  connectionUrl.searchParams.set('connect_timeout', '15'); // Reduced for faster failures
  connectionUrl.searchParams.set('pgbouncer', 'true'); // Use Neon's connection pooler
  // Neon-specific optimizations
  connectionUrl.searchParams.set('statement_cache_size', '0'); // Disable for pgbouncer compatibility
  
  const prisma = new PrismaClient({
    log: isTest
      ? []
      : [
          { emit: 'event', level: 'query' },
          { emit: 'event', level: 'error' },
          { emit: 'event', level: 'warn' },
        ],
    datasources: {
      db: {
        url: connectionUrl.toString(),
      },
    },
  });

  // Log queries with performance tracking
  if (!isTest) {
    // Slow query threshold in milliseconds
    // Singapore region has ~100ms base latency, so set threshold higher
    const SLOW_QUERY_THRESHOLD = 250;
    
    prisma.$on('query' as never, (e: { query: string; duration: number }) => {
      // Clean up query for readable logs - remove escaped quotes and schema prefix
      const cleanQuery = e.query
        .replace(/\"public\"\./g, '')  // Remove schema prefix
        .replace(/\"/g, '');           // Remove remaining quotes
      
      // Log slow queries at warn level for visibility
      if (e.duration > SLOW_QUERY_THRESHOLD) {
        logger.warn(
          { query: cleanQuery.slice(0, 200), duration: e.duration, slow: true },
          `🐢 SLOW QUERY (${e.duration}ms)`
        );
      } else {
        logger.debug({ query: cleanQuery, duration: e.duration }, 'Database query');
      }
    });

    prisma.$on('error' as never, (e: { message: string }) => {
      logger.error({ error: e.message }, 'Database error');
    });
  }

  return prisma;
};

declare global {
  // eslint-disable-next-line no-var
  var prisma: ReturnType<typeof prismaClientSingleton> | undefined;
}

export const prisma = globalThis.prisma ?? prismaClientSingleton();

if (!isTest) {
  globalThis.prisma = prisma;
}

// Helper to set RLS context for a user
// Uses parameterized query to prevent SQL injection
export async function setRLSContext(userId: string): Promise<void> {
  await prisma.$executeRaw`SELECT set_current_user_id(${userId}::uuid)`;
}

// Helper to clear RLS context
export async function clearRLSContext(): Promise<void> {
  await prisma.$executeRaw`RESET app.current_user_id`;
}

// Transaction helper with RLS context
// Uses parameterized query to prevent SQL injection
export async function withRLSContext<T>(
  userId: string,
  fn: (tx: typeof prisma) => Promise<T>
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_current_user_id(${userId}::uuid)`;
    const result = await fn(tx as typeof prisma);
    return result;
  });
}

// Graceful shutdown
export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
  logger.info('Database disconnected');
}

// =============================================================================
// KEEP-ALIVE PING (Prevents Neon.tech cold starts)
// =============================================================================

let keepAliveInterval: NodeJS.Timeout | null = null;

/**
 * Start keep-alive pings to prevent Neon serverless database from suspending.
 * Neon free tier suspends after ~5 minutes of inactivity, causing 1-3 second cold starts.
 * This pings every 4 minutes to keep the connection warm.
 */
export function startKeepAlive(): void {
  if (keepAliveInterval || isTest) return;
  
  const KEEP_ALIVE_INTERVAL = 2 * 60 * 1000; // 2 minutes (more frequent to keep connection warm)
  
  logger.info('Starting database keep-alive ping (every 2 minutes)');
  
  keepAliveInterval = setInterval(async () => {
    try {
      const start = Date.now();
      await prisma.$queryRaw`SELECT 1`;
      const duration = Date.now() - start;
      logger.debug({ duration }, 'Database keep-alive ping');
      
      // Log warning if ping is slow (indicates cold start happened)
      if (duration > 500) {
        logger.warn({ duration }, '⚠️ Database ping slow - possible cold start detected');
      }
    } catch (error) {
      logger.error({ error }, 'Database keep-alive ping failed');
    }
  }, KEEP_ALIVE_INTERVAL);
  
  // Run initial ping immediately
  prisma.$queryRaw`SELECT 1`.catch((error) => {
    logger.error({ error }, 'Initial database ping failed');
  });
}

/**
 * Stop keep-alive pings (call during graceful shutdown)
 */
export function stopKeepAlive(): void {
  if (keepAliveInterval) {
    clearInterval(keepAliveInterval);
    keepAliveInterval = null;
    logger.info('Database keep-alive stopped');
  }
}
