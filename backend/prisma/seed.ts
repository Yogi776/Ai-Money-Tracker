import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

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

// Merchant data for realistic transactions
const MERCHANTS = {
  'Food & Dining': ['Swiggy', 'Zomato', 'Dominos', 'McDonalds', 'Starbucks', 'Haldirams', 'Barbeque Nation', 'Big Bazaar', 'DMart', 'Reliance Fresh'],
  'Transport': ['Uber', 'Ola', 'Rapido', 'Delhi Metro', 'Indian Oil', 'HP Petrol', 'Bharat Petroleum', 'MakeMyTrip', 'RedBus'],
  'Shopping': ['Amazon', 'Flipkart', 'Myntra', 'Ajio', 'Nykaa', 'Reliance Digital', 'Croma', 'IKEA', 'H&M', 'Zara'],
  'Bills & Utilities': ['BSES Delhi', 'Tata Power', 'Airtel', 'Jio', 'Vi', 'Act Fibernet', 'Mahanagar Gas', 'BSNL'],
  'Entertainment': ['Netflix', 'Amazon Prime', 'Hotstar', 'Spotify', 'PVR Cinemas', 'INOX', 'BookMyShow', 'YouTube Premium'],
  'Healthcare': ['Apollo Pharmacy', '1mg', 'Pharmeasy', 'Apollo Hospital', 'Fortis', 'Max Healthcare', 'Dr Lal PathLabs'],
  'Education': ['Udemy', 'Coursera', 'Unacademy', 'BYJU\'s', 'Skillshare', 'LinkedIn Learning'],
  'Personal Care': ['Lakme Salon', 'Looks Salon', 'Urban Company', 'Nykaa', 'Bath & Body Works', 'Forest Essentials'],
};

const PAYMENT_METHODS = ['UPI', 'Credit Card', 'Debit Card', 'Cash', 'Net Banking'];

// Helper functions
function randomBetween(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomElement<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomDate(start: Date, end: Date): Date {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

interface Transaction {
  userId: string;
  type: 'expense' | 'income';
  amount: number;
  categoryId: string;
  merchant: string;
  notes: string;
  paymentMethod: string;
  occurredAt: Date;
  tags: string[];
}

async function generateTransactions(
  userId: string,
  categories: Map<string, string>,
  startDate: Date,
  endDate: Date
): Promise<Transaction[]> {
  const transactions: Transaction[] = [];
  const currentDate = new Date(startDate);
  
  // Base amounts for CONSISTENT spending patterns (key for high confidence)
  const BASE_AMOUNTS = {
    salary: 75000,
    food: 12000,        // Monthly food budget
    transport: 5000,    // Monthly transport budget
    bills: 4500,        // Monthly bills
    shopping: 6000,     // Monthly shopping
    entertainment: 2500, // Monthly entertainment
    healthcare: 1500,   // Monthly healthcare
    education: 1000,    // Monthly education
    personalCare: 1200, // Monthly personal care
  };
  
  // Seasonal multipliers for predictable patterns
  const SEASONAL_MULTIPLIERS: Record<number, number> = {
    0: 0.95,  // January - post holiday low
    1: 0.92,  // February - lowest
    2: 1.0,   // March - normal
    3: 1.0,   // April - normal
    4: 1.05,  // May - summer starts
    5: 1.1,   // June - summer peak
    6: 1.0,   // July - normal
    7: 1.0,   // August - normal
    8: 1.05,  // September - festival prep
    9: 1.15,  // October - Diwali
    10: 1.25, // November - peak festival
    11: 1.2,  // December - year end
  };
  
  const salaryIncreasePerYear = 0.08;
  
  while (currentDate <= endDate) {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month + 1, 0);
    const seasonalMultiplier = SEASONAL_MULTIPLIERS[month];
    
    // Calculate salary with annual increases
    const yearsFromStart = (currentDate.getTime() - startDate.getTime()) / (365 * 24 * 60 * 60 * 1000);
    const adjustedSalary = Math.round(BASE_AMOUNTS.salary * Math.pow(1 + salaryIncreasePerYear, Math.floor(yearsFromStart)));
    
    // Small variation factor (±5% for consistency)
    const smallVariation = () => 1 + (Math.random() * 0.1 - 0.05);
    
    // === INCOME (Very Consistent) ===
    
    // Monthly Salary - FIXED date (1st of month), small variation
    transactions.push({
      userId,
      type: 'income',
      amount: Math.round(adjustedSalary * smallVariation()),
      categoryId: categories.get('Salary')!,
      merchant: 'TechCorp Solutions',
      notes: 'Monthly salary',
      paymentMethod: 'Net Banking',
      occurredAt: new Date(year, month, 1),
      tags: ['salary', 'regular', 'recurring'],
    });
    
    // Freelance income (consistent monthly side income)
    if (month % 2 === 0) { // Every other month
      transactions.push({
        userId,
        type: 'income',
        amount: Math.round(randomBetween(18000, 22000) * smallVariation()),
        categoryId: categories.get('Freelance')!,
        merchant: randomElement(['Upwork Client', 'Direct Client']),
        notes: 'Freelance project',
        paymentMethod: 'Net Banking',
        occurredAt: new Date(year, month, 15),
        tags: ['freelance', 'side-income'],
      });
    }
    
    // Investment returns (quarterly - FIXED)
    if (month % 3 === 0) {
      transactions.push({
        userId,
        type: 'income',
        amount: Math.round(12000 * smallVariation()),
        categoryId: categories.get('Investment Returns')!,
        merchant: 'Zerodha',
        notes: 'Quarterly dividend',
        paymentMethod: 'Net Banking',
        occurredAt: new Date(year, month, 20),
        tags: ['investment', 'passive-income', 'quarterly'],
      });
    }
    
    // === EXPENSES (Consistent with seasonal patterns) ===
    
    // Food & Dining - CONSISTENT daily pattern
    const foodBudget = Math.round(BASE_AMOUNTS.food * seasonalMultiplier);
    const dailyFoodBudget = foodBudget / 30;
    
    // Regular groceries (4x per month - consistent)
    for (let week = 0; week < 4; week++) {
      transactions.push({
        userId,
        type: 'expense',
        amount: Math.round(2500 * smallVariation()),
        categoryId: categories.get('Food & Dining')!,
        merchant: randomElement(['DMart', 'Big Bazaar', 'Reliance Fresh']),
        notes: 'Weekly groceries',
        paymentMethod: 'UPI',
        occurredAt: new Date(year, month, 7 * week + randomBetween(1, 3)),
        tags: ['groceries', 'weekly', 'recurring'],
      });
    }
    
    // Daily meals/snacks (consistent count: 15 per month)
    for (let i = 0; i < 15; i++) {
      transactions.push({
        userId,
        type: 'expense',
        amount: Math.round(randomBetween(180, 320) * smallVariation()),
        categoryId: categories.get('Food & Dining')!,
        merchant: randomElement(MERCHANTS['Food & Dining']),
        notes: randomElement(['Lunch', 'Dinner', 'Coffee']),
        paymentMethod: randomElement(['UPI', 'Cash']),
        occurredAt: randomDate(monthStart, monthEnd),
        tags: ['food', 'daily'],
      });
    }
    
    // Transport - CONSISTENT commute pattern
    const transportBudget = Math.round(BASE_AMOUNTS.transport * seasonalMultiplier);
    
    // Daily commute (22 working days - consistent)
    for (let day = 0; day < 22; day++) {
      transactions.push({
        userId,
        type: 'expense',
        amount: Math.round(randomBetween(80, 150) * smallVariation()),
        categoryId: categories.get('Transport')!,
        merchant: randomElement(['Delhi Metro', 'Uber', 'Ola']),
        notes: 'Office commute',
        paymentMethod: 'UPI',
        occurredAt: new Date(year, month, Math.min(day + 1, 28)),
        tags: ['commute', 'daily', 'recurring'],
      });
    }
    
    // Monthly fuel (consistent)
    transactions.push({
      userId,
      type: 'expense',
      amount: Math.round(3000 * smallVariation()),
      categoryId: categories.get('Transport')!,
      merchant: randomElement(['Indian Oil', 'HP Petrol']),
      notes: 'Monthly fuel',
      paymentMethod: 'Credit Card',
      occurredAt: new Date(year, month, 15),
      tags: ['fuel', 'monthly', 'recurring'],
    });
    
    // Bills & Utilities - VERY CONSISTENT (same day, similar amounts)
    const billsData = [
      { name: 'Electricity bill', amount: 2200, day: 5, merchant: 'BSES Delhi' },
      { name: 'Internet bill', amount: 999, day: 7, merchant: 'Act Fibernet' },
      { name: 'Mobile recharge', amount: 599, day: 10, merchant: 'Airtel' },
      { name: 'Gas bill', amount: 700, day: 8, merchant: 'Mahanagar Gas' },
    ];
    
    for (const bill of billsData) {
      transactions.push({
        userId,
        type: 'expense',
        amount: Math.round(bill.amount * smallVariation()),
        categoryId: categories.get('Bills & Utilities')!,
        merchant: bill.merchant,
        notes: bill.name,
        paymentMethod: 'UPI',
        occurredAt: new Date(year, month, bill.day),
        tags: ['bills', 'monthly', 'recurring'],
      });
    }
    
    // Shopping - Consistent with seasonal variation
    const shoppingBudget = Math.round(BASE_AMOUNTS.shopping * seasonalMultiplier);
    const shoppingCount = month === 10 || month === 11 ? 5 : 3; // More in festive season
    
    for (let i = 0; i < shoppingCount; i++) {
      transactions.push({
        userId,
        type: 'expense',
        amount: Math.round((shoppingBudget / shoppingCount) * smallVariation()),
        categoryId: categories.get('Shopping')!,
        merchant: randomElement(MERCHANTS['Shopping']),
        notes: randomElement(['Clothes', 'Electronics', 'Home items']),
        paymentMethod: randomElement(['Credit Card', 'UPI']),
        occurredAt: randomDate(monthStart, monthEnd),
        tags: ['shopping'],
      });
    }
    
    // Entertainment - FIXED subscriptions + variable
    // Fixed subscriptions (same every month)
    const subscriptions = [
      { name: 'Netflix', amount: 649, day: 3 },
      { name: 'Spotify', amount: 119, day: 5 },
      { name: 'Amazon Prime', amount: 179, day: 1 },
    ];
    
    for (const sub of subscriptions) {
      transactions.push({
        userId,
        type: 'expense',
        amount: sub.amount,
        categoryId: categories.get('Entertainment')!,
        merchant: sub.name,
        notes: 'Monthly subscription',
        paymentMethod: 'Credit Card',
        occurredAt: new Date(year, month, sub.day),
        tags: ['subscription', 'entertainment', 'recurring'],
      });
    }
    
    // Weekend entertainment (consistent 4x per month)
    for (let week = 0; week < 4; week++) {
      transactions.push({
        userId,
        type: 'expense',
        amount: Math.round(randomBetween(400, 600) * smallVariation()),
        categoryId: categories.get('Entertainment')!,
        merchant: randomElement(['PVR Cinemas', 'BookMyShow', 'INOX']),
        notes: 'Weekend outing',
        paymentMethod: randomElement(PAYMENT_METHODS),
        occurredAt: new Date(year, month, 7 * week + randomBetween(5, 7)),
        tags: ['entertainment', 'weekend'],
      });
    }
    
    // Healthcare - Consistent monthly expense
    transactions.push({
      userId,
      type: 'expense',
      amount: Math.round(BASE_AMOUNTS.healthcare * smallVariation()),
      categoryId: categories.get('Healthcare')!,
      merchant: randomElement(['Apollo Pharmacy', '1mg', 'Pharmeasy']),
      notes: 'Monthly medicines & supplements',
      paymentMethod: 'UPI',
      occurredAt: new Date(year, month, 12),
      tags: ['health', 'monthly', 'recurring'],
    });
    
    // Education - Consistent monthly learning
    transactions.push({
      userId,
      type: 'expense',
      amount: Math.round(BASE_AMOUNTS.education * smallVariation()),
      categoryId: categories.get('Education')!,
      merchant: randomElement(['Udemy', 'Coursera', 'LinkedIn Learning']),
      notes: 'Online learning subscription',
      paymentMethod: 'Credit Card',
      occurredAt: new Date(year, month, 15),
      tags: ['education', 'learning', 'recurring'],
    });
    
    // Personal Care - Consistent monthly
    transactions.push({
      userId,
      type: 'expense',
      amount: Math.round(800 * smallVariation()),
      categoryId: categories.get('Personal Care')!,
      merchant: randomElement(['Looks Salon', 'Urban Company']),
      notes: 'Monthly grooming',
      paymentMethod: 'UPI',
      occurredAt: new Date(year, month, randomBetween(20, 25)),
      tags: ['personal-care', 'monthly'],
    });
    
    // Additional personal care
    transactions.push({
      userId,
      type: 'expense',
      amount: Math.round(400 * smallVariation()),
      categoryId: categories.get('Personal Care')!,
      merchant: randomElement(['Nykaa', 'Bath & Body Works']),
      notes: 'Personal care products',
      paymentMethod: 'UPI',
      occurredAt: randomDate(monthStart, monthEnd),
      tags: ['personal-care'],
    });
    
    // Move to next month
    currentDate.setMonth(currentDate.getMonth() + 1);
  }
  
  return transactions;
}

async function main() {
  console.log('🌱 Starting database seed...');

  // Create demo user
  const demoEmail = 'demo@moneytracker.com';
  const demoPassword = 'DemoPass123!';

  let user = await prisma.user.findUnique({
    where: { email: demoEmail },
  });

  if (user) {
    console.log('📌 Demo user exists, regenerating data for consistent patterns...');
    
    // Always regenerate for consistent data patterns
    console.log('🗑️  Clearing existing data...');
    await prisma.forecast.deleteMany({ where: { userId: user.id } });
    await prisma.transaction.deleteMany({ where: { userId: user.id } });
    await prisma.recurringRule.deleteMany({ where: { userId: user.id } });
    await prisma.categoryBudget.deleteMany({ where: { userId: user.id } });
    await prisma.userBadge.deleteMany({ where: { userId: user.id } });
    await prisma.userStreak.deleteMany({ where: { userId: user.id } });
  } else {
    const passwordHash = await bcrypt.hash(demoPassword, 12);
    user = await prisma.user.create({
      data: {
        email: demoEmail,
        passwordHash,
      },
    });
    console.log(`✅ Created demo user: ${demoEmail}`);
  }

  // Ensure categories exist
  const existingCategories = await prisma.category.findMany({
    where: { userId: user.id },
  });

  if (existingCategories.length === 0) {
    await prisma.category.createMany({
      data: DEFAULT_CATEGORIES.map((cat) => ({
        userId: user.id,
        name: cat.name,
        type: cat.type,
        isSystemDefault: true,
      })),
    });
    console.log(`✅ Created ${DEFAULT_CATEGORIES.length} default categories`);
  }

  // Get categories
  const categories = await prisma.category.findMany({
    where: { userId: user.id },
  });

  const categoryMap = new Map<string, string>();
  for (const cat of categories) {
    categoryMap.set(cat.name, cat.id);
  }

  // Generate 3 years of transactions
  const endDate = new Date();
  const startDate = new Date();
  startDate.setFullYear(startDate.getFullYear() - 3);

  console.log(`📊 Generating transactions from ${startDate.toISOString().slice(0, 10)} to ${endDate.toISOString().slice(0, 10)}...`);

  const transactions = await generateTransactions(user.id, categoryMap, startDate, endDate);

  // Insert in batches
  const batchSize = 100;
  let inserted = 0;
  
  for (let i = 0; i < transactions.length; i += batchSize) {
    const batch = transactions.slice(i, i + batchSize);
    await prisma.transaction.createMany({
      data: batch,
    });
    inserted += batch.length;
    console.log(`  📝 Inserted ${inserted}/${transactions.length} transactions...`);
  }

  console.log(`✅ Created ${transactions.length} transactions over 3 years`);
  
  // === CREATE RECURRING RULES ===
  console.log('\n📅 Creating recurring rules...');
  
  const today = new Date();
  const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1);
  
  const recurringRules = [
    {
      userId: user.id,
      name: 'Monthly Salary',
      type: 'income' as const,
      amount: 75000,
      categoryId: categoryMap.get('Salary')!,
      merchant: 'TechCorp Solutions',
      notes: 'Monthly salary credit',
      frequency: 'monthly' as const,
      dayOfMonth: 1,
      isActive: true,
      startDate: new Date(today.getFullYear() - 1, 0, 1),
      nextRunAt: new Date(nextMonth.getFullYear(), nextMonth.getMonth(), 1),
    },
    {
      userId: user.id,
      name: 'Netflix Subscription',
      type: 'expense' as const,
      amount: 649,
      categoryId: categoryMap.get('Entertainment')!,
      merchant: 'Netflix',
      notes: 'Monthly streaming subscription',
      frequency: 'monthly' as const,
      dayOfMonth: 3,
      isActive: true,
      startDate: new Date(today.getFullYear() - 1, 0, 3),
      nextRunAt: new Date(nextMonth.getFullYear(), nextMonth.getMonth(), 3),
    },
    {
      userId: user.id,
      name: 'Spotify Premium',
      type: 'expense' as const,
      amount: 119,
      categoryId: categoryMap.get('Entertainment')!,
      merchant: 'Spotify',
      notes: 'Music subscription',
      frequency: 'monthly' as const,
      dayOfMonth: 5,
      isActive: true,
      startDate: new Date(today.getFullYear() - 1, 0, 5),
      nextRunAt: new Date(nextMonth.getFullYear(), nextMonth.getMonth(), 5),
    },
    {
      userId: user.id,
      name: 'Internet Bill',
      type: 'expense' as const,
      amount: 999,
      categoryId: categoryMap.get('Bills & Utilities')!,
      merchant: 'Act Fibernet',
      notes: 'Monthly internet bill',
      frequency: 'monthly' as const,
      dayOfMonth: 7,
      isActive: true,
      startDate: new Date(today.getFullYear() - 1, 0, 7),
      nextRunAt: new Date(nextMonth.getFullYear(), nextMonth.getMonth(), 7),
    },
    {
      userId: user.id,
      name: 'Mobile Recharge',
      type: 'expense' as const,
      amount: 599,
      categoryId: categoryMap.get('Bills & Utilities')!,
      merchant: 'Airtel',
      notes: 'Monthly mobile plan',
      frequency: 'monthly' as const,
      dayOfMonth: 10,
      isActive: true,
      startDate: new Date(today.getFullYear() - 1, 0, 10),
      nextRunAt: new Date(nextMonth.getFullYear(), nextMonth.getMonth(), 10),
    },
    {
      userId: user.id,
      name: 'Electricity Bill',
      type: 'expense' as const,
      amount: 2200,
      categoryId: categoryMap.get('Bills & Utilities')!,
      merchant: 'BSES Delhi',
      notes: 'Monthly electricity bill',
      frequency: 'monthly' as const,
      dayOfMonth: 5,
      isActive: true,
      startDate: new Date(today.getFullYear() - 1, 0, 5),
      nextRunAt: new Date(nextMonth.getFullYear(), nextMonth.getMonth(), 5),
    },
    {
      userId: user.id,
      name: 'Gym Membership',
      type: 'expense' as const,
      amount: 1500,
      categoryId: categoryMap.get('Healthcare')!,
      merchant: 'Gold\'s Gym',
      notes: 'Monthly gym membership',
      frequency: 'monthly' as const,
      dayOfMonth: 1,
      isActive: true,
      startDate: new Date(today.getFullYear() - 1, 0, 1),
      nextRunAt: new Date(nextMonth.getFullYear(), nextMonth.getMonth(), 1),
    },
  ];

  for (const rule of recurringRules) {
    await prisma.recurringRule.create({ data: rule });
  }
  console.log(`✅ Created ${recurringRules.length} recurring rules`);

  // === CREATE BUDGETS ===
  console.log('\n💰 Creating category budgets...');
  
  const budgets = [
    { userId: user.id, categoryId: categoryMap.get('Food & Dining')!, amountLimit: 15000, period: 'monthly' as const },
    { userId: user.id, categoryId: categoryMap.get('Transport')!, amountLimit: 6000, period: 'monthly' as const },
    { userId: user.id, categoryId: categoryMap.get('Shopping')!, amountLimit: 8000, period: 'monthly' as const },
    { userId: user.id, categoryId: categoryMap.get('Entertainment')!, amountLimit: 3000, period: 'monthly' as const },
    { userId: user.id, categoryId: categoryMap.get('Bills & Utilities')!, amountLimit: 5000, period: 'monthly' as const },
    { userId: user.id, categoryId: categoryMap.get('Healthcare')!, amountLimit: 3000, period: 'monthly' as const },
    { userId: user.id, categoryId: categoryMap.get('Education')!, amountLimit: 2000, period: 'monthly' as const },
    { userId: user.id, categoryId: categoryMap.get('Personal Care')!, amountLimit: 2000, period: 'monthly' as const },
  ];

  for (const budget of budgets) {
    await prisma.categoryBudget.create({ data: budget });
  }
  console.log(`✅ Created ${budgets.length} category budgets`);

  // === CREATE STREAK DATA ===
  console.log('\n🔥 Creating streak data...');
  
  // Create a streak showing the user has been active for a week
  const streakData = {
    userId: user.id,
    currentStreak: 7,
    longestStreak: 14,
    lastActivityDate: new Date(),
    streakFreezeAvailable: 1,
    previousStreak: 14,
    restoredCount: 1,
  };
  
  await prisma.userStreak.create({ data: streakData });
  console.log('✅ Created user streak (7-day current streak)');

  // === SEED BADGES ===
  console.log('\n🏆 Seeding badges...');
  
  const existingBadges = await prisma.badge.findMany();
  if (existingBadges.length === 0) {
    const badges = [
      { code: 'FIRST_TRANSACTION', name: 'First Steps', description: 'Log your first transaction', icon: '🎯', requirement: { type: 'transactions', value: 1 } },
      { code: 'STREAK_3', name: 'Consistent Tracker', description: 'Maintain a 3-day streak', icon: '🔥', requirement: { type: 'streak', value: 3 } },
      { code: 'STREAK_7', name: 'Week Warrior', description: 'Maintain a 7-day streak', icon: '⚡', requirement: { type: 'streak', value: 7 } },
      { code: 'STREAK_30', name: 'Monthly Master', description: 'Maintain a 30-day streak', icon: '🏆', requirement: { type: 'streak', value: 30 } },
      { code: 'STREAK_100', name: 'Century Club', description: 'Maintain a 100-day streak', icon: '💎', requirement: { type: 'streak', value: 100 } },
      { code: 'TRANSACTIONS_10', name: 'Getting Started', description: 'Log 10 transactions', icon: '📝', requirement: { type: 'transactions', value: 10 } },
      { code: 'TRANSACTIONS_50', name: 'Regular Logger', description: 'Log 50 transactions', icon: '📊', requirement: { type: 'transactions', value: 50 } },
      { code: 'TRANSACTIONS_100', name: 'Dedicated Tracker', description: 'Log 100 transactions', icon: '🌟', requirement: { type: 'transactions', value: 100 } },
      { code: 'TRANSACTIONS_500', name: 'Power User', description: 'Log 500 transactions', icon: '🚀', requirement: { type: 'transactions', value: 500 } },
      { code: 'BUDGET_CREATED', name: 'Budget Planner', description: 'Create your first budget', icon: '💰', requirement: { type: 'budgets', value: 1 } },
      { code: 'UNDER_BUDGET', name: 'Budget Master', description: 'Stay under budget for a month', icon: '🎖️', requirement: { type: 'budget_streak', value: 1 } },
    ];

    for (const badge of badges) {
      await prisma.badge.create({ data: badge });
    }
    console.log(`✅ Created ${badges.length} badges`);
  } else {
    console.log('📌 Badges already exist, skipping...');
  }

  // Award some badges to demo user
  const allBadges = await prisma.badge.findMany();
  const badgesToAward = ['FIRST_TRANSACTION', 'STREAK_3', 'STREAK_7', 'TRANSACTIONS_10', 'TRANSACTIONS_50', 'TRANSACTIONS_100', 'TRANSACTIONS_500', 'BUDGET_CREATED'];
  
  for (const code of badgesToAward) {
    const badge = allBadges.find(b => b.code === code);
    if (badge) {
      await prisma.userBadge.create({
        data: {
          userId: user.id,
          badgeId: badge.id,
          earnedAt: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000), // Random time in last 30 days
        },
      });
    }
  }
  console.log(`✅ Awarded ${badgesToAward.length} badges to demo user`);

  // Summary
  const incomeCount = transactions.filter(t => t.type === 'income').length;
  const expenseCount = transactions.filter(t => t.type === 'expense').length;
  const totalIncome = transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
  
  console.log('\n📈 Data Summary:');
  console.log(`  💰 Income transactions: ${incomeCount} (₹${totalIncome.toLocaleString()})`);
  console.log(`  💸 Expense transactions: ${expenseCount} (₹${totalExpense.toLocaleString()})`);
  console.log(`  📊 Net savings: ₹${(totalIncome - totalExpense).toLocaleString()}`);
  console.log(`  📅 Recurring rules: ${recurringRules.length}`);
  console.log(`  💰 Budgets: ${budgets.length}`);
  console.log(`  🔥 Current streak: ${streakData.currentStreak} days`);
  console.log(`  🏆 Badges earned: ${badgesToAward.length}`);

  console.log('\n🎉 Seed completed successfully!');
  console.log(`\n📧 Demo login: ${demoEmail}`);
  console.log(`🔑 Demo password: ${demoPassword}`);
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
