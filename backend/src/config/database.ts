import { PrismaClient } from '@prisma/client';
import { env, isTest } from './env.js';
import { logger } from '../utils/logger.js';

// Extend PrismaClient to add RLS context setting
const prismaClientSingleton = () => {
  // Configure connection pool for Neon serverless
  // connection_limit: Max connections in pool (keep low for free tier)
  // pool_timeout: Time to wait for connection (seconds)
  // connect_timeout: Connection timeout for serverless cold starts
  const connectionUrl = new URL(env.DATABASE_URL);
  connectionUrl.searchParams.set('connection_limit', String(env.DB_POOL_SIZE));
  connectionUrl.searchParams.set('pool_timeout', String(env.DB_POOL_TIMEOUT));
  connectionUrl.searchParams.set('connect_timeout', '30'); // Handle cold starts
  connectionUrl.searchParams.set('pgbouncer', 'true'); // Use Neon's connection pooler
  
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

  // Log queries in development
  if (!isTest) {
    prisma.$on('query' as never, (e: { query: string; duration: number }) => {
      // Clean up query for readable logs - remove escaped quotes and schema prefix
      const cleanQuery = e.query
        .replace(/\"public\"\./g, '')  // Remove schema prefix
        .replace(/\"/g, '');           // Remove remaining quotes
      logger.debug({ query: cleanQuery, duration: e.duration }, 'Database query');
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
