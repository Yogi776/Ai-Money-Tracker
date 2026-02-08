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
        completionPercentage: totalModules > 0 ? Math.round((completed / totalModules) * 100) : 0,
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
   * Seed education modules (run once).
   * Content updated for 2026 — covers current Indian tax regime,
   * SEBI regulations, UPI ecosystem, NPS changes, and modern
   * investment strategies.
   */
  async seed() {
    const modules = [
      // ────────────────────────────────────────────────────────
      // BUDGETING (beginner → intermediate)
      // ────────────────────────────────────────────────────────
      {
        slug: 'budgeting-basics-2026',
        title: 'Budgeting Basics for 2026',
        description: 'Learn the fundamentals of creating a modern budget with digital tools.',
        content: {
          sections: [
            {
              title: 'What is a Budget?',
              text: 'A budget is a forward-looking plan for your money. In 2026, with UPI making every ₹10 chai trackable, there\'s no excuse to fly blind. A good budget tells every rupee where to go — needs, wants, savings, and investments.',
            },
            {
              title: 'The 50/30/20 Rule (Updated)',
              text: 'Allocate 50% of take-home pay to needs (rent, groceries, utilities, insurance premiums, EMIs), 30% to wants (dining, entertainment, subscriptions, travel), and 20% to savings & investments (SIPs, NPS, emergency fund). In high-cost cities like Mumbai or Bangalore, many people adjust to 60/20/20 — the key is having a rule you follow consistently.',
            },
            {
              title: 'Zero-Based Budgeting',
              text: 'Assign every rupee of income a purpose so that income minus expenses equals zero. This doesn\'t mean spending everything — "invest ₹15,000" and "emergency fund ₹5,000" are valid line items. Zero-based budgeting forces intentional decisions and eliminates the vague "leftover" that usually vanishes.',
            },
            {
              title: 'Automating Your Budget',
              text: 'Set up auto-debit SIPs on salary day, autopay for bills, and use this app\'s Smart Tracker to log daily spends in seconds. When your budget runs on autopilot, willpower becomes optional.',
            },
          ],
          quiz: [
            { question: 'In the 50/30/20 rule, what does the 20% go toward?', options: ['Entertainment', 'Groceries', 'Savings & investments', 'Taxes'], correct: 2 },
            { question: 'What is zero-based budgeting?', options: ['Spending nothing', 'Every rupee assigned a purpose', 'Only investing', 'No credit card use'], correct: 1 },
            { question: 'When should SIPs ideally be auto-debited?', options: ['Month-end', 'Mid-month', 'Salary day', 'Whenever you remember'], correct: 2 },
          ],
        },
        difficulty: 'beginner',
        category: 'budgeting',
        orderIndex: 1,
      },
      {
        slug: 'smart-spending-2026',
        title: 'Smart Spending Habits',
        description: 'Practical strategies to spend wisely in the age of one-tap payments.',
        content: {
          sections: [
            {
              title: 'The 24-Hour Rule',
              text: 'Before any non-essential purchase over ₹1,000, wait 24 hours. With UPI and one-click buy-now buttons everywhere in 2026, impulse spending is at an all-time high. This simple pause reduces impulse buys by over 50%.',
            },
            {
              title: 'Cost Per Use',
              text: 'Judge value by cost-per-use, not sticker price. A ₹6,000 jacket worn 200 times = ₹30/use. A ₹1,500 jacket worn 5 times = ₹300/use. Apply this to electronics, furniture, gym memberships — everything.',
            },
            {
              title: 'Subscription Audit',
              text: 'The average Indian in 2026 has 5-8 active subscriptions (Netflix, Spotify, YouTube Premium, cloud storage, news apps, fitness apps). Review quarterly and cancel anything unused for 30+ days. Even ₹200-500/month subscriptions add up to ₹12,000-30,000/year.',
            },
            {
              title: 'Cashback & Rewards Strategy',
              text: 'Use credit cards strategically for rewards (1-5% cashback), but pay the full balance every month — carrying a balance at 36-42% annual interest destroys any reward benefit. Stack UPI offers and credit card rewards when possible.',
            },
          ],
          quiz: [
            { question: 'What is the 24-hour rule designed to reduce?', options: ['Investing', 'Saving', 'Impulse purchases', 'Tax liability'], correct: 2 },
            { question: 'Credit card interest rates in India are typically:', options: ['8-10% per year', '12-18% per year', '36-42% per year', '5% per year'], correct: 2 },
            { question: 'How often should you audit your subscriptions?', options: ['Monthly', 'Quarterly', 'Yearly', 'Never'], correct: 1 },
          ],
        },
        difficulty: 'beginner',
        category: 'budgeting',
        orderIndex: 2,
      },

      // ────────────────────────────────────────────────────────
      // SAVINGS
      // ────────────────────────────────────────────────────────
      {
        slug: 'emergency-fund-2026',
        title: 'Building Your Emergency Fund',
        description: 'Your financial safety net in an uncertain economy.',
        content: {
          sections: [
            {
              title: 'Why It Matters More Than Ever',
              text: 'Layoffs, health emergencies, economic slowdowns — 2024-2025 saw major tech and startup layoffs in India. An emergency fund prevents you from breaking investments or taking high-interest personal loans when life throws a curveball.',
            },
            {
              title: 'How Much to Save',
              text: 'Target 6 months of essential expenses (rent, food, utilities, EMIs, insurance). If your monthly essentials are ₹35,000, aim for ₹2,10,000. Self-employed or single-income households should target 9-12 months.',
            },
            {
              title: 'Where to Park It (2026 Options)',
              text: 'Liquid mutual funds (5-6% returns, T+1 redemption), high-yield savings accounts (up to 7% from small finance banks), or sweep FDs that auto-liquidate into your savings account. Avoid locking emergency money in PPF or long-term FDs.',
            },
            {
              title: 'Building It Gradually',
              text: 'Start with ₹1,000/month if that\'s what you can spare. Set up a recurring transfer on salary day. Use this app\'s micro-savings rules to automatically round up transactions — you\'ll be surprised how fast it grows.',
            },
          ],
          quiz: [
            { question: 'How many months of expenses should an emergency fund cover?', options: ['1-2 months', '3-6 months', '6 months minimum', '24 months'], correct: 2 },
            { question: 'Which is the BEST place for emergency funds?', options: ['Stock market', 'Crypto', 'Liquid fund / high-yield savings', 'Gold bonds'], correct: 2 },
            { question: 'What returns do liquid mutual funds typically offer?', options: ['1-2%', '5-6%', '12-15%', '20%+'], correct: 1 },
          ],
        },
        difficulty: 'beginner',
        category: 'savings',
        orderIndex: 3,
      },
      {
        slug: 'insurance-essentials-2026',
        title: 'Insurance: Protecting Your Finances',
        description: 'Health and life insurance essentials for 2026.',
        content: {
          sections: [
            {
              title: 'Health Insurance (Non-Negotiable)',
              text: 'Medical inflation in India is 14% annually in 2026. A simple hospitalisation can cost ₹2-5 lakh, ICU stays ₹10-20 lakh. Get a comprehensive family floater plan with at least ₹10-20 lakh cover. Look for plans with no room rent capping, restoration benefit, and day-care coverage.',
            },
            {
              title: 'Term Life Insurance',
              text: 'If anyone depends on your income, get a term plan with 10-15x your annual income as cover. A 30-year-old can get ₹1 crore cover for just ₹800-1,200/month. Choose a plan with critical illness rider.',
            },
            {
              title: 'Avoid Investment-cum-Insurance',
              text: 'ULIPs, endowment plans, and money-back policies mix insurance with investment and excel at neither. Returns are typically 4-6% after charges vs 12%+ from equity mutual funds. Keep insurance pure (term plan) and invest separately.',
            },
            {
              title: 'Super Top-Up Plans',
              text: 'Instead of buying a ₹50 lakh base plan (expensive), get a ₹10 lakh base plan + ₹40 lakh super top-up at a fraction of the cost. The super top-up kicks in after your base cover is exhausted.',
            },
          ],
          quiz: [
            { question: 'Medical inflation in India is approximately:', options: ['5% per year', '8% per year', '14% per year', '25% per year'], correct: 2 },
            { question: 'How much life insurance cover should you have?', options: ['1x income', '5x income', '10-15x income', '50x income'], correct: 2 },
            { question: 'Why are ULIPs not recommended?', options: ['They are illegal', 'High charges, low returns vs term + MF combo', 'No tax benefit', 'Too risky'], correct: 1 },
          ],
        },
        difficulty: 'intermediate',
        category: 'savings',
        orderIndex: 4,
      },

      // ────────────────────────────────────────────────────────
      // DEBT
      // ────────────────────────────────────────────────────────
      {
        slug: 'understanding-credit-2026',
        title: 'Credit Scores & Credit Cards in 2026',
        description: 'Master your CIBIL score and use credit cards wisely.',
        content: {
          sections: [
            {
              title: 'Your CIBIL Score',
              text: 'CIBIL score ranges from 300-900. Scores above 750 unlock the best loan rates and credit card offers. In 2026, lenders increasingly use AI to assess creditworthiness beyond just the score — but CIBIL remains the primary gateway.',
            },
            {
              title: 'What Impacts Your Score',
              text: 'Payment history (35%) — never miss an EMI. Credit utilization (30%) — keep below 30% of your limit. Credit age (15%) — don\'t close old cards. Credit mix (10%) — having both secured and unsecured credit helps. New inquiries (10%) — don\'t apply for multiple cards/loans at once.',
            },
            {
              title: 'Smart Credit Card Usage',
              text: 'Use credit cards for the 30-45 day interest-free period and rewards (1-5% value back). Always pay full balance before the due date. Never pay just the minimum — that 36-42% APR will trap you in a debt spiral.',
            },
            {
              title: 'Free CIBIL Checks',
              text: 'Check your CIBIL score for free once a year at cibil.com, or use apps like Paytm, CRED, or your bank\'s app for regular monitoring. Dispute any errors immediately — incorrect data can drop your score by 50-100 points.',
            },
          ],
          quiz: [
            { question: 'What CIBIL score is considered good?', options: ['500+', '650+', '750+', '900 only'], correct: 2 },
            { question: 'What percentage of your credit limit should you ideally use?', options: ['Below 30%', 'Below 50%', 'Below 80%', '100%'], correct: 0 },
            { question: 'How often can you check your CIBIL score for free?', options: ['Never', 'Once a year on cibil.com', 'Monthly', 'Every 5 years'], correct: 1 },
          ],
        },
        difficulty: 'beginner',
        category: 'debt',
        orderIndex: 5,
      },
      {
        slug: 'debt-management-2026',
        title: 'Debt Management Strategies',
        description: 'Proven methods to become debt-free faster.',
        content: {
          sections: [
            {
              title: 'Good Debt vs Bad Debt',
              text: 'Good debt builds assets or income — home loans (8-9% in 2026), education loans (8-11%), business loans. Bad debt funds consumption — credit card dues (36-42%), personal loans for gadgets/vacations (12-18%), buy-now-pay-later (BNPL) overuse.',
            },
            {
              title: 'The Avalanche Method (Mathematically Best)',
              text: 'List all debts by interest rate. Pay minimums on all, throw every extra rupee at the highest-rate debt first. This saves the most money on interest. E.g., attack your 36% credit card debt before your 9% home loan.',
            },
            {
              title: 'The Snowball Method (Psychologically Best)',
              text: 'List all debts by balance (smallest first). Pay off the smallest debt first for a quick win, then roll that payment into the next smallest. The momentum and dopamine from clearing debts keeps you motivated.',
            },
            {
              title: 'BNPL Trap',
              text: 'Buy-Now-Pay-Later services have exploded in India. They feel free but often carry 15-36% interest on missed EMIs, and multiple BNPL accounts can hurt your CIBIL score. Treat BNPL like a credit card — only use it if you can pay in full.',
            },
          ],
          quiz: [
            { question: 'Which method saves the most interest?', options: ['Snowball', 'Avalanche', 'Minimum payments', 'Ignoring debt'], correct: 1 },
            { question: 'Home loan interest rates in India (2026) are around:', options: ['3-4%', '8-9%', '15-18%', '25%+'], correct: 1 },
            { question: 'BNPL services can:', options: ['Only help your score', 'Hurt your CIBIL if mismanaged', 'Never affect credit', 'Replace credit cards entirely'], correct: 1 },
          ],
        },
        difficulty: 'intermediate',
        category: 'debt',
        orderIndex: 6,
      },

      // ────────────────────────────────────────────────────────
      // INVESTING
      // ────────────────────────────────────────────────────────
      {
        slug: 'investing-basics-2026',
        title: 'Investing 101: Getting Started in 2026',
        description: 'Your first steps into the world of investing.',
        content: {
          sections: [
            {
              title: 'Why Invest?',
              text: 'CPI inflation in India averages 5-6%. If your savings account gives 3-4%, you\'re losing purchasing power every year. Investing in equity (12-15% long-term), debt funds (6-8%), or real estate helps your money grow faster than inflation.',
            },
            {
              title: 'SIP: The Simplest Way to Start',
              text: 'A Systematic Investment Plan auto-invests a fixed amount monthly into mutual funds. SIPs use rupee cost averaging — you buy more units when prices are low, fewer when high. Start with as little as ₹500/month. A ₹10,000/month SIP at 12% CAGR for 20 years = ~₹1 crore.',
            },
            {
              title: 'Direct vs Regular Mutual Funds',
              text: 'Direct plans have 0.5-1% lower expense ratios than regular plans (no distributor commission). Over 20 years, this difference means 15-20% more wealth. Always choose Direct plans via AMC websites, Zerodha Coin, Groww, or Kuvera.',
            },
            {
              title: 'Asset Allocation by Age',
              text: 'A simple rule: equity allocation = 100 minus your age. At 25, put 75% in equity, 25% in debt. At 40, it\'s 60/40. This automatically reduces risk as you approach retirement. Rebalance annually.',
            },
          ],
          quiz: [
            { question: 'What does SIP stand for?', options: ['Single Investment Plan', 'Systematic Investment Plan', 'Stock Investment Program', 'Savings Interest Plan'], correct: 1 },
            { question: 'Why choose Direct mutual fund plans?', options: ['Higher risk', 'Lower expense ratio = more returns', 'Government guarantee', 'Faster redemption'], correct: 1 },
            { question: 'Using the age-based rule, a 30-year-old should have what % in equity?', options: ['30%', '50%', '70%', '100%'], correct: 2 },
          ],
        },
        difficulty: 'beginner',
        category: 'investing',
        orderIndex: 7,
      },
      {
        slug: 'compound-interest-2026',
        title: 'The Power of Compound Interest',
        description: 'How starting early can make you wealthy.',
        content: {
          sections: [
            {
              title: 'Simple vs Compound Interest',
              text: 'Simple interest grows linearly — ₹1 lakh at 10% = ₹10,000/year forever. Compound interest grows exponentially — ₹1 lakh at 10% compounded = ₹2.59 lakh in 10 years, ₹6.73 lakh in 20 years, ₹17.45 lakh in 30 years. Same ₹1 lakh.',
            },
            {
              title: 'The Rule of 72',
              text: 'Divide 72 by your annual return to estimate doubling time. At 12% equity returns → 6 years to double. At 7% FD rate → ~10 years. At 6% inflation → your money\'s purchasing power halves in 12 years (this is why FDs alone don\'t work).',
            },
            {
              title: 'The Cost of Waiting',
              text: 'Riya invests ₹10,000/month from age 25 to 60 at 12% = ₹6.3 crore. Priya invests the same from age 35 to 60 at 12% = ₹1.9 crore. Riya invested only ₹12 lakh more but ends up with ₹4.4 crore more. That\'s the cost of waiting 10 years.',
            },
            {
              title: 'Compounding Works Against You Too',
              text: 'Credit card debt at 36% compounded monthly means a ₹50,000 balance becomes ₹85,000 in just 18 months if you pay only the minimum. Compounding is your best friend or worst enemy — choose which side you\'re on.',
            },
          ],
          quiz: [
            { question: 'At 12% returns, money doubles in approximately:', options: ['3 years', '6 years', '12 years', '20 years'], correct: 1 },
            { question: '₹1 lakh at 10% compound interest for 30 years becomes:', options: ['₹4 lakh', '₹8 lakh', '₹17.45 lakh', '₹30 lakh'], correct: 2 },
            { question: 'Compounding works against you in:', options: ['SIPs', 'FDs', 'Credit card debt', 'PPF'], correct: 2 },
          ],
        },
        difficulty: 'beginner',
        category: 'investing',
        orderIndex: 8,
      },
      {
        slug: 'mutual-funds-2026',
        title: 'Mutual Funds: A Complete Guide',
        description: 'Navigate the Indian mutual fund landscape in 2026.',
        content: {
          sections: [
            {
              title: 'Types of Equity Funds',
              text: 'Large-cap (invest in top 100 companies — lower risk, 10-12% returns), Mid-cap (101-250 — moderate risk, 12-15%), Small-cap (250+ — high risk, 15-18% potential). Flexi-cap and multi-cap funds spread across all sizes. For beginners, start with a Nifty 50 index fund.',
            },
            {
              title: 'Index Funds vs Active Funds',
              text: 'SEBI data shows ~65% of active large-cap funds underperform their benchmark over 5 years. Index funds simply track the Nifty 50 or Sensex at very low cost (0.1-0.2% expense ratio). In 2026, index funds are the smart default choice for most investors.',
            },
            {
              title: 'Debt Funds (2026 Tax Rules)',
              text: 'Post April 2023, debt mutual funds are taxed as per your income slab (no LTCG benefit). Still useful for parking 1-3 year goals — better than FDs for the 30%+ tax bracket as they offer similar returns with better liquidity. Consider Arbitrage funds (taxed as equity) for tax efficiency.',
            },
            {
              title: 'New Fund Categories in 2026',
              text: 'SEBI has introduced passive fund innovations: factor-based ETFs (momentum, value, quality), international index funds (S&P 500, Nasdaq), gold ETFs, and REITs/InvITs for real estate exposure. Diversification is easier than ever.',
            },
          ],
          quiz: [
            { question: 'What percentage of active large-cap funds underperform their benchmark?', options: ['10%', '35%', '65%', '90%'], correct: 2 },
            { question: 'Index fund expense ratios are typically:', options: ['0.1-0.2%', '1-2%', '3-5%', '0%'], correct: 0 },
            { question: 'After 2023, debt mutual funds are taxed:', options: ['Tax-free', 'At 10% flat', 'As per income slab', 'At 20% with indexation'], correct: 2 },
          ],
        },
        difficulty: 'intermediate',
        category: 'investing',
        orderIndex: 9,
      },
      {
        slug: 'retirement-planning-2026',
        title: 'Retirement Planning for 2026 & Beyond',
        description: 'Build a retirement corpus that beats inflation.',
        content: {
          sections: [
            {
              title: 'How Much Do You Need?',
              text: 'If you spend ₹50,000/month today and retire at 60 (in 30 years), you\'ll need ₹2.87 lakh/month just to maintain the same lifestyle (at 6% inflation). Using the 4% withdrawal rule, you need a corpus of ~₹8.6 crore. Start early or the numbers get terrifying.',
            },
            {
              title: 'NPS: National Pension System (2026 Update)',
              text: 'NPS offers extra ₹50,000 tax deduction under 80CCD(1B) — above the ₹1.5 lakh 80C limit. Tier-1 NPS has delivered 10-12% returns in the aggressive (equity-heavy) option. The Unified Pension Scheme (UPS) introduced in 2025 provides assured pension for government employees, but NPS remains the go-to for private sector.',
            },
            {
              title: 'EPF & PPF',
              text: 'EPF gives ~8.15% tax-free returns (2025-26 rate) with employer matching — this is essentially free money, never opt out. PPF gives 7.1% tax-free with 15-year lock-in — great for the debt portion of your retirement portfolio. Both are exempt-exempt-exempt (EEE) under old tax regime.',
            },
            {
              title: 'The Power of Starting at 25 vs 35',
              text: 'To retire at 60 with ₹5 crore: starting at 25, you need ~₹6,000/month SIP at 12%. Starting at 35, you need ~₹18,000/month. Starting at 45, you need ~₹60,000/month. Every decade of delay roughly triples the required investment.',
            },
          ],
          quiz: [
            { question: 'NPS gives extra tax deduction under which section?', options: ['80C', '80D', '80CCD(1B)', '80E'], correct: 2 },
            { question: 'The 4% rule means:', options: ['Save 4% of income', 'Withdraw 4% of corpus annually in retirement', 'Invest 4% in gold', 'Pay 4% tax'], correct: 1 },
            { question: 'EPF interest rate (2025-26) is approximately:', options: ['5%', '6.5%', '8.15%', '12%'], correct: 2 },
          ],
        },
        difficulty: 'advanced',
        category: 'investing',
        orderIndex: 10,
      },

      // ────────────────────────────────────────────────────────
      // TAXES
      // ────────────────────────────────────────────────────────
      {
        slug: 'tax-regime-2026',
        title: 'Old vs New Tax Regime (2026)',
        description: 'Choose the right tax regime to save maximum tax.',
        content: {
          sections: [
            {
              title: 'New Tax Regime (Default from FY 2025-26)',
              text: 'The new regime is now the default. Updated slabs: ₹0-4 lakh (nil), ₹4-8 lakh (5%), ₹8-12 lakh (10%), ₹12-16 lakh (15%), ₹16-20 lakh (20%), ₹20-24 lakh (25%), above ₹24 lakh (30%). Standard deduction of ₹75,000 for salaried. No HRA, LTA, or 80C deductions available.',
            },
            {
              title: 'Old Tax Regime',
              text: 'Slabs: ₹0-2.5 lakh (nil), ₹2.5-5 lakh (5%), ₹5-10 lakh (20%), above ₹10 lakh (30%). But you get deductions: 80C (₹1.5L), 80D (₹25-75K health insurance), HRA, LTA, home loan interest (₹2L under Section 24). Choose old regime only if your total deductions exceed ₹3.75 lakh.',
            },
            {
              title: 'Which Regime Suits You?',
              text: 'Salaried with home loan + HRA + full 80C investment → usually old regime saves more. Salaried without home loan and few deductions → new regime is better. Freelancers/business owners → often new regime wins. Use the income tax calculator on incometax.gov.in to compare both.',
            },
            {
              title: 'Key Deadlines & Tips',
              text: 'ITR filing deadline: 31st July for salaried. Advance tax due if liability exceeds ₹10,000 (15th June, Sept, Dec, March). Invest in ELSS by 31st March for 80C benefit. File early to get faster refunds — the IT department now processes refunds in 10-15 days for early filers.',
            },
          ],
          quiz: [
            { question: 'What is the standard deduction in the new tax regime (2025-26)?', options: ['₹50,000', '₹75,000', '₹1,00,000', 'No standard deduction'], correct: 1 },
            { question: 'Section 80C maximum deduction is:', options: ['₹1 lakh', '₹1.5 lakh', '₹2 lakh', '₹2.5 lakh'], correct: 1 },
            { question: 'ITR filing deadline for salaried individuals is:', options: ['31st March', '30th June', '31st July', '30th September'], correct: 2 },
          ],
        },
        difficulty: 'intermediate',
        category: 'taxes',
        orderIndex: 11,
      },
      {
        slug: 'tax-saving-strategies-2026',
        title: 'Advanced Tax-Saving Strategies',
        description: 'Legally minimize your tax outgo in 2026.',
        content: {
          sections: [
            {
              title: 'Section 80C Investments',
              text: 'Max ₹1.5 lakh/year. Best options: ELSS mutual funds (3-year lock-in, 12%+ returns, shortest lock-in), EPF/VPF (safe, ~8% tax-free), PPF (15-year lock-in, 7.1%, fully tax-free). Avoid: 5-year tax-saver FDs (low returns, interest is taxable).',
            },
            {
              title: 'Health Insurance (80D)',
              text: 'Self/family: up to ₹25,000 premium. Parents below 60: ₹25,000. Parents above 60: ₹50,000. Total possible deduction: ₹75,000 if parents are senior citizens. This is separate from 80C — don\'t miss it.',
            },
            {
              title: 'Home Loan Benefits',
              text: 'Principal repayment: included in 80C (₹1.5L limit). Interest: up to ₹2 lakh deduction under Section 24(b) for self-occupied property. If you rent and have a home loan, you can claim both HRA and home loan interest — a powerful combination.',
            },
            {
              title: 'NPS & Capital Gains',
              text: 'NPS: Extra ₹50,000 under 80CCD(1B). Long-term equity capital gains (LTCG) above ₹1.25 lakh are taxed at 12.5% (Budget 2024 change). Short-term at 20%. Harvest gains up to ₹1.25 lakh tax-free every year by selling and re-buying mutual fund units.',
            },
          ],
          quiz: [
            { question: 'Which 80C investment has the shortest lock-in?', options: ['PPF (15 years)', 'ELSS (3 years)', 'Tax-saver FD (5 years)', 'NSC (5 years)'], correct: 1 },
            { question: 'LTCG tax rate on equity (above ₹1.25 lakh) is:', options: ['10%', '12.5%', '15%', '20%'], correct: 1 },
            { question: 'Maximum 80D deduction with senior citizen parents is:', options: ['₹25,000', '₹50,000', '₹75,000', '₹1,00,000'], correct: 2 },
          ],
        },
        difficulty: 'advanced',
        category: 'taxes',
        orderIndex: 12,
      },

      // ────────────────────────────────────────────────────────
      // DIGITAL FINANCE & UPI (new category for 2026)
      // ────────────────────────────────────────────────────────
      {
        slug: 'upi-digital-finance-2026',
        title: 'UPI & Digital Finance in 2026',
        description: 'Navigate India\'s digital payment revolution safely.',
        content: {
          sections: [
            {
              title: 'UPI in 2026',
              text: 'India processes over 16 billion UPI transactions monthly in 2026. UPI now supports credit cards (RuPay), international payments, and UPI Lite for offline small payments up to ₹500. Your phone is now your primary financial tool.',
            },
            {
              title: 'Digital Payment Safety',
              text: 'Never share your UPI PIN with anyone (banks never ask for it). Enable app lock on payment apps. Set transaction limits. Be wary of "collect requests" from unknown numbers — this is the #1 UPI fraud method. Verify before accepting any collect request.',
            },
            {
              title: 'Account Aggregator (AA) Framework',
              text: 'India\'s Account Aggregator system lets you securely share your financial data with banks and lenders to get faster loan approvals and better rates. You control what data is shared and for how long. This is revolutionizing loan access in 2026.',
            },
            {
              title: 'Digital Gold & Sovereign Gold Bonds',
              text: 'Digital gold (1-gram minimum) is available on PhonePe, Google Pay, and Paytm. But for serious gold allocation, prefer Sovereign Gold Bonds (SGBs) — they give 2.5% annual interest + gold price appreciation, and LTCG is tax-free if held to maturity (8 years).',
            },
          ],
          quiz: [
            { question: 'UPI Lite supports payments up to:', options: ['₹100', '₹500', '₹2,000', '₹10,000'], correct: 1 },
            { question: 'The #1 UPI fraud method is:', options: ['Hacking', 'Fake collect requests', 'OTP theft', 'Fake QR codes'], correct: 1 },
            { question: 'Sovereign Gold Bonds give annual interest of:', options: ['0%', '2.5%', '5%', '8%'], correct: 1 },
          ],
        },
        difficulty: 'beginner',
        category: 'savings',
        orderIndex: 13,
      },

      // ────────────────────────────────────────────────────────
      // ADVANCED: PORTFOLIO & FINANCIAL PLANNING
      // ────────────────────────────────────────────────────────
      {
        slug: 'goal-based-investing-2026',
        title: 'Goal-Based Investing',
        description: 'Match your investments to your life goals.',
        content: {
          sections: [
            {
              title: 'Why Goals Matter',
              text: 'Instead of vaguely "investing," attach every investment to a goal with a timeline. Down payment on house (5 years), child\'s education (15 years), retirement (25 years). The timeline determines the right investment mix.',
            },
            {
              title: 'Short-Term Goals (1-3 years)',
              text: 'Vacation, gadget, wedding — use liquid funds, ultra-short-term debt funds, or FDs. Expected returns: 5-7%. Don\'t use equity for goals less than 3 years away — a market crash right when you need the money would be devastating.',
            },
            {
              title: 'Medium-Term Goals (3-7 years)',
              text: 'Car, home down payment — use balanced advantage funds, aggressive hybrid funds, or a mix of 40-60% equity. These smooth out volatility while giving growth. Expected returns: 8-11%.',
            },
            {
              title: 'Long-Term Goals (7+ years)',
              text: 'Retirement, child\'s higher education — go heavy on equity (70-80%). Use Nifty 50 index funds + mid-cap funds. Historical Nifty returns over any 10-year period: 10-15% CAGR. Time in the market beats timing the market.',
            },
          ],
          quiz: [
            { question: 'For a goal 2 years away, you should invest in:', options: ['Small-cap funds', 'Liquid/debt funds', 'Crypto', 'Real estate'], correct: 1 },
            { question: 'Historical Nifty 50 returns over 10+ years are typically:', options: ['3-5%', '5-8%', '10-15%', '20-25%'], correct: 2 },
            { question: 'Balanced advantage funds are suitable for:', options: ['1-year goals', '3-7 year goals', '30+ year goals', 'Emergency fund'], correct: 1 },
          ],
        },
        difficulty: 'advanced',
        category: 'investing',
        orderIndex: 14,
      },
      {
        slug: 'financial-ratios-2026',
        title: 'Key Financial Ratios to Track',
        description: 'Measure your financial health with these essential ratios.',
        content: {
          sections: [
            {
              title: 'Savings Rate',
              text: 'Formula: (Income - Expenses) / Income × 100. Target: 20-30% minimum. The higher your savings rate, the faster you reach financial independence. Track this monthly using this app.',
            },
            {
              title: 'Debt-to-Income Ratio',
              text: 'Formula: Total monthly EMIs / Monthly income × 100. Keep this below 40%. Banks won\'t approve loans if this exceeds 50%. If you\'re above 40%, prioritize paying off high-interest debt before taking new loans.',
            },
            {
              title: 'Net Worth',
              text: 'Formula: Total assets (investments + property + cash) minus total liabilities (loans + credit card debt). Track quarterly. Your goal is for net worth to grow every quarter. In your 30s, aim for net worth = 1-2x annual income. By 40, target 3-5x.',
            },
            {
              title: 'Financial Independence Number',
              text: 'Formula: Annual expenses × 25 (based on the 4% rule). If you spend ₹6 lakh/year, you need ₹1.5 crore to be financially independent. This is the corpus where investment returns cover your expenses forever.',
            },
          ],
          quiz: [
            { question: 'What should your debt-to-income ratio be below?', options: ['20%', '40%', '60%', '80%'], correct: 1 },
            { question: 'Financial independence number = annual expenses × ?', options: ['10', '15', '25', '50'], correct: 2 },
            { question: 'A healthy savings rate is at least:', options: ['5%', '10%', '20%', '50%'], correct: 2 },
          ],
        },
        difficulty: 'advanced',
        category: 'budgeting',
        orderIndex: 15,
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
