/**
 * Investment Agent Constants
 * Allocation matrices, return assumptions, and configuration
 */

import type { RiskTolerance, InvestmentHorizon, AssetClass } from './investment-agent.schema.js';

// =============================================================================
// ALLOCATION MATRICES
// =============================================================================

/**
 * Base allocation matrix by risk tolerance
 * Percentages must sum to 100
 */
export const ALLOCATION_MATRIX: Record<RiskTolerance, Record<AssetClass, number>> = {
  low: {
    equity: 30,
    debt: 50,
    gold: 10,
    silver: 0,
    cash: 10,
    nps: 0,
    ppf: 0,
    epf: 0,
  },
  medium: {
    equity: 60,
    debt: 25,
    gold: 10,
    silver: 0,
    cash: 5,
    nps: 0,
    ppf: 0,
    epf: 0,
  },
  high: {
    equity: 80,
    debt: 10,
    gold: 5,
    silver: 0,
    cash: 5,
    nps: 0,
    ppf: 0,
    epf: 0,
  },
};

/**
 * Equity sub-allocation by risk tolerance
 * Percentages are of total equity allocation
 */
export const EQUITY_SUB_ALLOCATION: Record<RiskTolerance, {
  largeCap: number;
  index: number;
  flexiCap: number;
  midCap: number;
  smallCap: number;
}> = {
  low: {
    largeCap: 50,
    index: 30,
    flexiCap: 20,
    midCap: 0,
    smallCap: 0,
  },
  medium: {
    largeCap: 30,
    index: 20,
    flexiCap: 25,
    midCap: 20,
    smallCap: 5,
  },
  high: {
    largeCap: 20,
    index: 10,
    flexiCap: 25,
    midCap: 25,
    smallCap: 20,
  },
};

/**
 * Debt sub-allocation by investment horizon
 * Short horizon = shorter duration debt, Long horizon = can take more duration risk
 */
export const DEBT_SUB_ALLOCATION: Record<'short' | 'medium' | 'long', {
  liquid: number;
  shortDuration: number;
  mediumDuration: number;
  longDuration: number;
}> = {
  short: {  // < 3 years
    liquid: 40,
    shortDuration: 40,
    mediumDuration: 20,
    longDuration: 0,
  },
  medium: {  // 3-7 years
    liquid: 20,
    shortDuration: 30,
    mediumDuration: 40,
    longDuration: 10,
  },
  long: {  // > 7 years
    liquid: 10,
    shortDuration: 20,
    mediumDuration: 40,
    longDuration: 30,
  },
};

// =============================================================================
// RETURN ASSUMPTIONS (CAGR)
// =============================================================================

/**
 * Asset class return assumptions (CAGR)
 * Based on historical data and forward-looking estimates
 * All values are decimal (0.08 = 8%)
 */
export const RETURN_ASSUMPTIONS = {
  equity: {
    conservative: 0.08,
    base: 0.11,
    aggressive: 0.14,
  },
  debt: {
    conservative: 0.05,
    base: 0.065,
    aggressive: 0.08,
  },
  gold: {
    conservative: 0.05,
    base: 0.07,
    aggressive: 0.09,
  },
  silver: {
    conservative: 0.06,
    base: 0.09,
    aggressive: 0.12,
  },
  cash: {
    conservative: 0.03,
    base: 0.04,
    aggressive: 0.05,
  },
  nps: {
    conservative: 0.07,
    base: 0.09,
    aggressive: 0.11,
  },
  ppf: {
    conservative: 0.071, // Current PPF rate
    base: 0.071,
    aggressive: 0.071,
  },
  epf: {
    conservative: 0.081, // Current EPF rate
    base: 0.081,
    aggressive: 0.081,
  },
} as const;

// =============================================================================
// AGE-BASED ADJUSTMENTS
// =============================================================================

/**
 * Age-based equity adjustment factor
 * Returns how much to adjust equity allocation based on age
 * Follows a modified "100 minus age" rule
 */
export const AGE_ADJUSTMENT_RULES = {
  // Young investors (< 30): Can increase equity by up to 10%
  young: {
    maxAge: 30,
    equityAdjustment: 5, // percentage points to add to equity
  },
  // Middle-aged investors (30-45): Use base allocation
  middle: {
    minAge: 30,
    maxAge: 45,
    equityAdjustment: 0,
  },
  // Pre-retirement (45-55): Reduce equity by 5-10%
  preRetirement: {
    minAge: 45,
    maxAge: 55,
    equityAdjustment: -5,
  },
  // Near retirement (55-60): Further reduce equity
  nearRetirement: {
    minAge: 55,
    maxAge: 60,
    equityAdjustment: -15,
  },
  // Retired (60+): Conservative allocation
  retired: {
    minAge: 60,
    equityAdjustment: -25,
  },
} as const;

/**
 * Get equity adjustment based on age
 */
export function getAgeAdjustment(age: number): number {
  if (age < AGE_ADJUSTMENT_RULES.young.maxAge) {
    return AGE_ADJUSTMENT_RULES.young.equityAdjustment;
  } else if (age < AGE_ADJUSTMENT_RULES.middle.maxAge) {
    return AGE_ADJUSTMENT_RULES.middle.equityAdjustment;
  } else if (age < AGE_ADJUSTMENT_RULES.preRetirement.maxAge) {
    return AGE_ADJUSTMENT_RULES.preRetirement.equityAdjustment;
  } else if (age < AGE_ADJUSTMENT_RULES.nearRetirement.maxAge) {
    return AGE_ADJUSTMENT_RULES.nearRetirement.equityAdjustment;
  } else {
    return AGE_ADJUSTMENT_RULES.retired.equityAdjustment;
  }
}

// =============================================================================
// HORIZON-BASED ADJUSTMENTS
// =============================================================================

/**
 * Horizon-based allocation adjustments
 */
export const HORIZON_ADJUSTMENTS: Record<InvestmentHorizon, {
  equityAdjustment: number;
  debtCategory: 'short' | 'medium' | 'long';
}> = {
  3: {
    equityAdjustment: -10, // Reduce equity for short horizon
    debtCategory: 'short',
  },
  5: {
    equityAdjustment: 0, // Base allocation
    debtCategory: 'medium',
  },
  7: {
    equityAdjustment: 5, // Slightly more equity
    debtCategory: 'medium',
  },
  11: {
    equityAdjustment: 10, // More equity for long term
    debtCategory: 'long',
  },
};

// =============================================================================
// EMERGENCY FUND GUIDELINES
// =============================================================================

/**
 * Emergency fund requirements by employment type
 */
export const EMERGENCY_FUND_MONTHS = {
  salaried: 6,
  self_employed: 9,
  business: 12,
  retired: 12,
  student: 3,
} as const;

/**
 * Default monthly expense assumption if not provided
 * As a percentage of monthly investable amount
 */
export const DEFAULT_EXPENSE_RATIO = 2.5; // Assumes expenses are 2.5x investable amount

// =============================================================================
// MUTUAL FUND SELECTION CRITERIA
// =============================================================================

/**
 * Mutual fund selection checklist
 */
export const MF_SELECTION_CHECKLIST = [
  'Expense ratio < 1% for active funds, < 0.2% for index funds',
  'Tracking error < 0.5% for index funds',
  'AUM > ₹500 Cr for equity funds, > ₹1000 Cr for debt funds',
  'Fund age > 3 years with consistent track record',
  'Fund manager tenure > 2 years',
  'Rolling returns consistency across market cycles',
  'Category rank in top quartile over 3-5 years',
  'Check for any regulatory actions or warnings',
] as const;

/**
 * Bucket descriptions for mutual fund categories
 */
export const MF_BUCKET_DESCRIPTIONS = {
  large_cap: {
    description: 'Invests in top 100 companies by market cap. Lower volatility, steady growth.',
    riskLevel: 'medium' as const,
    suitableFor: 'Core portfolio, stability seekers',
  },
  index: {
    description: 'Passively tracks an index like Nifty 50 or Sensex. Low cost, market returns.',
    riskLevel: 'medium' as const,
    suitableFor: 'Cost-conscious investors, long-term wealth building',
  },
  flexi_cap: {
    description: 'Invests across market caps based on fund manager discretion. Flexible approach.',
    riskLevel: 'medium' as const,
    suitableFor: 'Moderate risk investors wanting diversification',
  },
  mid_cap: {
    description: 'Invests in companies ranked 101-250 by market cap. Higher growth potential.',
    riskLevel: 'high' as const,
    suitableFor: 'Growth seekers with 5+ year horizon',
  },
  small_cap: {
    description: 'Invests in companies ranked 251+ by market cap. Highest growth and volatility.',
    riskLevel: 'very_high' as const,
    suitableFor: 'Aggressive investors with 7+ year horizon',
  },
  debt_short: {
    description: 'Short duration debt funds with Macaulay duration 1-3 years.',
    riskLevel: 'low' as const,
    suitableFor: 'Short-term goals, low interest rate risk',
  },
  debt_medium: {
    description: 'Medium duration debt funds with Macaulay duration 3-4 years.',
    riskLevel: 'low' as const,
    suitableFor: 'Medium-term goals, moderate interest rate risk',
  },
  debt_long: {
    description: 'Long duration debt funds. Higher interest rate sensitivity.',
    riskLevel: 'medium' as const,
    suitableFor: 'Long-term goals, rate-fall beneficiaries',
  },
  liquid: {
    description: 'Very short duration (< 91 days). Lowest volatility in debt category.',
    riskLevel: 'low' as const,
    suitableFor: 'Emergency fund, very short-term parking',
  },
  gold_etf: {
    description: 'Tracks gold prices. Hedge against inflation and currency depreciation.',
    riskLevel: 'medium' as const,
    suitableFor: 'Portfolio diversification, inflation hedge',
  },
  silver_etf: {
    description: 'Tracks silver prices. Higher volatility than gold, industrial demand.',
    riskLevel: 'high' as const,
    suitableFor: 'Aggressive diversification, inflation hedge',
  },
} as const;

// =============================================================================
// TAX CONSIDERATIONS
// =============================================================================

/**
 * Tax rates for different investment types (India)
 * Note: These are indicative and may change
 */
export const TAX_RATES = {
  equityLTCG: {
    threshold: 125000, // Rs 1.25L exemption per year
    rate: 0.125, // 12.5% above threshold
    holdingPeriod: 12, // months
  },
  equitySTCG: {
    rate: 0.20, // 20%
  },
  debtGains: {
    // Taxed at slab rate (no LTCG benefit since 2023)
    note: 'Taxed at income tax slab rate',
  },
  goldLTCG: {
    rate: 0.125, // 12.5% without indexation
    holdingPeriod: 24, // months
  },
  sgb: {
    // Sovereign Gold Bonds
    note: 'No capital gains tax if held to maturity (8 years)',
    interestTaxed: true,
    interestRate: 0.025, // 2.5% per annum
  },
} as const;

// =============================================================================
// REBALANCING RULES
// =============================================================================

/**
 * Rebalancing triggers and frequency
 */
export const REBALANCING_RULES = {
  frequency: '6-12 months',
  driftThreshold: 5, // Percentage points deviation from target
  triggerEvents: [
    'Allocation drifts by more than 5% from target',
    'Major life event (job change, marriage, child)',
    'Significant market movement (>20% in either direction)',
    'Change in investment goals or risk tolerance',
    'Annual review date',
  ],
  guidance: [
    'Review portfolio quarterly but rebalance only when necessary',
    'Use new investments to rebalance rather than selling',
    'Consider tax implications before selling to rebalance',
    'Avoid frequent rebalancing due to transaction costs',
  ],
} as const;

// =============================================================================
// STEP-UP SIP GUIDELINES
// =============================================================================

/**
 * Annual SIP step-up recommendations
 */
export const STEP_UP_GUIDELINES = {
  recommendedPercentage: 10,
  minPercentage: 5,
  maxPercentage: 20,
  rationale: 'Match SIP increase with expected salary growth to maintain savings rate',
  tips: [
    'Increase SIP amount after annual salary revision',
    'Step up at least by inflation rate to maintain real value',
    'Consider stepping up more aggressively in early career',
    'Link step-up to bonus/increments for ease',
  ],
} as const;

// =============================================================================
// MARKET CRASH GUIDANCE
// =============================================================================

/**
 * Behavioral guidance during market volatility
 */
export const MARKET_CRASH_GUIDANCE = [
  'DO NOT stop SIPs during market corrections - this is when you get more units',
  'Market corrections are normal - equity markets correct 10%+ almost every year',
  'Avoid checking portfolio daily during volatile periods',
  'Use large corrections (>20%) as opportunity to invest lump sum if available',
  'Review if your risk tolerance matches your emotional response',
  'Remember your long-term goals and investment horizon',
  'Historical data shows markets recover from crashes over time',
  'Consider increasing SIP amount during corrections if cash flow permits',
  'Do NOT try to time the market by stopping and restarting SIPs',
  'If anxiety is high, talk to a SEBI-registered advisor before making changes',
] as const;

// =============================================================================
// RISK DISCLOSURES
// =============================================================================

/**
 * Standard risk disclosures
 */
export const RISK_DISCLOSURES = [
  {
    riskType: 'Market Risk',
    description: 'Investments are subject to market risks. The value of investments can go down as well as up.',
    mitigation: 'Diversification across asset classes and long-term investment horizon',
  },
  {
    riskType: 'Liquidity Risk',
    description: 'Some investments may not be easily convertible to cash without loss of value.',
    mitigation: 'Maintain adequate liquid/cash allocation for short-term needs',
  },
  {
    riskType: 'Interest Rate Risk',
    description: 'Debt fund values can decline when interest rates rise.',
    mitigation: 'Match debt fund duration with investment horizon',
  },
  {
    riskType: 'Credit Risk',
    description: 'Risk of default by bond issuers in debt funds.',
    mitigation: 'Choose funds with high credit quality (AAA/AA rated)',
  },
  {
    riskType: 'Inflation Risk',
    description: 'Returns may not keep pace with inflation, reducing real purchasing power.',
    mitigation: 'Include equity and gold allocation for inflation protection',
  },
  {
    riskType: 'Concentration Risk',
    description: 'Investing too heavily in one asset class or sector.',
    mitigation: 'Diversify across asset classes, sectors, and fund houses',
  },
  {
    riskType: 'Currency Risk',
    description: 'For international investments, currency fluctuations can impact returns.',
    mitigation: 'Limit international exposure based on risk tolerance',
  },
] as const;

// =============================================================================
// DISCLAIMERS
// =============================================================================

export const MAIN_DISCLAIMER = `
IMPORTANT DISCLAIMER:
This is NOT financial advice. The information provided is for educational and 
informational purposes only. The projections shown are based on assumed return 
rates and may not reflect actual future performance. Past performance is not 
indicative of future results.

Mutual fund investments are subject to market risks. Please read all scheme 
related documents carefully before investing.
`.trim();

export const REGULATORY_NOTE = `
For personalized financial advice, please consult a SEBI-registered Investment 
Advisor (RIA) or Certified Financial Planner (CFP). They can provide advice 
tailored to your specific financial situation, goals, and risk tolerance.
`.trim();

export const ADVISOR_RECOMMENDATION = `
We strongly recommend consulting a SEBI-registered Investment Advisor before 
making investment decisions. This tool provides general guidance based on 
inputs provided and cannot account for all factors affecting your financial 
situation.
`.trim();

// =============================================================================
// DEFAULT VALUES
// =============================================================================

/**
 * Default values for missing inputs
 */
export const DEFAULT_VALUES = {
  country: 'India' as const,
  age: 30,
  employmentType: 'salaried' as const,
  riskTolerance: 'medium' as const,
  investmentHorizons: [5, 7] as const,
  goals: ['wealth_building'] as const,
  emergencyFundStatus: 'none' as const,
  liquidityNeeds: 'medium' as const,
  investmentMode: 'sip' as const,
} as const;

// =============================================================================
// VALIDATION RULES
// =============================================================================

export const VALIDATION_RULES = {
  age: {
    min: 18,
    max: 80,
    message: 'Age must be between 18 and 80 years',
  },
  monthlyInvestableAmount: {
    min: 500, // Rs 500 minimum SIP
    max: 100000000, // Rs 10 Cr max reasonable input
    message: 'Monthly investable amount must be between ₹500 and ₹10 Cr',
  },
  maxAcceptableDrawdown: {
    min: 5,
    max: 50,
    message: 'Maximum acceptable drawdown must be between 5% and 50%',
  },
} as const;
