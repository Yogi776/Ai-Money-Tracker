import { PrismaClient } from '@prisma/client';

const prismaClientSingleton = () => {
  const isTest = process.env.NODE_ENV === 'test';

  const prisma = new PrismaClient({
    log: isTest
      ? []
      : [
          { emit: 'event', level: 'query' },
          { emit: 'event', level: 'error' },
          { emit: 'event', level: 'warn' },
        ],
  });

  return prisma;
};

declare global {
  // eslint-disable-next-line no-var
  var __prisma: ReturnType<typeof prismaClientSingleton> | undefined;
}

export const prisma = globalThis.__prisma ?? prismaClientSingleton();

if (process.env.NODE_ENV !== 'test') {
  globalThis.__prisma = prisma;
}

// Helper to set RLS context for a user
export async function setRLSContext(userId: string): Promise<void> {
  await prisma.$executeRaw`SELECT set_current_user_id(${userId}::uuid)`;
}

// Helper to clear RLS context
export async function clearRLSContext(): Promise<void> {
  await prisma.$executeRaw`RESET app.current_user_id`;
}

// Transaction helper with RLS context
export async function withRLSContext<T>(
  userId: string,
  fn: (tx: typeof prisma) => Promise<T>,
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
}

export type { PrismaClient };
export { PrismaClient as PrismaClientClass } from '@prisma/client';
