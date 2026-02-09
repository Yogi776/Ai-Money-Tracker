import { PrismaClient } from '@prisma/client';

// Set test environment variables before importing modules
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-minimum-32-characters-long';
process.env.JWT_EXPIRES_IN = '1h';
process.env.DATABASE_URL = 'postgresql://moneytracker_test:moneytracker_test_secret@localhost:5433/moneytracker_test?schema=public';
process.env.CORS_ORIGIN = 'http://localhost:3000';
process.env.PORT = '4001';

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL,
    },
  },
});

// Clear database before each test file
beforeAll(async () => {
  await cleanDatabase();
});

// Clear database after each test file
afterAll(async () => {
  await prisma.$disconnect();
});

export async function cleanDatabase(): Promise<void> {
  const tablenames = await prisma.$queryRaw<
    Array<{ tablename: string }>
  >`SELECT tablename FROM pg_tables WHERE schemaname='public'`;

  const tables = tablenames
    .map(({ tablename }) => tablename)
    .filter((name) => name !== '_prisma_migrations')
    .map((name) => `"public"."${name}"`)
    .join(', ');

  if (tables.length > 0) {
    try {
      await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${tables} CASCADE;`);
    } catch {
      // Tables might not exist yet
    }
  }
}

export { prisma };
