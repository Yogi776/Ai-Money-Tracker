/**
 * Investment Agent Schema
 * TypeScript interfaces for investment profile inputs and recommendation outputs
 */

// =============================================================================
// INPUT SCHEMAS
// =============================================================================

/**
 * Employment type for income stability assessment
 */
export type EmploymentType = 'salaried' | 'self_employed' | 'business' | 'retired' | 'student';

/**
 * Risk tolerance levels
 */
export type RiskTolerance = 'low' | 'medium' | 'high';

/**
 * Investment horizons in years
 */
export type InvestmentHorizon = 3 | 5 | 7 | 11;

/**
 * Investment goals
 */
export type InvestmentGoal = 'wealth_building' | 'house' | 'education' | 'retirement' | 'emergency_fund' | 'marriage' | 'car' | 'travel';

/**
 * Emergency fund status
 */
export type EmergencyFundStatus = 'none' | 'partial' | 'adequate';

/**
 * Liquidity needs
 */
export type LiquidityNeed = 'low' | 'medium' | 'high';

/**
 * Tax bracket (India)
 */
export type TaxBracket = '0%' | '5%' | '20%' | '30%';

/**
 * Investment mode
 */
export type InvestmentMode = 'sip' | 'lumpsum' | 'both';

/**
 * Existing investments breakdown
 */
export interface ExistingInvestments {
  mutualFunds?: number;
  stocks?: number;
  gold?: number;
  fixedDeposits?: number;
  epf?: number;
  ppf?: number;
  nps?: number;
  realEstate?: number;
  crypto?: number;
  other?: number;
}

/**
 * Investment constraints (Shariah, ESG, sector avoidance)
 */
export interface InvestmentConstraints {
  shariah?: boolean;
  esg?: boolean;
  avoidSectors?: string[];
}

/**
 * Investment Profile - User input for generating recommendations
 */
export interface InvestmentProfile {
  // Mandatory
  monthlyInvestableAmount: number; // INR

  // Demographics
  country: 'India'; // Default and only supported for now
  age: number;
  employmentType: EmploymentType;

  // Risk Profile
  riskTolerance: RiskTolerance;
  maxAcceptableDrawdown?: number; // Percentage (e.g., 20 means 20% max loss)

  // Investment Parameters
  investmentHorizons: InvestmentHorizon[]; // Years
  goals: InvestmentGoal[];

  // Existing Portfolio (optional)
  currentSavingsCorpus?: number;
  existingInvestments?: ExistingInvestments;

  // Liquidity & Emergency
  emergencyFundStatus: EmergencyFundStatus;
  monthlyExpenses?: number; // For emergency fund calculation
  liquidityNeeds: LiquidityNeed;

  // Tax & Preferences
  taxBracket?: TaxBracket;
  investmentMode: InvestmentMode;
  constraints?: InvestmentConstraints;
}

/**
 * Partial investment profile for collecting inputs
 */
export type PartialInvestmentProfile = Partial<InvestmentProfile>;

// =============================================================================
// OUTPUT SCHEMAS
// =============================================================================

/**
 * Profile summary with assumptions
 */
export interface ProfileSummary {
  age: number;
  employmentType: EmploymentType;
  monthlyInvestableAmount: number;
  riskTolerance: RiskTolerance;
  investmentHorizons: InvestmentHorizon[];
  goals: InvestmentGoal[];
  investmentMode: InvestmentMode;
  assumptions: string[];
  missingInputs: string[];
}

/**
 * Emergency fund check result
 */
export interface EmergencyFundCheck {
  status: EmergencyFundStatus;
  currentAmount?: number;
  recommendedAmount: number;
  monthsOfExpensesCovered: number;
  recommendation: string;
  suggestedMonthlyAllocation?: number;
  warning?: string;
}

/**
 * Insurance check result (basic guidance)
 */
export interface InsuranceCheck {
  hasTermInsurance: boolean;
  hasHealthInsurance: boolean;
  recommendations: string[];
}

/**
 * Market context (qualitative, not real-time)
 */
export interface MarketContext {
  interestRateDirection: string;
  inflationConsiderations: string;
  equityValuationSentiment: string;
  goldSilverRole: string;
  keyTriggers: string[];
  disclaimer: string;
  lastUpdated?: string;
}

/**
 * Asset class in allocation
 */
export type AssetClass = 'equity' | 'debt' | 'gold' | 'silver' | 'cash' | 'nps' | 'ppf' | 'epf';

/**
 * Individual asset allocation
 */
export interface AssetAllocationItem {
  assetClass: AssetClass;
  percentage: number;
  amountINR: number;
  rationale: string;
  subCategories?: {
    name: string;
    percentage: number;
    amountINR: number;
  }[];
}

/**
 * Complete asset allocation
 */
export interface AssetAllocation {
  totalMonthlyInvestment: number;
  allocations: AssetAllocationItem[];
  allocationRationale: string;
  ageAdjustment?: string;
  horizonAdjustment?: string;
  constraintsApplied?: string[];
}

/**
 * Mutual fund bucket suggestion
 */
export interface MutualFundBucket {
  name: string;
  category: 'large_cap' | 'index' | 'flexi_cap' | 'mid_cap' | 'small_cap' | 'debt_short' | 'debt_medium' | 'debt_long' | 'liquid' | 'gold_etf' | 'silver_etf';
  percentageOfCategory: number;
  amountINR: number;
  whatToLookFor: string[];
  riskLevel: 'low' | 'medium' | 'high' | 'very_high';
}

/**
 * Mutual fund buckets grouped by asset class
 */
export interface MutualFundBuckets {
  equityBuckets: MutualFundBucket[];
  debtBuckets: MutualFundBucket[];
  commodityBuckets: MutualFundBucket[];
  selectionChecklist: string[];
}

/**
 * Projection scenario
 */
export type ProjectionScenario = 'conservative' | 'base' | 'aggressive';

/**
 * Single projection result
 */
export interface ProjectionResult {
  scenario: ProjectionScenario;
  assumedCAGR: number; // Weighted average
  futureValue: number;
  totalInvested: number;
  totalReturns: number;
  returnMultiple: number; // FV / invested
}

/**
 * Projections for a single horizon
 */
export interface HorizonProjection {
  horizonYears: InvestmentHorizon;
  monthlyInvestment: number;
  projections: {
    conservative: ProjectionResult;
    base: ProjectionResult;
    aggressive: ProjectionResult;
  };
}

/**
 * Complete projection results
 */
export interface ProjectionResults {
  horizonProjections: HorizonProjection[];
  assumptions: {
    equityCAGR: { conservative: number; base: number; aggressive: number };
    debtCAGR: { conservative: number; base: number; aggressive: number };
    goldCAGR: { conservative: number; base: number; aggressive: number };
    silverCAGR: { conservative: number; base: number; aggressive: number };
    cashCAGR: { conservative: number; base: number; aggressive: number };
  };
  sipFormula: string;
  disclaimer: string;
}

/**
 * Action plan item
 */
export interface ActionPlanItem {
  step: number;
  action: string;
  priority: 'high' | 'medium' | 'low';
  timeline?: string;
  details?: string;
}

/**
 * Complete action plan
 */
export interface ActionPlan {
  immediateActions: ActionPlanItem[];
  sipSetupOrder: string[];
  rebalancingFrequency: string;
  rebalanceTriggers: string[];
  annualStepUp: {
    percentage: number;
    rationale: string;
  };
  marketCrashGuidance: string[];
}

/**
 * Risk disclosure
 */
export interface RiskDisclosure {
  riskType: string;
  description: string;
  mitigation?: string;
}

/**
 * Risks and disclaimers
 */
export interface RisksAndDisclaimers {
  mainDisclaimer: string;
  risks: RiskDisclosure[];
  regulatoryNote: string;
  advisorRecommendation: string;
}

/**
 * Complete investment recommendation
 */
export interface InvestmentRecommendation {
  profileSummary: ProfileSummary;
  emergencyFundCheck: EmergencyFundCheck;
  insuranceCheck: InsuranceCheck;
  marketContext: MarketContext;
  allocation: AssetAllocation;
  mutualFundBuckets: MutualFundBuckets;
  projections: ProjectionResults;
  actionPlan: ActionPlan;
  risksAndDisclaimers: RisksAndDisclaimers;
  generatedAt: string;
}

// =============================================================================
// TOOL PARAMETER SCHEMAS (for OpenAI function calling)
// =============================================================================

/**
 * Parameters for collect_investment_profile tool
 */
export interface CollectProfileParams {
  age?: number;
  employmentType?: EmploymentType;
  monthlyInvestableAmount: number;
  riskTolerance?: RiskTolerance;
  maxAcceptableDrawdown?: number;
  investmentHorizons?: InvestmentHorizon[];
  goals?: InvestmentGoal[];
  currentSavingsCorpus?: number;
  existingInvestments?: ExistingInvestments;
  emergencyFundStatus?: EmergencyFundStatus;
  monthlyExpenses?: number;
  liquidityNeeds?: LiquidityNeed;
  taxBracket?: TaxBracket;
  investmentMode?: InvestmentMode;
  shariah?: boolean;
  esg?: boolean;
  avoidSectors?: string[];
}

/**
 * Parameters for get_investment_allocation tool
 */
export interface GetAllocationParams {
  profileId?: string; // If profile was already collected
  // Or inline profile
  age?: number;
  monthlyInvestableAmount?: number;
  riskTolerance?: RiskTolerance;
  investmentHorizons?: InvestmentHorizon[];
  emergencyFundStatus?: EmergencyFundStatus;
}

/**
 * Parameters for calculate_investment_projections tool
 */
export interface CalculateProjectionsParams {
  monthlyInvestment: number;
  allocation: {
    equity: number;
    debt: number;
    gold: number;
    silver?: number;
    cash: number;
  };
  horizons: InvestmentHorizon[];
  includeStepUp?: boolean;
  stepUpPercentage?: number;
}

/**
 * Parameters for get_market_context tool
 */
export interface GetMarketContextParams {
  includeInterestRates?: boolean;
  includeInflation?: boolean;
  includeEquity?: boolean;
  includeGold?: boolean;
}

/**
 * Parameters for get_full_investment_recommendation tool
 */
export interface GetFullRecommendationParams extends CollectProfileParams {
  // Inherits all profile params
}
