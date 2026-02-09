import type { PrismaClient } from '@money-tracker/db';

/**
 * Clean all tables in the database (for test isolation).
 * Truncates in dependency order to avoid FK constraint violations.
 */
export async function cleanDatabase(prisma: PrismaClient): Promise<void> {
  const tablenames = await prisma.$queryRaw<
    Array<{ tablename: string }>
  >`SELECT tablename FROM pg_tables WHERE schemaname = 'public'`;

  const tables = tablenames
    .map(({ tablename }) => tablename)
    .filter((name) => name !== '_prisma_migrations');

  for (const table of tables) {
    await prisma.$executeRawUnsafe(`TRUNCATE TABLE "${table}" CASCADE;`);
  }
}

/**
 * Reset sequences after truncation (for deterministic IDs in tests).
 */
export async function resetSequences(prisma: PrismaClient): Promise<void> {
  const sequences = await prisma.$queryRaw<
    Array<{ sequence_name: string }>
  >`SELECT sequence_name FROM information_schema.sequences WHERE sequence_schema = 'public'`;

  for (const { sequence_name } of sequences) {
    await prisma.$executeRawUnsafe(
      `ALTER SEQUENCE "${sequence_name}" RESTART WITH 1;`,
    );
  }
}
