import { execSync } from 'child_process';

export default async function globalSetup(): Promise<void> {
  // Set test environment
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-secret-key-minimum-32-characters-long';
  process.env.JWT_EXPIRES_IN = '1h';
  process.env.DATABASE_URL = 'postgresql://moneytracker_test:moneytracker_test_secret@localhost:5433/moneytracker_test?schema=public';
  process.env.CORS_ORIGIN = 'http://localhost:3000';
  process.env.PORT = '4001';

  console.log('\n🔧 Setting up test database...');

  try {
    // Run Prisma migrations for test database
    execSync('npx prisma migrate deploy', {
      stdio: 'pipe',
      env: {
        ...process.env,
        DATABASE_URL: process.env.DATABASE_URL,
      },
    });
    console.log('✅ Test database migrations applied');

    // Setup RLS policies
    execSync('npx prisma db execute --file ../infra/init.sql', {
      stdio: 'pipe',
      env: {
        ...process.env,
        DATABASE_URL: process.env.DATABASE_URL,
      },
    });
    console.log('✅ RLS policies applied');
  } catch (error) {
    console.error('⚠️ Database setup warning:', (error as Error).message);
    // Continue anyway - database might already be set up
  }
}
