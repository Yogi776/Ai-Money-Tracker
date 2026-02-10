/**
 * Load Test Seed Script
 * ---------------------------------------------------------------------------
 * Generates 100 users x 10,000 transactions each = 1,000,000 transactions.
 *
 * Usage:
 *   npx tsx scripts/seed-load-test.ts
 *
 * Requires DATABASE_URL environment variable pointing to PostgreSQL.
 * ---------------------------------------------------------------------------
 */

import { PrismaClient, TransactionType } from '@prisma/client';

// Append connection pool params if not present
const dbUrl = process.env.DATABASE_URL || '';
const pooledUrl = dbUrl.includes('connection_limit')
  ? dbUrl
  : `${dbUrl}${dbUrl.includes('?') ? '&' : '?'}connection_limit=20&pool_timeout=30`;

const prisma = new PrismaClient({
  log: ['warn', 'error'],
  datasources: { db: { url: pooledUrl } },
});

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const TOTAL_USERS = 100;
const TRANSACTIONS_PER_USER = 10_000;
const BATCH_SIZE = 1_000; // Prisma createMany batch size
const PARALLEL_USERS = 3; // Seed N users concurrently

// Pre-computed bcrypt hash for "LoadTest123!" (cost=10, via bcryptjs)
const PASSWORD_HASH =
  '$2b$10$X0AtDlJm3p3np3L9BSJD.edfIpzgDaySLp80hXOo9mqIIJ3hwWL76';

const DEFAULT_CATEGORIES = [
  { name: 'Food & Dining', type: 'expense' as const },
  { name: 'Transport', type: 'expense' as const },
  { name: 'Shopping', type: 'expense' as const },
  { name: 'Bills & Utilities', type: 'expense' as const },
  { name: 'Entertainment', type: 'expense' as const },
  { name: 'Healthcare', type: 'expense' as const },
  { name: 'Education', type: 'expense' as const },
  { name: 'Personal Care', type: 'expense' as const },
  { name: 'Other Expense', type: 'expense' as const },
  { name: 'Salary', type: 'income' as const },
  { name: 'Freelance', type: 'income' as const },
  { name: 'Investment Returns', type: 'income' as const },
  { name: 'Other Income', type: 'income' as const },
];

const MERCHANTS: Record<string, string[]> = {
  'Food & Dining': ['Swiggy', 'Zomato', 'Dominos', 'McDonalds', 'Starbucks', 'Haldirams', 'DMart', 'Reliance Fresh'],
  Transport: ['Uber', 'Ola', 'Rapido', 'Delhi Metro', 'Indian Oil', 'HP Petrol'],
  Shopping: ['Amazon', 'Flipkart', 'Myntra', 'Ajio', 'Nykaa', 'Reliance Digital', 'Croma'],
  'Bills & Utilities': ['BSES Delhi', 'Tata Power', 'Airtel', 'Jio', 'Act Fibernet'],
  Entertainment: ['Netflix', 'Amazon Prime', 'Hotstar', 'Spotify', 'PVR Cinemas', 'BookMyShow'],
  Healthcare: ['Apollo Pharmacy', '1mg', 'Pharmeasy', 'Apollo Hospital'],
  Education: ['Udemy', 'Coursera', 'Unacademy', 'LinkedIn Learning'],
  'Personal Care': ['Lakme Salon', 'Urban Company', 'Nykaa'],
};

const PAYMENT_METHODS = ['UPI', 'Credit Card', 'Debit Card', 'Cash', 'Net Banking'];
const TRANSACTION_MODES: ('online' | 'offline')[] = ['online', 'offline'];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function rand(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomDate(start: Date, end: Date): Date {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

function formatDuration(ms: number): string {
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return `${m}m ${s % 60}s`;
}

// ---------------------------------------------------------------------------
// Transaction generation (10,000 per user)
// ---------------------------------------------------------------------------

interface TxRow {
  userId: string;
  type: TransactionType;
  amount: number;
  currency: string;
  categoryId: string;
  merchant: string | null;
  notes: string | null;
  paymentMethod: string | null;
  transactionMode: 'online' | 'offline' | null;
  tags: string[];
  occurredAt: Date;
}

function generateTransactions(
  userId: string,
  categoryMap: Map<string, string>,
  count: number,
): TxRow[] {
  const txs: TxRow[] = [];
  const now = new Date();
  const threeYearsAgo = new Date(now);
  threeYearsAgo.setFullYear(now.getFullYear() - 3);

  // Expense categories with weights (probability of being picked)
  const expenseCategories = [
    { name: 'Food & Dining', weight: 30, amtMin: 100, amtMax: 3500 },
    { name: 'Transport', weight: 20, amtMin: 50, amtMax: 3000 },
    { name: 'Shopping', weight: 12, amtMin: 500, amtMax: 8000 },
    { name: 'Bills & Utilities', weight: 10, amtMin: 300, amtMax: 5000 },
    { name: 'Entertainment', weight: 10, amtMin: 100, amtMax: 2000 },
    { name: 'Healthcare', weight: 8, amtMin: 200, amtMax: 5000 },
    { name: 'Education', weight: 5, amtMin: 500, amtMax: 3000 },
    { name: 'Personal Care', weight: 5, amtMin: 200, amtMax: 2000 },
  ];

  const incomeCategories = [
    { name: 'Salary', weight: 60, amtMin: 50000, amtMax: 120000 },
    { name: 'Freelance', weight: 25, amtMin: 5000, amtMax: 30000 },
    { name: 'Investment Returns', weight: 15, amtMin: 2000, amtMax: 15000 },
  ];

  // Build weighted picker
  const totalExpWeight = expenseCategories.reduce((s, c) => s + c.weight, 0);
  const totalIncWeight = incomeCategories.reduce((s, c) => s + c.weight, 0);

  function pickWeighted<T extends { weight: number }>(items: T[], totalW: number): T {
    let r = Math.random() * totalW;
    for (const item of items) {
      r -= item.weight;
      if (r <= 0) return item;
    }
    return items[items.length - 1];
  }

  for (let i = 0; i < count; i++) {
    // ~85% expenses, ~15% income
    const isExpense = Math.random() < 0.85;

    if (isExpense) {
      const cat = pickWeighted(expenseCategories, totalExpWeight);
      const catId = categoryMap.get(cat.name);
      if (!catId) continue;
      const merchants = MERCHANTS[cat.name] || ['Unknown'];

      txs.push({
        userId,
        type: 'expense' as TransactionType,
        amount: rand(cat.amtMin, cat.amtMax),
        currency: 'INR',
        categoryId: catId,
        merchant: pick(merchants),
        notes: pick([null, 'Regular purchase', 'Monthly', 'Weekend', 'Urgent', 'Planned']),
        paymentMethod: pick(PAYMENT_METHODS),
        transactionMode: pick(TRANSACTION_MODES),
        tags: Math.random() < 0.3 ? [pick(['recurring', 'essentials', 'luxury', 'daily'])] : [],
        occurredAt: randomDate(threeYearsAgo, now),
      });
    } else {
      const cat = pickWeighted(incomeCategories, totalIncWeight);
      const catId = categoryMap.get(cat.name);
      if (!catId) continue;

      txs.push({
        userId,
        type: 'income' as TransactionType,
        amount: rand(cat.amtMin, cat.amtMax),
        currency: 'INR',
        categoryId: catId,
        merchant: pick(['TechCorp Solutions', 'Upwork Client', 'Direct Client', 'Zerodha', 'Groww']),
        notes: pick([null, 'Monthly salary', 'Freelance project', 'Dividend', 'Interest']),
        paymentMethod: 'Net Banking',
        transactionMode: 'online',
        tags: Math.random() < 0.3 ? [pick(['salary', 'freelance', 'investment', 'passive-income'])] : [],
        occurredAt: randomDate(threeYearsAgo, now),
      });
    }
  }

  return txs;
}

// ---------------------------------------------------------------------------
// Seed a single user
// ---------------------------------------------------------------------------

async function seedUser(index: number): Promise<{ userId: string; txCount: number }> {
  const email = `loadtest-${String(index).padStart(3, '0')}@test.com`;

  // Upsert user
  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      passwordHash: PASSWORD_HASH,
    },
  });

  // Ensure categories
  const existing = await prisma.category.findMany({ where: { userId: user.id } });
  if (existing.length === 0) {
    await prisma.category.createMany({
      data: DEFAULT_CATEGORIES.map((c) => ({
        userId: user.id,
        name: c.name,
        type: c.type as TransactionType,
        isSystemDefault: true,
      })),
    });
  }

  const categories = await prisma.category.findMany({ where: { userId: user.id } });
  const catMap = new Map<string, string>();
  for (const c of categories) catMap.set(c.name, c.id);

  // Clear old load-test transactions for idempotency
  // Delete in chunks to avoid long-running transactions
  let deleted = 0;
  do {
    const result = await prisma.$executeRawUnsafe(
      `DELETE FROM transactions WHERE user_id = $1::uuid AND ctid IN (SELECT ctid FROM transactions WHERE user_id = $1::uuid LIMIT 5000)`,
      user.id,
    );
    deleted = result;
  } while (deleted > 0);

  // Generate transactions
  const txs = generateTransactions(user.id, catMap, TRANSACTIONS_PER_USER);

  // Insert in batches with retry
  for (let i = 0; i < txs.length; i += BATCH_SIZE) {
    const batch = txs.slice(i, i + BATCH_SIZE);
    let retries = 3;
    while (retries > 0) {
      try {
        await prisma.transaction.createMany({
          data: batch.map((t) => ({
            userId: t.userId,
            type: t.type,
            amount: t.amount,
            currency: t.currency,
            categoryId: t.categoryId,
            merchant: t.merchant,
            notes: t.notes,
            paymentMethod: t.paymentMethod,
            transactionMode: t.transactionMode,
            tags: t.tags,
            occurredAt: t.occurredAt,
          })),
        });
        break;
      } catch (err) {
        retries--;
        if (retries === 0) throw err;
        // Wait before retry
        await new Promise((r) => setTimeout(r, 2000));
      }
    }
  }

  return { userId: user.id, txCount: txs.length };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  console.log('='.repeat(70));
  console.log('  LOAD TEST SEED');
  console.log(`  ${TOTAL_USERS} users x ${TRANSACTIONS_PER_USER.toLocaleString()} transactions = ${(TOTAL_USERS * TRANSACTIONS_PER_USER).toLocaleString()} total`);
  console.log('='.repeat(70));

  const globalStart = Date.now();
  let completedUsers = 0;

  // Process users in parallel batches
  for (let batch = 0; batch < TOTAL_USERS; batch += PARALLEL_USERS) {
    const batchStart = Date.now();
    const batchEnd = Math.min(batch + PARALLEL_USERS, TOTAL_USERS);
    const promises: Promise<{ userId: string; txCount: number }>[] = [];

    for (let i = batch; i < batchEnd; i++) {
      promises.push(seedUser(i));
    }

    const results = await Promise.all(promises);
    completedUsers += results.length;

    const elapsed = Date.now() - globalStart;
    const perUser = elapsed / completedUsers;
    const remaining = (TOTAL_USERS - completedUsers) * perUser;

    console.log(
      `  [${completedUsers}/${TOTAL_USERS}] ` +
        `Users ${batch}-${batchEnd - 1} seeded (${formatDuration(Date.now() - batchStart)}) | ` +
        `Elapsed: ${formatDuration(elapsed)} | ETA: ${formatDuration(remaining)}`,
    );
  }

  // Print summary
  const totalElapsed = Date.now() - globalStart;
  const totalTx = TOTAL_USERS * TRANSACTIONS_PER_USER;

  console.log('');
  console.log('='.repeat(70));
  console.log('  SEED COMPLETE');
  console.log(`  Users:        ${TOTAL_USERS}`);
  console.log(`  Transactions: ${totalTx.toLocaleString()}`);
  console.log(`  Time:         ${formatDuration(totalElapsed)}`);
  console.log(`  Throughput:   ${Math.round(totalTx / (totalElapsed / 1000)).toLocaleString()} tx/sec`);
  console.log('');
  console.log('  Test credentials:');
  console.log('    Email pattern: loadtest-000@test.com ... loadtest-099@test.com');
  console.log('    Password:      LoadTest123!');
  console.log('='.repeat(70));
}

main()
  .catch((e) => {
    console.error('SEED FAILED:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
