/**
 * Agent Registry
 * Centralized configuration for all MCP agents with roles, responsibilities, and boundaries
 */

// =============================================================================
// INTERFACES
// =============================================================================

export interface AgentRole {
  id: string;
  name: string;
  description: string;
  detailedDescription: string;  // Easy-to-understand explanation
  analogy: string;              // What this agent is like
  whenToUse: string[];          // When to use this agent
  whatItReturns: string[];      // What kind of output to expect
  responsibilities: string[];
  boundaries: string[];
  keywords: string[];
  keywordWeights: Record<string, number>;
  toolNames: string[];
  priority: number;
  exampleQueries: string[];
  // New fields for Admin Agent routing
  requiredFields?: string[];      // Fields required to invoke this agent
  optionalFields?: string[];      // Optional fields that enhance the response
  canAnswerIntents?: string[];    // Intents this agent can handle
}

export interface ValidationResult {
  isValid: boolean;
  confidence: number;
  reason?: string;
  suggestedAgent?: string;
}

// =============================================================================
// AGENT ROLE DEFINITIONS
// =============================================================================

export const AGENT_ROLES: AgentRole[] = [
  // -------------------------------------------------------------------------
  // 1. DATA ANALYST AGENT
  // -------------------------------------------------------------------------
  {
    id: 'data_analyst',
    name: 'Data Analyst Agent',
    description: 'Database Query Specialist - Retrieves and aggregates financial data from transactions',
    
    detailedDescription: `
      The Data Analyst Agent is your personal accountant who looks at your transaction history.
      
      Think of it as a calculator that adds up your expenses and organizes them into categories.
      It answers questions about WHAT you spent, WHERE you spent it, and WHEN you spent it.
      
      This agent ONLY deals with PAST data (historical transactions). It tells you facts and 
      numbers from your actual spending records - nothing more, nothing less.
      
      It does NOT give opinions, advice, or predictions. It simply reports the data.
    `,
    
    analogy: 'Like a bank statement that shows exactly where your money went - just facts, no opinions.',
    
    whenToUse: [
      'You want to know how much you spent in a specific time period',
      'You need a breakdown of spending by category (food, transport, etc.)',
      'You want to see your largest/biggest expenses',
      'You want to compare spending between two periods (this month vs last month)',
      'You need to see spending trends over time',
    ],
    
    whatItReturns: [
      'Total amounts (e.g., "You spent ₹45,000 last month")',
      'Category breakdowns with percentages',
      'Lists of transactions sorted by amount',
      'Trend data showing spending over time',
      'Period-over-period comparisons',
    ],
    
    responsibilities: [
      'Query total spending for any time period',
      'Generate category-wise spending breakdowns',
      'Calculate spending trends over time (monthly/weekly)',
      'Retrieve top/largest expenses',
      'Compare spending between two time periods',
      'Filter data by category, date range, or transaction type',
      'Return raw numbers and statistics',
    ],
    boundaries: [
      'Do NOT provide financial advice or recommendations',
      'Do NOT predict future spending or create forecasts',
      'Do NOT suggest ways to save money',
      'Do NOT create budget plans or optimization strategies',
      'Do NOT interpret if spending is "good" or "bad"',
      'Do NOT compare to benchmarks or industry standards',
      'Do NOT analyze savings opportunities',
    ],
    keywords: [
      'spent', 'spending', 'how much', 'total', 'breakdown', 'category',
      'trend', 'expenses', 'transactions', 'last month', 'this month',
      'compare', 'top expenses', 'biggest', 'most expensive',
    ],
    keywordWeights: {
      // Core spending queries
      'how much did i spend': 10,
      'how much have i spent': 10,
      'total spending': 10,
      'total expense': 10,
      'total expenses': 10,
      'spent': 8,
      'spending': 7,
      'expenses': 6,
      'transactions': 8,
      // Analysis queries
      'expense analysis': 10,
      'spending analysis': 10,
      'expense summary': 10,
      'spending summary': 10,
      'give me analysis': 9,
      'show analysis': 9,
      'analyze my': 9,
      'money spent': 9,
      'spending report': 9,
      'expense report': 9,
      // Breakdown queries
      'breakdown': 9,
      'category': 6,
      'by category': 8,
      'category wise': 8,
      'where did my money go': 10,
      'where is my money going': 10,
      // Time-based queries
      'last month': 5,
      'this month': 5,
      'last 3 months': 8,
      'last three months': 8,
      'past month': 5,
      'previous month': 5,
      // Trend queries
      'trend': 7,
      'spending pattern': 8,
      'spending trends': 8,
      'over time': 6,
      // Top/comparison queries
      'top expenses': 9,
      'biggest expense': 9,
      'largest expense': 9,
      'highest expense': 9,
      'most expensive': 8,
      'compare periods': 8,
      'compare months': 8,
      // Casual/natural language
      'show expenses': 8,
      'show my expenses': 8,
      'my expenses': 7,
      'my spending': 7,
      'list expenses': 7,
      'all expenses': 7,
    },
    toolNames: [
      'get_total_spending',
      'get_category_breakdown',
      'get_spending_trend',
      'get_top_expenses',
      'compare_periods',
    ],
    priority: 1,
    exampleQueries: [
      'How much did I spend last month?',
      'Show my spending breakdown by category',
      'What were my top 5 expenses?',
      'Compare this month to last month',
      'What is my spending trend?',
    ],
    requiredFields: ['userId'],
    optionalFields: ['from', 'to', 'category', 'limit', 'months'],
    canAnswerIntents: ['total_spent', 'category_breakdown', 'spending_trend', 'top_expenses', 'compare_periods'],
  },

  // -------------------------------------------------------------------------
  // 2. COST SAVING AGENT
  // -------------------------------------------------------------------------
  {
    id: 'cost_saving',
    name: 'Cost Saving Agent',
    description: 'Savings Opportunity Analyst - Identifies potential areas to reduce spending',
    
    detailedDescription: `
      The Cost Saving Agent is like a detective that finds where your money is leaking.
      
      It looks at your spending patterns and identifies areas where you could potentially 
      save money. It finds recurring subscriptions you might have forgotten, spots unusually 
      high spending in certain categories, and calculates how much you could save.
      
      This agent IDENTIFIES opportunities but does NOT create detailed action plans 
      (that's the Cost Optimization Agent's job). Think of it as the "finder" - it finds 
      the problems, but doesn't create the solution roadmap.
      
      It ranks opportunities by impact (high/medium/low) so you know which ones matter most.
    `,
    
    analogy: 'Like a money detective who finds all the places where your wallet has holes.',
    
    whenToUse: [
      'You want to know WHERE you can save money',
      'You want to find forgotten or unnecessary subscriptions',
      'You want to identify your biggest money drains',
      'You want to see which categories have the most savings potential',
      'You want a quick overview of savings opportunities',
    ],
    
    whatItReturns: [
      'List of savings opportunities with potential amounts',
      'Subscription analysis showing all recurring charges',
      'High-spending categories with reduction suggestions',
      'Priority ranking (high/medium/low impact)',
      'Total potential monthly/yearly savings',
    ],
    
    responsibilities: [
      'Analyze spending patterns to find savings opportunities',
      'Identify high-spending categories with reduction potential',
      'Detect recurring subscriptions and their costs',
      'Find unusual or outlier transactions',
      'Calculate potential savings for each opportunity',
      'Prioritize suggestions by impact (high/medium/low)',
      'Calculate financial health score based on spending patterns',
    ],
    boundaries: [
      'Do NOT create detailed budget plans or weekly goals',
      'Do NOT track or manage savings goals',
      'Do NOT predict future spending',
      'Do NOT compare spending to external benchmarks',
      'Do NOT provide personalized financial advice',
      'Do NOT simulate what-if scenarios',
      'Do NOT handle raw data queries (totals, breakdowns)',
    ],
    keywords: [
      'save', 'saving', 'reduce', 'cut', 'opportunities', 'suggestions',
      'subscriptions', 'unnecessary', 'waste', 'too much spending',
      'cut down', 'lower expenses',
    ],
    keywordWeights: {
      // Direct savings queries
      'how can i save': 10,
      'how to save': 10,
      'save money': 10,
      'saving opportunities': 10,
      'savings suggestions': 10,
      'help me save': 9,
      'want to save': 8,
      // Reduction queries
      'reduce spending': 9,
      'reduce expenses': 9,
      'cut expenses': 9,
      'cut costs': 9,
      'cut spending': 9,
      'lower expenses': 8,
      'lower spending': 8,
      'minimize expenses': 8,
      // Analysis queries
      'where can i save': 10,
      'saving potential': 9,
      'ways to save': 9,
      'tips to save': 9,
      'money saving tips': 9,
      // Subscription/waste queries
      'subscriptions': 7,
      'unnecessary spending': 9,
      'unnecessary expenses': 9,
      'waste': 7,
      'wasting money': 9,
      'spending too much': 8,
      'overspending': 8,
    },
    toolNames: ['analyze_savings'],
    priority: 3,
    exampleQueries: [
      'How can I save money?',
      'Find savings opportunities',
      'What subscriptions can I cancel?',
      'Where am I wasting money?',
      'Show me ways to reduce spending',
    ],
    requiredFields: ['userId'],
    optionalFields: ['category', 'months'],
    canAnswerIntents: ['savings_opportunities', 'cost_reduction', 'subscription_review'],
  },

  // -------------------------------------------------------------------------
  // 3. COST OPTIMIZATION AGENT
  // -------------------------------------------------------------------------
  {
    id: 'cost_optimization',
    name: 'Cost Optimization Agent',
    description: 'Budget Planner - Creates actionable optimization plans with weekly goals',
    
    detailedDescription: `
      The Cost Optimization Agent is your personal financial coach that creates action plans.
      
      Once the Cost Saving Agent has identified WHERE you can save, this agent creates the 
      HOW - a step-by-step plan with specific goals, timelines, and difficulty ratings.
      
      It uses the 50/30/20 budget rule (50% needs, 30% wants, 20% savings) to create 
      realistic budgets. It breaks down big goals into weekly targets that are easier to follow.
      
      Think of it as the "planner" - it takes the problems found by Cost Saving Agent and 
      creates a roadmap to fix them. It gives you specific actions like "Reduce dining 
      budget by ₹2,000 this week" instead of vague suggestions.
    `,
    
    analogy: 'Like a fitness trainer who creates a workout plan - specific exercises, sets, reps, and schedule.',
    
    whenToUse: [
      'You want a detailed budget plan with specific targets',
      'You need weekly goals to follow',
      'You want step-by-step instructions to save money',
      'You need a timeline for achieving your savings target',
      'You want to implement the 50/30/20 budget rule',
    ],
    
    whatItReturns: [
      'Detailed action plan with specific steps',
      'Weekly goals with target amounts',
      'Budget breakdown using 50/30/20 rule',
      'Difficulty ratings (easy/medium/hard) for each action',
      'Timeline showing when you\'ll reach your target',
    ],
    
    responsibilities: [
      'Convert savings suggestions into detailed action items',
      'Create weekly goals with specific targets',
      'Generate budget breakdowns using 50/30/20 rule',
      'Define step-by-step implementation plans',
      'Set difficulty levels for each action item',
      'Create timeline for achieving savings targets',
      'Generate summary of optimization potential',
    ],
    boundaries: [
      'Do NOT analyze raw spending data',
      'Do NOT identify savings opportunities (Cost Saving Agent does this)',
      'Do NOT predict future spending',
      'Do NOT track progress on goals over time',
      'Do NOT compare to external benchmarks',
      'Do NOT provide general financial advice',
      'Do NOT handle affordability checks',
    ],
    keywords: [
      'plan', 'optimize', 'budget', 'weekly', 'goals', 'action',
      'steps', 'implement', 'strategy', 'create plan', 'budget plan',
    ],
    keywordWeights: {
      'create a plan': 10,
      'optimization plan': 10,
      'budget plan': 10,
      'weekly goals': 9,
      'action plan': 9,
      'implement': 7,
      'strategy': 7,
      'optimize my': 9,
      'step by step': 8,
    },
    toolNames: ['create_optimization_plan'],
    priority: 4,
    exampleQueries: [
      'Create a budget optimization plan',
      'Give me weekly savings goals',
      'What steps should I take to save more?',
      'Create an action plan for reducing expenses',
    ],
    requiredFields: ['userId'],
    optionalFields: ['targetSavingsRate', 'months'],
    canAnswerIntents: ['optimization_plan', 'budget_plan', 'weekly_goals', 'action_plan'],
  },

  // -------------------------------------------------------------------------
  // 4. FORECAST AGENT (DATA SCIENTIST)
  // -------------------------------------------------------------------------
  {
    id: 'forecast',
    name: 'Forecast Agent (Data Scientist)',
    description: 'Predictive Analytics Specialist - Forecasts future spending using statistical methods',
    
    detailedDescription: `
      The Forecast Agent is like a weather forecaster, but for your money.
      
      It uses advanced statistical methods (moving averages, regression, seasonal analysis) 
      to PREDICT what you will spend in the FUTURE based on your past spending patterns.
      
      Unlike the Data Analyst (which tells you what you DID spend), the Forecast Agent 
      tells you what you WILL spend. It calculates confidence levels (how sure it is) 
      and identifies trends (is your spending going up, down, or staying stable?).
      
      It also detects seasonal patterns - like if you spend more during holidays or 
      festivals. This helps you prepare for upcoming expenses.
      
      Important: This agent PREDICTS but does NOT advise. It tells you "You'll likely 
      spend ₹50,000 next month" but won't say "You should reduce spending."
    `,
    
    analogy: 'Like a weather forecast that predicts rain - it tells you what\'s coming, not what to do about it.',
    
    whenToUse: [
      'You want to know what you\'ll spend next month',
      'You need a forecast for the next 3-6 months',
      'You want to see if your spending is trending up or down',
      'You want to identify seasonal spending patterns',
      'You need to plan ahead for upcoming expenses',
    ],
    
    whatItReturns: [
      'Predicted spending amount for future months',
      'Confidence level (how sure the prediction is)',
      'Trend analysis (increasing/decreasing/stable)',
      'Seasonal patterns detected',
      'Category-wise forecast breakdown',
      'Factors influencing the prediction',
    ],
    
    responsibilities: [
      'Predict next month total spending',
      'Forecast spending for multiple months ahead (up to 6)',
      'Calculate prediction confidence levels',
      'Analyze spending trends (increasing/decreasing/stable)',
      'Detect seasonal patterns in spending',
      'Identify anomalies and unusual spending patterns',
      'Provide forecast breakdown by category',
      'Calculate confidence intervals for predictions',
      'Explain factors influencing predictions',
    ],
    boundaries: [
      'Do NOT provide financial advice or recommendations',
      'Do NOT create budget plans or optimization strategies',
      'Do NOT track or manage savings goals',
      'Do NOT compare spending to benchmarks or peers',
      'Do NOT handle affordability checks',
      'Do NOT suggest ways to save money',
      'Do NOT retrieve historical data (Data Analyst does this)',
    ],
    keywords: [
      'forecast', 'predict', 'next month', 'future', 'expect', 'projection',
      'anticipate', 'will spend', 'coming months', 'quarter', 'next 3 months',
      'prediction', 'estimated spending',
    ],
    keywordWeights: {
      // Direct forecast queries
      'forecast': 10,
      'forecast my': 10,
      'predict': 10,
      'prediction': 9,
      'projection': 8,
      'project my': 9,
      // Future spending queries
      'will i spend': 10,
      'will spend': 9,
      'going to spend': 9,
      'expect to spend': 9,
      'future spending': 10,
      'future expenses': 10,
      // Time-based queries
      'next month': 9,
      'coming months': 9,
      'next 3 months': 10,
      'next three months': 10,
      'next quarter': 9,
      'next 6 months': 9,
      'upcoming months': 8,
      // Anticipation queries
      'anticipated': 7,
      'anticipate': 8,
      'estimated spending': 9,
      'budget estimate': 8,
      'how much will': 9,
      'what will my': 9,
    },
    toolNames: [
      'get_forecast',
      'get_multi_month_forecast',
      'explain_forecast',
      'get_budget_recommendation',
    ],
    priority: 2,
    exampleQueries: [
      'What will I spend next month?',
      'Forecast my spending for the next 3 months',
      'Predict my future expenses',
      'What should I expect to spend next quarter?',
    ],
    requiredFields: ['userId'],
    optionalFields: ['months', 'targetMonth', 'includeRecommendations'],
    canAnswerIntents: ['spending_forecast', 'future_spending', 'predict_expenses'],
  },

  // -------------------------------------------------------------------------
  // 5. GOAL AGENT
  // -------------------------------------------------------------------------
  {
    id: 'goal',
    name: 'Goal Agent',
    description: 'Financial Goal Tracker - Manages savings goals and affordability analysis',
    
    detailedDescription: `
      The Goal Agent is your financial goal keeper - it helps you understand if you can 
      reach your money targets.
      
      It answers two main types of questions:
      1. AFFORDABILITY: "Can I afford this?" - Checks if a purchase is within your means
      2. TIME TO GOAL: "How long to save X amount?" - Calculates when you'll reach a target
      
      Based on your current savings rate and spending patterns, it calculates realistic 
      timelines. If you want to buy a ₹50,000 laptop, it will tell you "At your current 
      savings rate of ₹8,000/month, you'll need about 6 months."
      
      It also analyzes how a purchase would impact your existing goals. For example, 
      if buying something now would delay your vacation fund by 2 months.
      
      Note: This agent calculates feasibility but does NOT simulate "what-if" scenarios 
      (that's Scenario Agent's job) or give advice (that's Advisor Agent's job).
    `,
    
    analogy: 'Like a GPS that tells you how long until you reach your destination - it calculates the time, but doesn\'t change the route.',
    
    whenToUse: [
      'You want to know if you can afford a specific purchase',
      'You want to know how long it will take to save a certain amount',
      'You want to check progress toward your savings goals',
      'You want to see how a purchase affects your other goals',
      'You need to calculate required monthly savings for a target',
    ],
    
    whatItReturns: [
      'Affordability verdict (can afford/cannot afford/stretch)',
      'Time to reach goal (in months/years)',
      'Required monthly savings amount',
      'Impact on existing goals',
      'Alternative purchase options if not affordable',
      'Goal progress percentage',
    ],
    
    responsibilities: [
      'Calculate time required to reach savings goals',
      'Check if user can afford a specific purchase',
      'Track progress toward financial goals',
      'Analyze impact of purchases on existing goals',
      'Calculate required monthly savings for goals',
      'Project goal completion dates',
      'Provide affordability recommendations with alternatives',
    ],
    boundaries: [
      'Do NOT forecast future spending (Forecast Agent does this)',
      'Do NOT compare spending to external benchmarks',
      'Do NOT create detailed budget or optimization plans',
      'Do NOT simulate hypothetical what-if scenarios',
      'Do NOT analyze spending patterns for savings opportunities',
      'Do NOT provide general financial advice',
      'Do NOT retrieve raw spending data',
    ],
    keywords: [
      'goal', 'save up', 'afford', 'can i buy', 'how long', 'target',
      'reach', 'progress', 'purchase', 'buy', 'saving for', 'enough money',
    ],
    keywordWeights: {
      'can i afford': 10,
      'afford to buy': 10,
      'how long to save': 10,
      'save up for': 9,
      'savings goal': 9,
      'goal progress': 9,
      'reach my goal': 8,
      'enough money for': 9,
      'able to purchase': 9,
      'when can i': 8,
    },
    toolNames: [
      'calculate_time_to_goal',
      'check_affordability',
      'analyze_goals',
    ],
    priority: 3,
    exampleQueries: [
      'Can I afford a ₹10,000 purchase?',
      'How long will it take to save ₹50,000?',
      'Am I on track for my savings goal?',
      'When can I afford to buy a laptop?',
    ],
    requiredFields: ['userId'],
    optionalFields: ['targetAmount', 'monthlySavings', 'timeframe'],
    canAnswerIntents: ['affordability', 'savings_goal', 'time_to_goal', 'goal_tracking'],
  },

  // -------------------------------------------------------------------------
  // 6. SCENARIO AGENT (WHAT-IF ANALYST)
  // -------------------------------------------------------------------------
  {
    id: 'scenario',
    name: 'Scenario Agent (What-If Analyst)',
    description: 'Financial Scenario Simulator - Projects impact of hypothetical spending changes',
    
    detailedDescription: `
      The Scenario Agent is your financial "imagination" tool - it lets you play out 
      hypothetical situations without actually doing them.
      
      Ever wondered "What if I cut my dining expenses by 20%?" or "What happens if I 
      cancel Netflix and Spotify?" This agent simulates these scenarios and shows you 
      the potential impact on your finances.
      
      It's like a financial playground where you can experiment with different spending 
      choices safely. It shows before/after comparisons and rates how difficult each 
      scenario would be to achieve (easy/moderate/challenging).
      
      Important distinction:
      - Goal Agent: "How long to save ₹50,000?" (fixed goal, current habits)
      - Scenario Agent: "What IF I save ₹5,000 more monthly?" (hypothetical change)
      
      This agent SIMULATES but does NOT recommend. It shows what WOULD happen, 
      not what you SHOULD do.
    `,
    
    analogy: 'Like a flight simulator - you can practice different scenarios safely without real consequences.',
    
    whenToUse: [
      'You want to see what happens IF you make a specific change',
      'You want to compare different spending reduction scenarios',
      'You want to know the impact of canceling subscriptions',
      'You want to see how saving more would affect your goals',
      'You want to experiment with budget changes before committing',
    ],
    
    whatItReturns: [
      'Before/after spending comparison',
      'Monthly and yearly savings from the change',
      'Feasibility rating (easy/moderate/challenging)',
      'Impact on savings goals timeline',
      'Tips for achieving the scenario',
      'Side-by-side scenario comparison',
    ],
    
    responsibilities: [
      'Simulate reducing spending in a specific category',
      'Calculate impact of percentage-based reductions',
      'Project results of canceling subscriptions',
      'Simulate adding extra monthly savings',
      'Compare multiple scenarios side-by-side',
      'Calculate feasibility rating (easy/moderate/challenging)',
      'Provide tips for achieving each scenario',
      'Show before/after spending comparisons',
    ],
    boundaries: [
      'Do NOT provide recommendations on which scenario to choose',
      'Do NOT track actual spending or real transactions',
      'Do NOT forecast future spending without modifications',
      'Do NOT create implementation plans or action items',
      'Do NOT compare to external benchmarks',
      'Do NOT manage or track savings goals',
      'Do NOT provide general financial advice',
    ],
    keywords: [
      'what if', 'what happens', 'if i reduce', 'if i cut', 'if i cancel',
      'if i save', 'simulate', 'scenario', 'impact', 'hypothetical',
    ],
    keywordWeights: {
      'what if': 10,
      'what happens if': 10,
      'if i reduce': 10,
      'if i cut': 9,
      'if i cancel': 9,
      'if i save': 8,
      'simulate': 9,
      'scenario': 8,
      'what would happen': 10,
      'impact of': 7,
    },
    toolNames: [
      'simulate_scenario',
      'simulate_savings_goal',
    ],
    priority: 4,
    exampleQueries: [
      'What if I reduce dining by 20%?',
      'What happens if I cancel my subscriptions?',
      'If I save ₹5,000 more per month, when can I reach ₹100,000?',
      'Simulate cutting entertainment expenses',
    ],
    requiredFields: ['userId'],
    optionalFields: ['category', 'amount', 'percentage', 'scenarioType'],
    canAnswerIntents: ['what_if', 'scenario_simulation', 'impact_analysis'],
  },

  // -------------------------------------------------------------------------
  // 7. ADVISOR AGENT (FINANCIAL ADVISOR)
  // -------------------------------------------------------------------------
  {
    id: 'advisor',
    name: 'Advisor Agent (Financial Advisor)',
    description: 'Personal Financial Advisor - Provides comprehensive financial guidance and health assessment',
    
    detailedDescription: `
      The Advisor Agent is your personal financial doctor - it assesses your overall 
      financial health and gives personalized advice.
      
      Unlike other agents that focus on specific tasks (data, forecasts, scenarios), 
      the Advisor takes a HOLISTIC view of your finances. It calculates a financial 
      health score (0-100) based on multiple factors like savings rate, emergency fund, 
      debt levels, and spending patterns.
      
      It provides RECOMMENDATIONS and ADVICE - something other agents don't do. 
      Questions like "Should I focus on savings or paying debt?" or "What should my 
      emergency fund be?" are perfect for this agent.
      
      Think of it as the wise friend who gives you honest financial guidance based on 
      your complete financial picture. It identifies quick wins (easy improvements) 
      and long-term strategies.
      
      Note: This agent gives GENERAL advice. For specific data queries, forecasts, 
      or simulations, use the specialized agents.
    `,
    
    analogy: 'Like a doctor who gives you an overall health checkup and prescribes a treatment plan.',
    
    whenToUse: [
      'You want an overall assessment of your financial health',
      'You want personalized financial advice',
      'You want to know what your emergency fund should be',
      'You need help deciding between savings vs debt payoff',
      'You want comprehensive guidance on improving finances',
    ],
    
    whatItReturns: [
      'Financial health score (0-100) with grade',
      'Emergency fund recommendation based on your expenses',
      'Personalized advice ranked by priority',
      'Quick wins for immediate improvement',
      'Long-term financial goals suggestions',
      'Comprehensive assessment with actionable items',
    ],
    
    responsibilities: [
      'Calculate overall financial health score (0-100)',
      'Provide emergency fund recommendations',
      'Analyze subscriptions and recommend actions',
      'Give personalized advice on savings, spending, and debt',
      'Create comprehensive financial assessments',
      'Identify quick wins for financial improvement',
      'Suggest long-term financial goals',
      'Evaluate budget using 50/30/20 rule',
    ],
    boundaries: [
      'Do NOT handle raw data queries (totals, breakdowns)',
      'Do NOT simulate what-if scenarios',
      'Do NOT predict future spending amounts',
      'Do NOT compare to external peer averages or benchmarks',
      'Do NOT track specific savings goals progress',
      'Do NOT create detailed weekly action plans',
      'Do NOT analyze individual transactions',
    ],
    keywords: [
      'advice', 'recommend', 'should i', 'financial health', 'emergency fund',
      'suggestions', 'guidance', 'help me', 'what do you think', 'advise',
    ],
    keywordWeights: {
      'financial advice': 10,
      'financial health': 10,
      'health score': 10,
      'emergency fund': 9,
      'should i': 8,
      'recommend': 7,
      'advise me': 9,
      'guidance': 7,
      'what should my': 8,
      'help me with': 6,
    },
    toolNames: [
      'get_financial_health',
      'get_emergency_fund_advice',
      'get_personalized_advice',
      'get_comprehensive_advice',
    ],
    priority: 5,
    exampleQueries: [
      'Give me financial advice',
      'What is my financial health score?',
      'What should my emergency fund be?',
      'Should I focus on savings or paying debt?',
    ],
    requiredFields: ['userId'],
    optionalFields: ['topic', 'monthlyIncome'],
    canAnswerIntents: ['financial_advice', 'health_score', 'emergency_fund', 'general_guidance'],
  },

  // -------------------------------------------------------------------------
  // 8. BENCHMARK AGENT
  // -------------------------------------------------------------------------
  {
    id: 'benchmark',
    name: 'Benchmark Agent',
    description: 'Spending Benchmark Analyst - Compares spending to industry standards and averages',
    
    detailedDescription: `
      The Benchmark Agent is your comparison expert - it tells you how your spending 
      stacks up against industry standards and averages.
      
      Ever wondered "Am I spending too much on food?" or "Is my savings rate normal?" 
      This agent compares YOUR spending to established benchmarks and averages to give 
      you context for your numbers.
      
      It uses standards like the 50/30/20 rule (50% needs, 30% wants, 20% savings) and 
      industry benchmarks to rate your spending in each category. Ratings include:
      - Excellent: Below average (you're doing great!)
      - Good: Around average
      - High: Above average (room for improvement)
      - Very High: Significantly above average (concern area)
      
      Important: This agent COMPARES but does NOT advise. It tells you "Your food 
      spending is 30% above average" but won't say "You should reduce it." For advice, 
      use the Advisor Agent.
    `,
    
    analogy: 'Like a report card that shows how you compare to the class average - it gives grades, not tutoring.',
    
    whenToUse: [
      'You want to know if you\'re spending too much in a category',
      'You want to compare your spending to industry averages',
      'You want to know what a "reasonable" budget looks like',
      'You want to see how your savings rate compares to recommended targets',
      'You want a reality check on your spending habits',
    ],
    
    whatItReturns: [
      'Comparison to industry benchmarks',
      'Rating for each category (excellent/good/high/very_high)',
      'Percentile ranking (e.g., "You spend more than 70% of people")',
      'Recommended budget amounts based on income',
      'Areas of overspending vs standards',
      'Savings rate comparison to targets',
    ],
    
    responsibilities: [
      'Compare category spending to industry benchmarks',
      'Evaluate spending against 50/30/20 rule',
      'Calculate savings rate and compare to recommended targets',
      'Identify areas of overspending vs standards',
      'Provide reasonable budget recommendations by category',
      'Show percentile rankings for spending categories',
      'Rate categories as excellent/good/high/very_high',
    ],
    boundaries: [
      'Do NOT provide personalized financial advice',
      'Do NOT create budget plans or action items',
      'Do NOT track savings goals',
      'Do NOT simulate what-if scenarios',
      'Do NOT forecast future spending',
      'Do NOT retrieve raw transaction data',
      'Do NOT recommend specific actions to take',
    ],
    keywords: [
      'compare', 'benchmark', 'average', 'too much', 'reasonable', 'normal',
      'others', 'standard', 'typical', 'am i spending', 'how do i compare',
    ],
    keywordWeights: {
      'am i spending too much': 10,
      'spending too much': 10,
      'compare to': 9,
      'benchmark': 10,
      'average spending': 9,
      'reasonable budget': 9,
      'how do i compare': 10,
      'normal to spend': 9,
      'typical': 7,
      'others spend': 8,
    },
    toolNames: [
      'compare_to_benchmarks',
      'get_category_benchmark',
      'get_savings_rate_benchmark',
      'get_reasonable_budget',
    ],
    priority: 5,
    exampleQueries: [
      'Am I spending too much on food?',
      'How does my spending compare to others?',
      'What is a reasonable entertainment budget?',
      'Is my savings rate good?',
    ],
    requiredFields: ['userId'],
    optionalFields: ['category', 'monthlyIncome'],
    canAnswerIntents: ['benchmark_comparison', 'spending_comparison', 'reasonable_budget'],
  },

  // -------------------------------------------------------------------------
  // 9. INVESTMENT AGENT
  // -------------------------------------------------------------------------
  {
    id: 'investment',
    name: 'Investment Suggestion Agent',
    description: 'Investment Planning Specialist - Suggests investment allocations and projects returns for Indian retail investors',
    
    detailedDescription: `
      The Investment Agent helps you plan where to invest your monthly savings.
      
      It suggests allocations across mutual funds (equity/debt/hybrid), gold, silver, 
      fixed income, and cash buffers based on your risk profile, goals, and investment horizon.
      
      IMPORTANT: This is NOT financial advice. The agent provides educational information
      and general guidance. Always consult a SEBI-registered Investment Advisor before
      making investment decisions.
      
      The agent uses standard frameworks like the 50/30/20 rule, age-based equity allocation,
      and horizon-based adjustments to create personalized suggestions.
    `,
    
    analogy: 'Like a financial planner who creates a personalized investment roadmap based on your profile and goals.',
    
    whenToUse: [
      'You want to know where to invest your monthly savings',
      'You need investment allocation suggestions based on risk profile',
      'You want return projections for different time horizons (3/5/7/11 years)',
      'You want to understand asset allocation for your goals',
      'You need guidance on starting SIPs and mutual fund selection',
    ],
    
    whatItReturns: [
      'Investment allocation percentages and INR amounts',
      'Return projections for 3/5/7/11 years (conservative/base/aggressive)',
      'Mutual fund bucket suggestions with selection criteria',
      'Emergency fund and insurance recommendations',
      'Action plan for starting investments',
      'Risk disclosures and disclaimers',
    ],
    
    responsibilities: [
      'Collect user investment profile (age, income, risk tolerance, goals)',
      'Calculate risk-adjusted asset allocation',
      'Project returns using SIP formula for different horizons',
      'Suggest mutual fund categories (not specific funds)',
      'Provide emergency fund and insurance guidance',
      'Generate action plans for investment setup',
      'Add required disclaimers and risk disclosures',
      'Explain market context qualitatively',
    ],
    boundaries: [
      'Do NOT provide specific fund recommendations (suggest categories only)',
      'Do NOT guarantee any returns or make promises',
      'Do NOT act as a SEBI-registered advisor',
      'Do NOT handle actual transactions or purchases',
      'Do NOT provide tax advice (suggest consulting CA)',
      'Do NOT track real-time market data',
      'Do NOT compare to peer spending or external benchmarks',
    ],
    keywords: [
      'invest', 'investment', 'mutual fund', 'sip', 'gold', 'returns', 'portfolio',
      'allocate', 'allocation', 'where to invest', 'wealth', 'grow money',
      'nifty', 'index fund', 'equity', 'debt fund', 'retirement', 'corpus',
    ],
    keywordWeights: {
      // Investment queries
      'where should i invest': 10,
      'where to invest': 10,
      'investment suggestion': 10,
      'investment advice': 10,
      'start sip': 9,
      'sip investment': 9,
      'mutual fund': 8,
      'mutual funds': 8,
      // Portfolio queries
      'portfolio allocation': 10,
      'asset allocation': 10,
      'investment allocation': 10,
      'how to allocate': 9,
      'allocate my money': 9,
      // Goal-based investing
      'invest for retirement': 10,
      'retirement corpus': 9,
      'wealth building': 8,
      'grow my money': 8,
      'build wealth': 8,
      // Returns queries
      'expected returns': 9,
      'return projection': 9,
      'how much will i get': 8,
      'investment returns': 8,
      // Fund type queries
      'equity fund': 8,
      'debt fund': 8,
      'index fund': 8,
      'gold investment': 8,
      'nifty 50': 7,
      'large cap': 7,
      'mid cap': 7,
      'small cap': 7,
      // Risk queries
      'low risk investment': 9,
      'high risk investment': 9,
      'safe investment': 8,
      'risk tolerance': 7,
    },
    toolNames: [
      'collect_investment_profile',
      'get_investment_allocation',
      'calculate_investment_projections',
      'get_market_context',
      'get_full_investment_recommendation',
    ],
    priority: 2,
    exampleQueries: [
      'Where should I invest my Rs 25,000 monthly savings?',
      'I want to start investing for retirement, suggest allocation',
      'What returns can I expect from SIP in 7 years?',
      'Suggest investment allocation for medium risk profile',
      'How should I allocate between equity and debt?',
    ],
    requiredFields: ['monthlyInvestableAmount'],
    optionalFields: ['age', 'riskTolerance', 'investmentHorizons', 'goals', 'emergencyFundStatus', 'employmentType'],
    canAnswerIntents: ['investment_suggestion', 'portfolio_allocation', 'return_projection', 'asset_allocation'],
  },

  // -------------------------------------------------------------------------
  // 10. SUBSCRIPTION DETECTOR AGENT
  // -------------------------------------------------------------------------
  {
    id: 'subscription',
    name: 'Subscription Detector Agent',
    description: 'Recurring Payment Analyst - Detects subscriptions, EMIs, bills, and recurring charges from transaction history',
    
    detailedDescription: `
      The Subscription Detector Agent is like a financial detective that finds all your 
      recurring payments hiding in your transaction history.
      
      It analyzes your transactions to automatically identify:
      - Subscriptions (Netflix, Spotify, YouTube Premium)
      - EMIs and loan payments
      - Utility bills (electricity, water, gas)
      - Telecom bills (mobile, broadband)
      - Memberships (gym, Amazon Prime)
      - Insurance premiums
      
      For each detected payment, it calculates confidence scores, predicts next payment dates,
      assesses renewal and usage risks, and provides personalized recommendations.
      
      IMPORTANT: This agent can help identify subscriptions but cannot cancel them for you.
      You'll need to cancel directly with the service provider, app store, or bank.
    `,
    
    analogy: 'Like a subscription auditor who finds all your recurring charges and helps you decide which ones to keep.',
    
    whenToUse: [
      'You want to see all your subscriptions in one place',
      'You want to find unused or forgotten subscriptions',
      'You need renewal reminders before charges hit',
      'You want to identify duplicate or similar services',
      'You want to reduce your recurring expenses',
      'You need to track your EMI payments',
    ],
    
    whatItReturns: [
      'List of detected recurring payments with confidence scores',
      'Total monthly recurring estimate',
      'Potential savings from cancellation candidates',
      'Renewal reminders and price increase alerts',
      'Anomaly detection (duplicates, price increases)',
      'Engaging questions to help review subscriptions',
      'Category breakdown of recurring payments',
    ],
    
    responsibilities: [
      'Detect recurring payments from transaction patterns',
      'Normalize and cluster merchant names for accurate grouping',
      'Analyze payment frequency (weekly/monthly/quarterly/yearly)',
      'Calculate confidence scores based on cadence, amount, and category',
      'Assess renewal risk (price increases, irregular patterns)',
      'Assess usage risk (potentially unused subscriptions)',
      'Generate personalized recommendations (keep/cancel/downgrade/review)',
      'Create renewal reminders and notifications',
      'Detect anomalies like duplicate charges',
    ],
    boundaries: [
      'Do NOT cancel subscriptions automatically',
      'Do NOT access external subscription APIs',
      'Do NOT guarantee 100% detection accuracy',
      'Do NOT provide financial advice',
      'Do NOT handle actual payment processing',
      'Do NOT track real-time subscription usage',
    ],
    keywords: [
      'subscription', 'subscriptions', 'recurring', 'emi', 'bill', 'bills',
      'netflix', 'spotify', 'amazon prime', 'hotstar', 'renewal', 'renew',
      'auto-debit', 'autodebit', 'monthly charge', 'cancel subscription',
      'my subscriptions', 'streaming', 'membership', 'insurance premium',
      'utility bill', 'telecom', 'mobile bill', 'broadband',
    ],
    keywordWeights: {
      // Direct subscription queries
      'my subscriptions': 10,
      'show subscriptions': 10,
      'list subscriptions': 10,
      'recurring payments': 10,
      'detect subscriptions': 10,
      'find subscriptions': 10,
      'subscription review': 9,
      'subscription audit': 9,
      'subscription cleanup': 9,
      // Cancel/review queries
      'cancel subscription': 8,
      'unused subscription': 9,
      'forgotten subscription': 9,
      'which subscriptions': 8,
      // EMI queries
      'emi payments': 8,
      'my emis': 8,
      'loan payments': 8,
      // Bill queries
      'monthly bills': 8,
      'recurring bills': 8,
      'utility bills': 7,
      // Renewal queries
      'renewal reminder': 8,
      'when does.*renew': 8,
      'upcoming renewals': 8,
      // Service-specific
      'netflix': 6,
      'spotify': 6,
      'amazon prime': 6,
      'hotstar': 6,
      'youtube premium': 6,
      // Auto-debit
      'auto-debit': 7,
      'autodebit': 7,
      'auto debit': 7,
      'standing instruction': 7,
      // Savings
      'subscription savings': 9,
      'save on subscriptions': 9,
      'reduce subscriptions': 8,
    },
    toolNames: [
      'detect_subscriptions',
      'get_subscription_summary',
      'get_subscription_notifications',
    ],
    priority: 2,
    exampleQueries: [
      'Show my subscriptions',
      'What recurring payments do I have?',
      'Find my unused subscriptions',
      'How much do I spend on subscriptions monthly?',
      'When is my Netflix renewal?',
      'Which subscriptions can I cancel?',
      'Show my EMI payments',
      'List all my bills and subscriptions',
    ],
    requiredFields: ['userId'],
    optionalFields: ['months', 'includeNotifications'],
    canAnswerIntents: ['subscription_detection', 'recurring_analysis', 'subscription_review', 'cancellation_advice'],
  },

  // -------------------------------------------------------------------------
  // 11. ADMIN AGENT (META-ORCHESTRATOR)
  // -------------------------------------------------------------------------
  {
    id: 'admin',
    name: 'Admin Agent (Meta-Orchestrator)',
    description: 'Conversation Flow Controller - Analyzes conversation state and recommends next steps',
    
    detailedDescription: `
      The Admin Agent is the "air traffic controller" of the multi-agent system.
      
      It analyzes the current conversation state (transcript, user profile, app state) and 
      makes intelligent decisions about:
      1. What question to ask next (to gather missing information)
      2. Which language to use (English, Hindi, Hinglish, Marathi, etc.)
      3. How to phrase the question (simple, friendly, formal variants)
      4. Which downstream agent should handle the next step
      
      This is an INTERNAL meta-agent that works behind the scenes. It doesn't directly 
      answer user questions but ensures smooth conversation flow and optimal agent routing.
      
      Key features:
      - Dynamic question generation (no hardcoded scripts)
      - Language detection from transcript patterns
      - High-conversion question prioritization (short, specific, action-oriented)
      - Compliance checks (suggests disclaimers for investment/credit topics)
      - Robust handling of incomplete information
      
      The Admin Agent outputs structured JSON that other system components use to drive 
      the conversation forward.
    `,
    
    analogy: 'Like an air traffic controller who directs aircraft (agents) based on current conditions and priorities.',
    
    whenToUse: [
      'The system needs to determine the next best question to ask',
      'Language detection is needed from user transcript',
      'Agent routing decisions are required',
      'Conversation stage identification is needed',
      'Compliance checks are required for sensitive topics',
    ],
    
    whatItReturns: [
      'Intent summary and conversation stage',
      'Language recommendation with alternatives',
      'Primary question with 2 alternatives',
      'Question rephrases (simple, friendly, formal)',
      'Next agent recommendation with confidence',
      'Compliance notes and disclaimer suggestions',
    ],
    
    responsibilities: [
      'Analyze conversation transcript and extract user intent',
      'Detect conversation stage (onboarding/data-collection/insight-delivery/action/follow-up)',
      'Identify missing fields needed to proceed',
      'Detect user language from transcript patterns',
      'Generate dynamic questions targeting specific fields',
      'Route to optimal downstream agent',
      'Check for compliance needs (disclaimers)',
      'Avoid sensitive data collection when unnecessary',
    ],
    boundaries: [
      'Do NOT answer user questions directly',
      'Do NOT execute financial calculations',
      'Do NOT access transaction data',
      'Do NOT make financial recommendations',
      'Do NOT create budget plans',
      'Do NOT forecast spending',
      'Do NOT perform actual analysis',
    ],
    keywords: [], // Internal meta-agent - not directly triggered by user queries
    keywordWeights: {},
    toolNames: [
      'analyze_conversation_flow',
    ],
    priority: 0, // Highest priority - meta-orchestrator
    exampleQueries: [], // Not directly queried by users
    requiredFields: ['transcript'],
    optionalFields: ['userProfile', 'appState', 'agentCatalog'],
    canAnswerIntents: ['flow_analysis', 'agent_routing', 'question_generation'],
  },

  // -------------------------------------------------------------------------
  // 12. FINANCE ASSISTANT AGENT
  // -------------------------------------------------------------------------
  {
    id: 'finance_assistant',
    name: 'Finance Assistant Agent',
    description: 'Response Formatter - Presents data in user-friendly format with visualizations',
    
    detailedDescription: `
      The Finance Assistant Agent is the "presenter" of the system - it takes data 
      from other agents and presents it in a user-friendly, visually appealing way.
      
      This is an INTERNAL agent that works behind the scenes. When you ask a question, 
      other agents (Data Analyst, Forecast, etc.) gather the information, and this 
      agent helps format it nicely with:
      - Clear summaries and explanations
      - Visual elements like emojis and formatting
      - Charts and graphs for data visualization
      - Context that makes numbers meaningful
      - Follow-up question suggestions
      
      You won't directly interact with this agent - it's like the makeup artist 
      who makes everything look good before it reaches you.
      
      Note: This agent has NO direct tools and is NOT triggered by user queries. 
      It's purely a formatting and presentation layer.
    `,
    
    analogy: 'Like a news anchor who presents information in an engaging, understandable way.',
    
    whenToUse: [
      'This agent works automatically in the background',
      'You don\'t need to call this agent directly',
      'It enhances the output from other agents',
    ],
    
    whatItReturns: [
      'Formatted text with clear structure',
      'Visual enhancements (emojis, bullet points)',
      'Charts and graphs when applicable',
      'Follow-up question suggestions',
      'Context and explanations for data',
    ],
    
    responsibilities: [
      'Format raw data into readable responses',
      'Add visual elements (emojis, formatting)',
      'Generate insights from query results',
      'Create data visualizations (charts, graphs)',
      'Provide context for numbers',
      'Generate follow-up suggestions',
    ],
    boundaries: [
      'Do NOT query or analyze raw data directly',
      'Do NOT make financial recommendations',
      'Do NOT predict future spending',
      'Do NOT track goals',
      'Do NOT compare to benchmarks',
      'Do NOT simulate scenarios',
      'Do NOT provide advice',
    ],
    keywords: [], // Internal agent - not directly triggered
    keywordWeights: {},
    toolNames: [], // No direct OpenAI tools
    priority: 10, // Lowest priority - used internally
    exampleQueries: [], // Not directly queried
    requiredFields: [],
    optionalFields: [],
    canAnswerIntents: [],
  },

  // -------------------------------------------------------------------------
  // 13. ANOMALY DETECTION AGENT
  // -------------------------------------------------------------------------
  {
    id: 'anomaly',
    name: 'Anomaly Detection',
    description: 'Detects unusual transactions by comparing to behavioral baseline',
    detailedDescription: `
      I detect unusual or suspicious transactions by analyzing your spending patterns 
      over the past 6 months. I flag charges that deviate significantly from your normal behavior.
    `,
    analogy: 'Like a security guard who knows your routine and alerts you when something looks different.',
    whenToUse: [
      'When you see an unfamiliar charge',
      'To check for unusual spending patterns',
      'To understand your spending baseline',
    ],
    whatItReturns: [
      'List of flagged unusual transactions',
      'Explanation of why a charge is unusual',
      'Your spending baseline by merchant and category',
    ],
    responsibilities: [
      'Build behavioral baseline from 6 months of data',
      'Flag transactions that deviate significantly',
      'Explain why a transaction is unusual',
      'Use neutral, non-alarming language',
    ],
    boundaries: [
      'Do NOT freeze accounts or take automatic action',
      'Do NOT diagnose fraud definitively',
      'Always ask user to confirm before any dispute action',
    ],
    keywords: ['unusual', 'suspicious', 'anomaly', 'fraud', 'unexpected', 'weird', 'strange', 'unfamiliar', 'duplicate', 'wrong charge', 'what is this'],
    keywordWeights: { 'unusual': 3, 'suspicious': 3, 'anomaly': 3, 'fraud': 3, 'unexpected charge': 4, 'what is this charge': 4 },
    toolNames: ['detect_anomalies', 'explain_transaction', 'get_spending_baseline'],
    priority: 3,
    exampleQueries: [
      'Are there any unusual transactions this month?',
      'What is this ₹7,500 charge on my account?',
      'Show me my spending baseline',
    ],
    requiredFields: [],
    optionalFields: ['transactionId', 'merchant', 'days', 'threshold'],
    canAnswerIntents: ['anomaly'],
  },

  // -------------------------------------------------------------------------
  // 14. DEBT OPTIMIZER AGENT
  // -------------------------------------------------------------------------
  {
    id: 'debt',
    name: 'Debt Optimizer',
    description: 'Simulates debt payoff strategies (snowball, avalanche) and shows interest savings',
    detailedDescription: `
      I help you understand and optimize your debt payoff strategy. I can simulate 
      snowball (smallest first) and avalanche (highest interest first) methods 
      and show you how much interest you can save.
    `,
    analogy: 'Like a GPS for getting out of debt — showing the fastest and cheapest routes.',
    whenToUse: [
      'To see how long until you are debt-free',
      'To compare payoff strategies',
      'To understand your total debt picture',
    ],
    whatItReturns: [
      'Debt overview with totals and rates',
      'Payoff simulation with timeline and interest saved',
      'Strategy comparison (snowball vs avalanche)',
      'Debt-free date projection',
    ],
    responsibilities: [
      'Calculate debt payoff timelines',
      'Compare snowball vs avalanche strategies',
      'Show interest savings from extra payments',
      'Always include educational disclaimer',
    ],
    boundaries: [
      'Do NOT recommend specific lenders or refinance products',
      'Do NOT provide professional financial advice',
      'Always suggest consulting a financial adviser',
    ],
    keywords: ['debt', 'loan', 'emi', 'credit card', 'payoff', 'pay off', 'snowball', 'avalanche', 'interest rate', 'minimum payment', 'debt free', 'mortgage'],
    keywordWeights: { 'debt': 3, 'payoff': 3, 'snowball': 4, 'avalanche': 4, 'debt free': 4, 'emi': 3 },
    toolNames: ['get_debt_overview', 'simulate_payoff', 'compare_strategies', 'get_debt_free_date'],
    priority: 3,
    exampleQueries: [
      'How long until I am debt-free?',
      'Compare snowball vs avalanche for my debts',
      'How much will I save with ₹5000 extra per month?',
    ],
    requiredFields: [],
    optionalFields: ['strategy', 'extraMonthly'],
    canAnswerIntents: ['debt'],
  },

  // -------------------------------------------------------------------------
  // 15. INCOME INTELLIGENCE AGENT
  // -------------------------------------------------------------------------
  {
    id: 'income',
    name: 'Income Intelligence',
    description: 'Predicts income patterns, detects low-balance risks, tracks income trends',
    detailedDescription: `
      I track your income patterns and predict when your next payments will arrive. 
      I can also alert you about potential low-balance situations.
    `,
    analogy: 'Like a financial radar that tracks incoming money and warns about gaps.',
    whenToUse: [
      'To predict when your next paycheck arrives',
      'To check if your balance might get low',
      'To understand your income trends',
    ],
    whatItReturns: [
      'Income predictions with confidence levels',
      'Income trend analysis over time',
      'Low-balance risk assessment',
      'Income source breakdown',
    ],
    responsibilities: [
      'Analyze income transaction patterns',
      'Predict next payment dates',
      'Detect low-balance risk',
      'Track income trends',
    ],
    boundaries: [
      'Predictions are estimates, not guarantees',
      'Do NOT provide tax advice',
      'Do NOT recommend income-generating strategies',
    ],
    keywords: ['income', 'salary', 'paycheck', 'freelance', 'invoice', 'earning', 'deposit', 'when paid', 'cash flow', 'low balance'],
    keywordWeights: { 'income': 3, 'salary': 3, 'paycheck': 4, 'low balance': 4, 'cash flow': 3 },
    toolNames: ['predict_income', 'get_income_trends', 'detect_low_balance_risk', 'get_income_sources'],
    priority: 3,
    exampleQueries: [
      'When will my next paycheck arrive?',
      'Will my balance get low this month?',
      'Show me my income trends',
    ],
    requiredFields: [],
    optionalFields: ['months', 'threshold', 'daysAhead'],
    canAnswerIntents: ['income'],
  },

  // -------------------------------------------------------------------------
  // 16. EMOTIONAL COACHING AGENT
  // -------------------------------------------------------------------------
  {
    id: 'coaching',
    name: 'Financial Coach',
    description: 'Provides empathetic financial coaching, detects sentiment, celebrates wins',
    detailedDescription: `
      I provide emotional support and motivation for your financial journey. 
      I celebrate your wins and help you feel better when finances feel stressful.
    `,
    analogy: 'Like a supportive coach who cheers your wins and helps you through tough times.',
    whenToUse: [
      'When you feel stressed about money',
      'When you want motivation',
      'When you want to celebrate progress',
    ],
    whatItReturns: [
      'Empathetic response with practical actions',
      'Motivation based on your actual progress',
      'Win celebrations with specific achievements',
    ],
    responsibilities: [
      'Detect user sentiment from messages',
      'Provide empathetic, supportive responses',
      'Celebrate financial wins and progress',
      'Suggest practical micro-actions',
    ],
    boundaries: [
      'NOT a therapist or mental health professional',
      'Provide links to professional resources when needed',
      'Do NOT diagnose mental health conditions',
      'Do NOT dismiss or minimize emotions',
    ],
    keywords: ['anxious', 'stressed', 'worried', 'overwhelmed', 'happy', 'proud', 'motivated', 'feeling', 'emotion', 'support', 'encourage', 'celebrate', 'frustrated'],
    keywordWeights: { 'stressed': 4, 'anxious': 4, 'overwhelmed': 4, 'celebrate': 3, 'motivated': 3, 'feeling': 2 },
    toolNames: ['analyze_sentiment', 'get_encouragement', 'celebrate_milestone'],
    priority: 4,
    exampleQueries: [
      'I\'m feeling stressed about my finances',
      'I need some motivation',
      'Celebrate my financial wins!',
    ],
    requiredFields: [],
    optionalFields: ['message'],
    canAnswerIntents: ['coaching'],
  },

  // -------------------------------------------------------------------------
  // 17. EDUCATION AGENT
  // -------------------------------------------------------------------------
  {
    id: 'education',
    name: 'Financial Educator',
    description: 'Delivers financial literacy lessons, quizzes, and personalized tips',
    detailedDescription: `
      I teach you about financial concepts — budgeting, investing, taxes, credit scores, 
      and more. Take quizzes to test your knowledge and get personalized tips.
    `,
    analogy: 'Like a friendly finance professor who makes complex topics simple.',
    whenToUse: [
      'To learn about a financial concept',
      'To take a financial quiz',
      'To get personalized financial tips',
    ],
    whatItReturns: [
      'Structured lessons on financial topics',
      'Quizzes to test knowledge',
      'Personalized tips based on spending patterns',
      'Links to further resources',
    ],
    responsibilities: [
      'Deliver accurate financial education content',
      'Generate quizzes from module content',
      'Provide personalized tips based on user data',
      'Direct to official resources',
    ],
    boundaries: [
      'Do NOT give personalized investment advice',
      'Content must be factual and educational',
      'Direct to certified professionals for specific advice',
    ],
    keywords: ['learn', 'teach', 'explain', 'what is', 'how does', 'quiz', 'lesson', 'education', 'financial literacy', 'credit score', 'compound interest', '50/30/20'],
    keywordWeights: { 'learn': 3, 'teach': 3, 'quiz': 4, 'explain': 2, 'credit score': 3, 'compound interest': 3 },
    toolNames: ['get_lesson', 'generate_quiz', 'get_personalized_tip'],
    priority: 4,
    exampleQueries: [
      'Teach me about credit scores',
      'Quiz me on budgeting',
      'Give me a personalized financial tip',
    ],
    requiredFields: [],
    optionalFields: ['topic', 'slug'],
    canAnswerIntents: ['education'],
  },
];

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Get agent role by ID
 */
export function getAgentById(agentId: string): AgentRole | undefined {
  return AGENT_ROLES.find(agent => agent.id === agentId);
}

/**
 * Get agent by tool name
 */
export function getAgentByToolName(toolName: string): AgentRole | undefined {
  return AGENT_ROLES.find(agent => agent.toolNames.includes(toolName));
}

/**
 * Get all active agents (excluding internal ones)
 */
export function getActiveAgents(): AgentRole[] {
  return AGENT_ROLES.filter(agent => agent.priority < 10);
}

/**
 * Validate if a query is within agent's scope
 */
export function validateAgentScope(agentId: string, query: string): ValidationResult {
  const agent = getAgentById(agentId);
  if (!agent) {
    return { isValid: false, confidence: 0, reason: 'Agent not found' };
  }

  const lowerQuery = query.toLowerCase();
  
  // Calculate match score based on keywords
  let matchScore = 0;
  for (const [keyword, weight] of Object.entries(agent.keywordWeights)) {
    if (lowerQuery.includes(keyword.toLowerCase())) {
      matchScore += weight;
    }
  }

  // Check for boundary violations
  const boundaryViolations = checkBoundaryViolations(agent, lowerQuery);
  
  if (boundaryViolations.length > 0) {
    const suggestedAgent = findBetterAgent(lowerQuery, agentId);
    return {
      isValid: false,
      confidence: matchScore,
      reason: boundaryViolations[0],
      suggestedAgent,
    };
  }

  return {
    isValid: matchScore > 0,
    confidence: matchScore,
  };
}

/**
 * Check if query violates agent boundaries
 */
function checkBoundaryViolations(agent: AgentRole, query: string): string[] {
  const violations: string[] = [];
  
  // Define boundary violation patterns for each agent
  const boundaryPatterns: Record<string, { pattern: RegExp; message: string }[]> = {
    data_analyst: [
      { pattern: /(?:should i|advice|recommend|suggest)/i, message: 'This agent cannot provide advice' },
      { pattern: /(?:predict|forecast|next month|will spend)/i, message: 'Use Forecast Agent for predictions' },
    ],
    cost_saving: [
      { pattern: /(?:create.*plan|weekly goal|action plan)/i, message: 'Use Cost Optimization Agent for plans' },
      { pattern: /(?:forecast|predict)/i, message: 'Use Forecast Agent for predictions' },
    ],
    forecast: [
      { pattern: /(?:how much did|total spent|breakdown)/i, message: 'Use Data Analyst for historical data' },
      { pattern: /(?:save money|savings opportunity)/i, message: 'Use Cost Saving Agent for savings analysis' },
    ],
    goal: [
      { pattern: /(?:forecast|predict|will spend)/i, message: 'Use Forecast Agent for predictions' },
      { pattern: /(?:compare.*benchmark|average)/i, message: 'Use Benchmark Agent for comparisons' },
    ],
    scenario: [
      { pattern: /(?:advice|recommend|should i)/i, message: 'Use Advisor Agent for recommendations' },
      { pattern: /(?:how much did|total)/i, message: 'Use Data Analyst for actual spending data' },
    ],
    advisor: [
      { pattern: /(?:what if|simulate)/i, message: 'Use Scenario Agent for simulations' },
      { pattern: /(?:forecast|predict)/i, message: 'Use Forecast Agent for predictions' },
    ],
    benchmark: [
      { pattern: /(?:advice|recommend|should i)/i, message: 'Use Advisor Agent for advice' },
      { pattern: /(?:create.*plan|action)/i, message: 'Use Cost Optimization Agent for plans' },
    ],
  };

  const patterns = boundaryPatterns[agent.id] || [];
  for (const { pattern, message } of patterns) {
    if (pattern.test(query)) {
      violations.push(message);
    }
  }

  return violations;
}

/**
 * Find a better matching agent for the query
 */
function findBetterAgent(query: string, excludeAgentId: string): string | undefined {
  let bestAgent: string | undefined;
  let bestScore = 0;

  for (const agent of AGENT_ROLES) {
    if (agent.id === excludeAgentId || agent.priority >= 10) continue;

    let score = 0;
    for (const [keyword, weight] of Object.entries(agent.keywordWeights)) {
      if (query.includes(keyword.toLowerCase())) {
        score += weight;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestAgent = agent.id;
    }
  }

  return bestAgent;
}

/**
 * Get agent selection prompt for OpenAI
 */
export function getAgentSelectionPrompt(): string {
  let prompt = '## Agent Selection Rules\n\n';
  prompt += 'When selecting tools, match the user query to the correct agent:\n\n';

  for (const agent of getActiveAgents()) {
    prompt += `### ${agent.name}\n`;
    prompt += `**Role:** ${agent.description}\n`;
    prompt += `**Use for:** ${agent.responsibilities.slice(0, 3).join(', ')}\n`;
    prompt += `**DO NOT use for:** ${agent.boundaries.slice(0, 2).join(', ')}\n`;
    prompt += `**Tools:** ${agent.toolNames.join(', ') || 'Internal only'}\n`;
    prompt += `**Example queries:** ${agent.exampleQueries.slice(0, 2).join(', ')}\n\n`;
  }

  return prompt;
}
