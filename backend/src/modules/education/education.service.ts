import { prisma } from '../../config/database.js';

export const educationService = {
  /**
   * Get all education modules, optionally filtered
   */
  async getModules(filters?: { category?: string; difficulty?: string }) {
    const where: Record<string, string> = {};
    if (filters?.category) where.category = filters.category;
    if (filters?.difficulty) where.difficulty = filters.difficulty;

    return prisma.educationModule.findMany({
      where,
      orderBy: { orderIndex: 'asc' },
    });
  },

  /**
   * Get a single module by slug
   */
  async getBySlug(slug: string) {
    return prisma.educationModule.findUnique({
      where: { slug },
    });
  },

  /**
   * Get user's education progress
   */
  async getUserProgress(userId: string) {
    const [progress, totalModules] = await Promise.all([
      prisma.userEducationProgress.findMany({
        where: { userId },
        include: { module: { select: { slug: true, title: true, category: true } } },
      }),
      prisma.educationModule.count(),
    ]);

    const completed = progress.filter(p => p.completed).length;
    const averageScore = progress.filter(p => p.score !== null).reduce((sum, p) => sum + (p.score || 0), 0) / (progress.filter(p => p.score !== null).length || 1);

    return {
      progress,
      summary: {
        totalModules,
        completed,
        inProgress: progress.length - completed,
        averageScore: Math.round(averageScore),
        completionPercentage: Math.round((completed / totalModules) * 100),
      },
    };
  },

  /**
   * Start or update module progress
   */
  async updateProgress(userId: string, moduleId: string, data: { completed?: boolean; score?: number }) {
    return prisma.userEducationProgress.upsert({
      where: { userId_moduleId: { userId, moduleId } },
      create: {
        userId,
        moduleId,
        completed: data.completed || false,
        score: data.score,
        completedAt: data.completed ? new Date() : undefined,
      },
      update: {
        completed: data.completed,
        score: data.score,
        completedAt: data.completed ? new Date() : undefined,
      },
    });
  },

  /**
   * Seed education modules (run once)
   */
  async seed() {
    const modules = [
      {
        slug: 'budgeting-basics',
        title: 'Budgeting Basics',
        description: 'Learn the fundamentals of creating and maintaining a budget.',
        content: {
          sections: [
            { title: 'What is a Budget?', text: 'A budget is a plan for how you will spend your money. It helps you make sure you have enough money for the things you need and the things that are important to you.' },
            { title: 'The 50/30/20 Rule', text: 'Allocate 50% of income to needs (rent, groceries, utilities), 30% to wants (dining, entertainment), and 20% to savings and debt repayment.' },
            { title: 'Tracking Expenses', text: 'The key to successful budgeting is tracking every expense. Use this app to log all your transactions daily.' },
          ],
          quiz: [
            { question: 'What percentage of income should go to needs in the 50/30/20 rule?', options: ['30%', '50%', '20%', '40%'], correct: 1 },
            { question: 'What is the primary purpose of a budget?', options: ['To restrict spending', 'To plan money allocation', 'To earn more', 'To avoid taxes'], correct: 1 },
          ],
        },
        difficulty: 'beginner',
        category: 'budgeting',
        orderIndex: 1,
      },
      {
        slug: 'understanding-credit-scores',
        title: 'Understanding Credit Scores',
        description: 'Learn how credit scores work and how to improve yours.',
        content: {
          sections: [
            { title: 'What is a Credit Score?', text: 'A credit score is a numerical expression based on your credit history that represents your creditworthiness. In India, CIBIL scores range from 300 to 900.' },
            { title: 'Factors Affecting Your Score', text: 'Payment history (35%), credit utilization (30%), length of credit history (15%), credit mix (10%), and new credit inquiries (10%).' },
            { title: 'Improving Your Score', text: 'Pay bills on time, keep credit utilization below 30%, don\'t close old accounts, and avoid too many hard inquiries.' },
          ],
          quiz: [
            { question: 'What is the highest CIBIL score possible?', options: ['800', '850', '900', '950'], correct: 2 },
            { question: 'What factor most affects your credit score?', options: ['Credit mix', 'Payment history', 'New inquiries', 'Account age'], correct: 1 },
          ],
        },
        difficulty: 'beginner',
        category: 'debt',
        orderIndex: 2,
      },
      {
        slug: 'compound-interest',
        title: 'The Power of Compound Interest',
        description: 'Understand how compound interest can grow your wealth over time.',
        content: {
          sections: [
            { title: 'Simple vs Compound Interest', text: 'Simple interest is calculated only on the principal. Compound interest is calculated on the principal plus accumulated interest — your money grows faster.' },
            { title: 'The Rule of 72', text: 'Divide 72 by your annual return rate to estimate how many years it takes to double your money. At 12% returns, money doubles in ~6 years.' },
            { title: 'Start Early', text: 'Starting to invest at age 25 vs 35, even with smaller amounts, can result in significantly more wealth due to compounding.' },
          ],
          quiz: [
            { question: 'At 12% annual returns, approximately how long does it take to double your money?', options: ['3 years', '6 years', '9 years', '12 years'], correct: 1 },
            { question: 'Compound interest is calculated on:', options: ['Principal only', 'Interest only', 'Principal + accumulated interest', 'None of above'], correct: 2 },
          ],
        },
        difficulty: 'beginner',
        category: 'investing',
        orderIndex: 3,
      },
      {
        slug: 'emergency-fund',
        title: 'Building an Emergency Fund',
        description: 'Why you need an emergency fund and how to build one.',
        content: {
          sections: [
            { title: 'Why Emergency Funds Matter', text: 'An emergency fund protects you from unexpected expenses — medical bills, car repairs, job loss — without going into debt.' },
            { title: 'How Much to Save', text: 'Aim for 3-6 months of essential expenses. If your monthly essentials are ₹30,000, target ₹90,000-₹180,000.' },
            { title: 'Where to Keep It', text: 'Keep your emergency fund in a high-yield savings account or liquid mutual fund — accessible but earning some interest.' },
          ],
          quiz: [
            { question: 'How many months of expenses should an emergency fund cover?', options: ['1-2 months', '3-6 months', '12 months', '24 months'], correct: 1 },
            { question: 'Where should you keep your emergency fund?', options: ['Stock market', 'Fixed deposit (5-year)', 'Savings account / liquid fund', 'Cash at home'], correct: 2 },
          ],
        },
        difficulty: 'beginner',
        category: 'savings',
        orderIndex: 4,
      },
      {
        slug: 'debt-management',
        title: 'Debt Management Strategies',
        description: 'Learn effective strategies to pay off debt faster.',
        content: {
          sections: [
            { title: 'Good Debt vs Bad Debt', text: 'Good debt (education, home) can build wealth. Bad debt (credit cards, personal loans for lifestyle) costs you money without building assets.' },
            { title: 'Snowball Method', text: 'Pay minimum on all debts, then put extra money toward the smallest debt first. Gives psychological wins as debts are eliminated.' },
            { title: 'Avalanche Method', text: 'Pay minimum on all debts, then put extra money toward the highest-interest debt first. Saves the most money on interest.' },
          ],
          quiz: [
            { question: 'Which debt payoff method saves the most on interest?', options: ['Snowball', 'Avalanche', 'Minimum payments', 'They are the same'], correct: 1 },
            { question: 'Which is generally considered "good debt"?', options: ['Credit card debt', 'Personal loan for vacation', 'Home loan', 'Payday loan'], correct: 2 },
          ],
        },
        difficulty: 'intermediate',
        category: 'debt',
        orderIndex: 5,
      },
      {
        slug: 'investing-basics',
        title: 'Investing Basics for Beginners',
        description: 'Introduction to stocks, mutual funds, and building a portfolio.',
        content: {
          sections: [
            { title: 'Why Invest?', text: 'Inflation erodes the purchasing power of your money. Investing helps your money grow faster than inflation, building real wealth over time.' },
            { title: 'Types of Investments', text: 'Equity (stocks/mutual funds) for growth, Debt (bonds/FDs) for stability, Gold for hedging, Real estate for income. Diversify across these.' },
            { title: 'SIP: Systematic Investment Plan', text: 'Invest a fixed amount regularly in mutual funds. SIPs average out market volatility (rupee cost averaging) and build discipline.' },
          ],
          quiz: [
            { question: 'What is SIP?', options: ['Single Investment Plan', 'Systematic Investment Plan', 'Stock Investment Program', 'Savings Interest Plan'], correct: 1 },
            { question: 'Why is investing important?', options: ['To avoid taxes', 'To beat inflation', 'To get rich quick', 'Banks require it'], correct: 1 },
          ],
        },
        difficulty: 'intermediate',
        category: 'investing',
        orderIndex: 6,
      },
      {
        slug: 'tax-planning',
        title: 'Tax Planning Essentials',
        description: 'Understand tax-saving strategies under Indian tax law.',
        content: {
          sections: [
            { title: 'Section 80C', text: 'Deductions up to ₹1.5 lakh for investments in PPF, ELSS, EPF, NPS, life insurance premiums, and more.' },
            { title: 'Section 80D', text: 'Deductions for health insurance premiums — up to ₹25,000 for self/family and ₹50,000 for parents (senior citizens).' },
            { title: 'Old vs New Tax Regime', text: 'The new regime has lower rates but fewer deductions. Calculate both to see which saves you more tax.' },
          ],
          quiz: [
            { question: 'What is the maximum deduction under Section 80C?', options: ['₹1 lakh', '₹1.5 lakh', '₹2 lakh', '₹2.5 lakh'], correct: 1 },
            { question: 'Section 80D covers deductions for:', options: ['Education', 'Home loan', 'Health insurance', 'Charity'], correct: 2 },
          ],
        },
        difficulty: 'intermediate',
        category: 'taxes',
        orderIndex: 7,
      },
      {
        slug: 'insurance-essentials',
        title: 'Insurance: Protecting Your Finances',
        description: 'Learn what insurance you need and how to choose wisely.',
        content: {
          sections: [
            { title: 'Health Insurance', text: 'Get a comprehensive health insurance plan. Cover at least ₹5-10 lakh for individuals, ₹10-20 lakh for families. Medical inflation is 10-15% annually.' },
            { title: 'Term Life Insurance', text: 'Get a term plan with coverage of 10-15x your annual income. It\'s pure protection — affordable and essential if you have dependents.' },
            { title: 'Avoid ULIPs & Endowment Plans', text: 'Keep insurance and investment separate. ULIPs and endowment plans have high charges and low returns compared to term + mutual fund combination.' },
          ],
          quiz: [
            { question: 'How much life insurance coverage should you get?', options: ['1x annual income', '5x annual income', '10-15x annual income', '50x annual income'], correct: 2 },
            { question: 'Why are term plans recommended over ULIPs?', options: ['Higher returns', 'Lower premiums + better coverage', 'Tax benefits', 'Government guaranteed'], correct: 1 },
          ],
        },
        difficulty: 'intermediate',
        category: 'savings',
        orderIndex: 8,
      },
      {
        slug: 'retirement-planning',
        title: 'Planning for Retirement',
        description: 'Start planning your retirement today, no matter your age.',
        content: {
          sections: [
            { title: 'How Much Do You Need?', text: 'Estimate your annual expenses in retirement, account for inflation (6-7%), and plan for 25-30 years. Use the 4% withdrawal rule as a starting point.' },
            { title: 'Retirement Accounts', text: 'EPF, PPF, NPS — these are tax-advantaged retirement savings vehicles. NPS offers extra ₹50,000 deduction under 80CCD(1B).' },
            { title: 'Start Now', text: 'The earlier you start, the less you need to save monthly. Starting at 25 requires saving ~₹5,000/month for a ₹5 crore corpus at 60. Starting at 35 requires ~₹15,000/month.' },
          ],
          quiz: [
            { question: 'What is the 4% withdrawal rule?', options: ['Withdraw 4% of savings annually', 'Save 4% of income', 'Invest 4% in stocks', 'Pay 4% tax'], correct: 0 },
            { question: 'Which offers extra tax deduction under 80CCD(1B)?', options: ['PPF', 'EPF', 'NPS', 'ELSS'], correct: 2 },
          ],
        },
        difficulty: 'advanced',
        category: 'investing',
        orderIndex: 9,
      },
      {
        slug: 'smart-spending',
        title: 'Smart Spending Habits',
        description: 'Practical tips to spend wisely without feeling deprived.',
        content: {
          sections: [
            { title: 'The 24-Hour Rule', text: 'Before any non-essential purchase over ₹1,000, wait 24 hours. This reduces impulse buying by 50% or more.' },
            { title: 'Cost Per Use', text: 'Evaluate purchases by cost per use, not total price. A ₹5,000 jacket worn 100 times (₹50/use) is better value than a ₹1,000 jacket worn 5 times (₹200/use).' },
            { title: 'Subscription Audit', text: 'Review all subscriptions quarterly. Cancel anything unused for 30+ days. Small subscriptions (₹200-500/month) add up to ₹10,000-30,000/year.' },
          ],
          quiz: [
            { question: 'What is the 24-hour rule for?', options: ['Investing', 'Budgeting', 'Reducing impulse purchases', 'Tax filing'], correct: 2 },
            { question: 'How should you evaluate the value of a purchase?', options: ['By brand name', 'By discount percentage', 'By cost per use', 'By what friends say'], correct: 2 },
          ],
        },
        difficulty: 'beginner',
        category: 'budgeting',
        orderIndex: 10,
      },
    ];

    for (const mod of modules) {
      await prisma.educationModule.upsert({
        where: { slug: mod.slug },
        create: mod,
        update: mod,
      });
    }

    return { seeded: modules.length };
  },
};
