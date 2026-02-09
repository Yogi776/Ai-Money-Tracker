"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const bcrypt_1 = __importDefault(require("bcrypt"));
const prisma = new client_1.PrismaClient();
const DEFAULT_CATEGORIES = [
    { name: 'Food & Dining', type: 'expense' },
    { name: 'Transport', type: 'expense' },
    { name: 'Shopping', type: 'expense' },
    { name: 'Bills & Utilities', type: 'expense' },
    { name: 'Entertainment', type: 'expense' },
    { name: 'Healthcare', type: 'expense' },
    { name: 'Education', type: 'expense' },
    { name: 'Personal Care', type: 'expense' },
    { name: 'Other Expense', type: 'expense' },
    { name: 'Salary', type: 'income' },
    { name: 'Freelance', type: 'income' },
    { name: 'Investment Returns', type: 'income' },
    { name: 'Other Income', type: 'income' },
];
async function main() {
    console.log('🌱 Starting database seed...');
    // Create demo user
    const demoEmail = 'demo@moneytracker.com';
    const demoPassword = 'DemoPass123!';
    const existingUser = await prisma.user.findUnique({
        where: { email: demoEmail },
    });
    if (existingUser) {
        console.log('📌 Demo user already exists, skipping...');
        return;
    }
    const passwordHash = await bcrypt_1.default.hash(demoPassword, 12);
    const user = await prisma.user.create({
        data: {
            email: demoEmail,
            passwordHash,
        },
    });
    console.log(`✅ Created demo user: ${demoEmail}`);
    // Create categories for demo user
    await prisma.category.createMany({
        data: DEFAULT_CATEGORIES.map((cat) => ({
            userId: user.id,
            name: cat.name,
            type: cat.type,
            isSystemDefault: true,
        })),
    });
    console.log(`✅ Created ${DEFAULT_CATEGORIES.length} default categories`);
    // Create some sample transactions
    const categories = await prisma.category.findMany({
        where: { userId: user.id },
    });
    const foodCategory = categories.find((c) => c.name === 'Food & Dining');
    const transportCategory = categories.find((c) => c.name === 'Transport');
    const salaryCategory = categories.find((c) => c.name === 'Salary');
    const shoppingCategory = categories.find((c) => c.name === 'Shopping');
    if (foodCategory && transportCategory && salaryCategory && shoppingCategory) {
        const now = new Date();
        const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const twoMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 2, 1);
        const sampleTransactions = [
            // Last month
            {
                userId: user.id,
                type: 'income',
                amount: 75000,
                categoryId: salaryCategory.id,
                merchant: 'Employer Inc',
                notes: 'Monthly salary',
                occurredAt: lastMonth,
            },
            {
                userId: user.id,
                type: 'expense',
                amount: 2500,
                categoryId: foodCategory.id,
                merchant: 'Swiggy',
                notes: 'Weekly groceries',
                occurredAt: new Date(lastMonth.getTime() + 5 * 24 * 60 * 60 * 1000),
            },
            {
                userId: user.id,
                type: 'expense',
                amount: 1500,
                categoryId: transportCategory.id,
                merchant: 'Uber',
                notes: 'Office commute',
                occurredAt: new Date(lastMonth.getTime() + 10 * 24 * 60 * 60 * 1000),
            },
            {
                userId: user.id,
                type: 'expense',
                amount: 5000,
                categoryId: shoppingCategory.id,
                merchant: 'Amazon',
                notes: 'Electronics',
                occurredAt: new Date(lastMonth.getTime() + 15 * 24 * 60 * 60 * 1000),
            },
            // Two months ago
            {
                userId: user.id,
                type: 'income',
                amount: 75000,
                categoryId: salaryCategory.id,
                merchant: 'Employer Inc',
                notes: 'Monthly salary',
                occurredAt: twoMonthsAgo,
            },
            {
                userId: user.id,
                type: 'expense',
                amount: 3000,
                categoryId: foodCategory.id,
                merchant: 'Zomato',
                notes: 'Restaurant dining',
                occurredAt: new Date(twoMonthsAgo.getTime() + 7 * 24 * 60 * 60 * 1000),
            },
        ];
        await prisma.transaction.createMany({
            data: sampleTransactions,
        });
        console.log(`✅ Created ${sampleTransactions.length} sample transactions`);
    }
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
//# sourceMappingURL=seed.js.map