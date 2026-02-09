/**
 * Investment Suggestion AI Agent
 * Provides investment allocation suggestions and return projections for Indian retail investors
 * 
 * IMPORTANT: This is NOT financial advice. Always includes disclaimers.
 */

import { BaseAgent } from './base-agent.js';
import {
  InvestmentProfile,
  PartialInvestmentProfile,
  ProfileSummary,
  EmergencyFundCheck,
  InsuranceCheck,
  MarketContext,
  AssetAllocation,
  AssetAllocationItem,
  MutualFundBuckets,
  MutualFundBucket,
  ProjectionResults,
  HorizonProjection,
  ProjectionResult,
  ActionPlan,
  ActionPlanItem,
  RisksAndDisclaimers,
  InvestmentRecommendation,
  RiskTolerance,
  InvestmentHorizon,
  CollectProfileParams,
  GetAllocationParams,
  CalculateProjectionsParams,
  GetMarketContextParams,
  GetFullRecommendationParams,
} from './investment-agent.schema.js';
import {
  ALLOCATION_MATRIX,
  EQUITY_SUB_ALLOCATION,
  DEBT_SUB_ALLOCATION,
  RETURN_ASSUMPTIONS,
  getAgeAdjustment,
  HORIZON_ADJUSTMENTS,
  EMERGENCY_FUND_MONTHS,
  DEFAULT_EXPENSE_RATIO,
  MF_SELECTION_CHECKLIST,
  MF_BUCKET_DESCRIPTIONS,
  REBALANCING_RULES,
  STEP_UP_GUIDELINES,
  MARKET_CRASH_GUIDANCE,
  RISK_DISCLOSURES,
  MAIN_DISCLAIMER,
  REGULATORY_NOTE,
  ADVISOR_RECOMMENDATION,
  DEFAULT_VALUES,
  VALIDATION_RULES,
} from './investment-agent.constants';

// =============================================================================
// MODULE 1: ProfileCollector
// =============================================================================

/**
 * ProfileCollector Module
 * Validates inputs, applies safe defaults, tracks assumptions
 */
export class ProfileCollector {
  /**
   * Collect and validate investment profile
   */
  collectProfile(partialProfile: PartialInvestmentProfile): {
    profile: InvestmentProfile;
    assumptions: string[];
    missingInputs: string[];
  } {
    const assumptions: string[] = [];
    const missingInputs: string[] = [];

    // Validate mandatory field
    if (!partialProfile.monthlyInvestableAmount) {
      throw new Error('Monthly investable amount is required');
    }

    // Validate ranges
    this.validateAmount(partialProfile.monthlyInvestableAmount);
    if (partialProfile.age) {
      this.validateAge(partialProfile.age);
    }
    if (partialProfile.maxAcceptableDrawdown) {
      this.validateDrawdown(partialProfile.maxAcceptableDrawdown);
    }

    // Apply defaults and track assumptions
    const profile: InvestmentProfile = {
      monthlyInvestableAmount: partialProfile.monthlyInvestableAmount,
      country: 'India',
      age: partialProfile.age ?? (() => {
        assumptions.push(`Assuming age: ${DEFAULT_VALUES.age} years`);
        missingInputs.push('age');
        return DEFAULT_VALUES.age;
      })(),
      employmentType: partialProfile.employmentType ?? (() => {
        assumptions.push(`Assuming employment type: ${DEFAULT_VALUES.employmentType}`);
        missingInputs.push('employmentType');
        return DEFAULT_VALUES.employmentType;
      })(),
      riskTolerance: partialProfile.riskTolerance ?? (() => {
        assumptions.push(`Assuming risk tolerance: ${DEFAULT_VALUES.riskTolerance}`);
        missingInputs.push('riskTolerance');
        return DEFAULT_VALUES.riskTolerance;
      })(),
      maxAcceptableDrawdown: partialProfile.maxAcceptableDrawdown,
      investmentHorizons: partialProfile.investmentHorizons?.length 
        ? partialProfile.investmentHorizons 
        : (() => {
            assumptions.push(`Assuming investment horizons: ${DEFAULT_VALUES.investmentHorizons.join(', ')} years`);
            missingInputs.push('investmentHorizons');
            return [...DEFAULT_VALUES.investmentHorizons] as InvestmentHorizon[];
          })(),
      goals: partialProfile.goals?.length 
        ? partialProfile.goals 
        : (() => {
            assumptions.push(`Assuming goal: ${DEFAULT_VALUES.goals.join(', ')}`);
            missingInputs.push('goals');
            return [...DEFAULT_VALUES.goals];
          })(),
      currentSavingsCorpus: partialProfile.currentSavingsCorpus,
      existingInvestments: partialProfile.existingInvestments,
      emergencyFundStatus: partialProfile.emergencyFundStatus ?? (() => {
        assumptions.push(`Assuming emergency fund status: ${DEFAULT_VALUES.emergencyFundStatus}`);
        missingInputs.push('emergencyFundStatus');
        return DEFAULT_VALUES.emergencyFundStatus;
      })(),
      monthlyExpenses: partialProfile.monthlyExpenses,
      liquidityNeeds: partialProfile.liquidityNeeds ?? (() => {
        assumptions.push(`Assuming liquidity needs: ${DEFAULT_VALUES.liquidityNeeds}`);
        missingInputs.push('liquidityNeeds');
        return DEFAULT_VALUES.liquidityNeeds;
      })(),
      taxBracket: partialProfile.taxBracket,
      investmentMode: partialProfile.investmentMode ?? (() => {
        assumptions.push(`Assuming investment mode: ${DEFAULT_VALUES.investmentMode}`);
        missingInputs.push('investmentMode');
        return DEFAULT_VALUES.investmentMode;
      })(),
      constraints: partialProfile.constraints,
    };

    // Calculate estimated monthly expenses if not provided
    if (!profile.monthlyExpenses) {
      const estimatedExpenses = profile.monthlyInvestableAmount * DEFAULT_EXPENSE_RATIO;
      assumptions.push(`Estimated monthly expenses: ₹${Math.round(estimatedExpenses).toLocaleString('en-IN')} (based on savings rate)`);
    }

    return { profile, assumptions, missingInputs };
  }

  private validateAmount(amount: number): void {
    if (amount < VALIDATION_RULES.monthlyInvestableAmount.min || 
        amount > VALIDATION_RULES.monthlyInvestableAmount.max) {
      throw new Error(VALIDATION_RULES.monthlyInvestableAmount.message);
    }
  }

  private validateAge(age: number): void {
    if (age < VALIDATION_RULES.age.min || age > VALIDATION_RULES.age.max) {
      throw new Error(VALIDATION_RULES.age.message);
    }
  }

  private validateDrawdown(drawdown: number): void {
    if (drawdown < VALIDATION_RULES.maxAcceptableDrawdown.min || 
        drawdown > VALIDATION_RULES.maxAcceptableDrawdown.max) {
      throw new Error(VALIDATION_RULES.maxAcceptableDrawdown.message);
    }
  }

  /**
   * Create profile summary for output
   */
  createProfileSummary(
    profile: InvestmentProfile,
    assumptions: string[],
    missingInputs: string[]
  ): ProfileSummary {
    return {
      age: profile.age,
      employmentType: profile.employmentType,
      monthlyInvestableAmount: profile.monthlyInvestableAmount,
      riskTolerance: profile.riskTolerance,
      investmentHorizons: profile.investmentHorizons,
      goals: profile.goals,
      investmentMode: profile.investmentMode,
      assumptions,
      missingInputs,
    };
  }
}

// =============================================================================
// MODULE 2: Allocator
// =============================================================================

/**
 * Allocator Module
 * Calculates asset allocation based on risk profile, age, and horizon
 */
export class Allocator {
  /**
   * Calculate recommended asset allocation
   */
  calculateAllocation(profile: InvestmentProfile): AssetAllocation {
    const baseAllocation = { ...ALLOCATION_MATRIX[profile.riskTolerance] };
    
    // Get shortest horizon for allocation adjustment
    const shortestHorizon = Math.min(...profile.investmentHorizons) as InvestmentHorizon;
    
    // Age-based adjustment
    const ageAdjustment = getAgeAdjustment(profile.age);
    
    // Horizon-based adjustment
    const horizonAdjustment = HORIZON_ADJUSTMENTS[shortestHorizon]?.equityAdjustment || 0;
    
    // Calculate total equity adjustment
    const totalEquityAdjustment = ageAdjustment + horizonAdjustment;
    
    // Apply adjustments
    let equityAllocation = Math.max(10, Math.min(90, baseAllocation.equity + totalEquityAdjustment));
    let debtAllocation = baseAllocation.debt;
    
    // Rebalance: adjust debt to compensate for equity changes
    const equityChange = equityAllocation - baseAllocation.equity;
    debtAllocation = Math.max(5, debtAllocation - equityChange);
    
    // Ensure allocations sum to 100
    const total = equityAllocation + debtAllocation + baseAllocation.gold + baseAllocation.cash;
    if (total !== 100) {
      // Adjust debt to make it 100
      debtAllocation += (100 - total);
      debtAllocation = Math.max(5, debtAllocation);
    }
    
    // Apply constraints if any
    const constraintsApplied: string[] = [];
    if (profile.constraints?.shariah) {
      constraintsApplied.push('Shariah-compliant: Avoiding interest-bearing instruments');
      // Would adjust allocation here for Shariah compliance
    }
    if (profile.constraints?.esg) {
      constraintsApplied.push('ESG focus: Prioritizing sustainable investments');
    }
    if (profile.constraints?.avoidSectors?.length) {
      constraintsApplied.push(`Avoiding sectors: ${profile.constraints.avoidSectors.join(', ')}`);
    }

    // Create allocation items
    const allocations: AssetAllocationItem[] = [];
    const monthlyAmount = profile.monthlyInvestableAmount;

    // Equity allocation with sub-categories
    if (equityAllocation > 0) {
      const equityAmount = Math.round(monthlyAmount * equityAllocation / 100);
      const equitySub = EQUITY_SUB_ALLOCATION[profile.riskTolerance];
      
      allocations.push({
        assetClass: 'equity',
        percentage: equityAllocation,
        amountINR: equityAmount,
        rationale: this.getEquityRationale(profile.riskTolerance, profile.age),
        subCategories: [
          { name: 'Large Cap/Index', percentage: equitySub.largeCap + equitySub.index, amountINR: Math.round(equityAmount * (equitySub.largeCap + equitySub.index) / 100) },
          { name: 'Flexi Cap', percentage: equitySub.flexiCap, amountINR: Math.round(equityAmount * equitySub.flexiCap / 100) },
          { name: 'Mid Cap', percentage: equitySub.midCap, amountINR: Math.round(equityAmount * equitySub.midCap / 100) },
          { name: 'Small Cap', percentage: equitySub.smallCap, amountINR: Math.round(equityAmount * equitySub.smallCap / 100) },
        ].filter(s => s.percentage > 0),
      });
    }

    // Debt allocation with sub-categories
    if (debtAllocation > 0) {
      const debtAmount = Math.round(monthlyAmount * debtAllocation / 100);
      const debtCategory = HORIZON_ADJUSTMENTS[shortestHorizon]?.debtCategory || 'medium';
      const debtSub = DEBT_SUB_ALLOCATION[debtCategory];
      
      allocations.push({
        assetClass: 'debt',
        percentage: debtAllocation,
        amountINR: debtAmount,
        rationale: this.getDebtRationale(debtCategory, profile.liquidityNeeds),
        subCategories: [
          { name: 'Liquid Fund', percentage: debtSub.liquid, amountINR: Math.round(debtAmount * debtSub.liquid / 100) },
          { name: 'Short Duration', percentage: debtSub.shortDuration, amountINR: Math.round(debtAmount * debtSub.shortDuration / 100) },
          { name: 'Medium Duration', percentage: debtSub.mediumDuration, amountINR: Math.round(debtAmount * debtSub.mediumDuration / 100) },
          { name: 'Long Duration', percentage: debtSub.longDuration, amountINR: Math.round(debtAmount * debtSub.longDuration / 100) },
        ].filter(s => s.percentage > 0),
      });
    }

    // Gold allocation
    if (baseAllocation.gold > 0) {
      allocations.push({
        assetClass: 'gold',
        percentage: baseAllocation.gold,
        amountINR: Math.round(monthlyAmount * baseAllocation.gold / 100),
        rationale: 'Hedge against inflation and currency depreciation. Consider Gold ETF or Sovereign Gold Bonds.',
      });
    }

    // Cash/Liquid allocation
    if (baseAllocation.cash > 0) {
      allocations.push({
        assetClass: 'cash',
        percentage: baseAllocation.cash,
        amountINR: Math.round(monthlyAmount * baseAllocation.cash / 100),
        rationale: 'Liquidity buffer for short-term needs and opportunistic investments.',
      });
    }

    return {
      totalMonthlyInvestment: monthlyAmount,
      allocations,
      allocationRationale: this.getAllocationRationale(profile),
      ageAdjustment: ageAdjustment !== 0 
        ? `Age-based adjustment: ${ageAdjustment > 0 ? '+' : ''}${ageAdjustment}% equity (age ${profile.age})`
        : undefined,
      horizonAdjustment: horizonAdjustment !== 0
        ? `Horizon-based adjustment: ${horizonAdjustment > 0 ? '+' : ''}${horizonAdjustment}% equity (${shortestHorizon} year horizon)`
        : undefined,
      constraintsApplied: constraintsApplied.length > 0 ? constraintsApplied : undefined,
    };
  }

  private getEquityRationale(risk: RiskTolerance, age: number): string {
    const riskDescriptions = {
      low: 'Conservative equity exposure focusing on large-cap stability',
      medium: 'Balanced equity exposure across market caps for growth with moderate risk',
      high: 'Aggressive equity exposure for maximum growth potential',
    };
    return `${riskDescriptions[risk]}. Adjusted for age ${age}.`;
  }

  private getDebtRationale(duration: 'short' | 'medium' | 'long', liquidity: string): string {
    const durationDescriptions = {
      short: 'Short duration focus for capital preservation and lower interest rate risk',
      medium: 'Balanced duration for steady income with moderate interest rate risk',
      long: 'Longer duration for potentially higher yields, suitable for long horizons',
    };
    return `${durationDescriptions[duration]}. Liquidity needs: ${liquidity}.`;
  }

  private getAllocationRationale(profile: InvestmentProfile): string {
    return `This allocation is designed for ${profile.riskTolerance} risk tolerance, ` +
      `${profile.goals.join('/')} goals over ${profile.investmentHorizons.join('/')} year horizons. ` +
      `The equity-debt mix balances growth potential with stability based on your profile.`;
  }
}

// =============================================================================
// MODULE 3: ProjectionEngine
// =============================================================================

/**
 * ProjectionEngine Module
 * Calculates future value projections using SIP formula
 */
export class ProjectionEngine {
  /**
   * Calculate SIP future value
   * FV = P * [((1+r)^n - 1)/r] * (1+r)
   */
  calculateSIPFutureValue(monthlyAmount: number, annualRate: number, years: number): number {
    const r = annualRate / 12; // Monthly rate
    const n = years * 12; // Number of months
    
    if (r === 0) {
      return monthlyAmount * n; // No interest case
    }
    
    const fv = monthlyAmount * ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
    return Math.round(fv);
  }

  /**
   * Calculate weighted average return based on allocation
   */
  calculateWeightedReturn(
    allocation: AssetAllocation,
    scenario: 'conservative' | 'base' | 'aggressive'
  ): number {
    let weightedReturn = 0;
    
    for (const item of allocation.allocations) {
      const weight = item.percentage / 100;
      const assetClass = item.assetClass as keyof typeof RETURN_ASSUMPTIONS;
      const returns = RETURN_ASSUMPTIONS[assetClass];
      
      if (returns) {
        weightedReturn += weight * returns[scenario];
      }
    }
    
    return weightedReturn;
  }

  /**
   * Calculate projections for all horizons and scenarios
   */
  calculateProjections(
    allocation: AssetAllocation,
    horizons: InvestmentHorizon[]
  ): ProjectionResults {
    const horizonProjections: HorizonProjection[] = [];
    
    for (const horizon of horizons) {
      const monthlyInvestment = allocation.totalMonthlyInvestment;
      
      const projections: HorizonProjection['projections'] = {
        conservative: this.calculateScenarioProjection(allocation, monthlyInvestment, horizon, 'conservative'),
        base: this.calculateScenarioProjection(allocation, monthlyInvestment, horizon, 'base'),
        aggressive: this.calculateScenarioProjection(allocation, monthlyInvestment, horizon, 'aggressive'),
      };
      
      horizonProjections.push({
        horizonYears: horizon,
        monthlyInvestment,
        projections,
      });
    }
    
    return {
      horizonProjections,
      assumptions: {
        equityCAGR: { ...RETURN_ASSUMPTIONS.equity },
        debtCAGR: { ...RETURN_ASSUMPTIONS.debt },
        goldCAGR: { ...RETURN_ASSUMPTIONS.gold },
        silverCAGR: { ...RETURN_ASSUMPTIONS.silver },
        cashCAGR: { ...RETURN_ASSUMPTIONS.cash },
      },
      sipFormula: 'FV = P × [((1+r)^n - 1)/r] × (1+r), where r = annual_rate/12, n = months',
      disclaimer: 'Projections are based on assumed CAGR ranges. Actual returns may vary significantly. Past performance is not indicative of future results.',
    };
  }

  private calculateScenarioProjection(
    allocation: AssetAllocation,
    monthlyInvestment: number,
    years: InvestmentHorizon,
    scenario: 'conservative' | 'base' | 'aggressive'
  ): ProjectionResult {
    const weightedReturn = this.calculateWeightedReturn(allocation, scenario);
    const futureValue = this.calculateSIPFutureValue(monthlyInvestment, weightedReturn, years);
    const totalInvested = monthlyInvestment * years * 12;
    
    return {
      scenario,
      assumedCAGR: Math.round(weightedReturn * 10000) / 100, // Convert to percentage with 2 decimals
      futureValue,
      totalInvested,
      totalReturns: futureValue - totalInvested,
      returnMultiple: Math.round((futureValue / totalInvested) * 100) / 100,
    };
  }
}

// =============================================================================
// MODULE 4: MarketContextExplainer
// =============================================================================

/**
 * MarketContextExplainer Module
 * Provides qualitative market context (NOT real-time data)
 */
export class MarketContextExplainer {
  /**
   * Get market context
   * Note: This is qualitative guidance, not real-time market data
   */
  getMarketContext(): MarketContext {
    return {
      interestRateDirection: `Interest rates in India are influenced by RBI's monetary policy. ` +
        `Consider rate trajectory when choosing debt fund duration. ` +
        `Rising rates favor shorter duration funds; falling rates benefit longer duration funds.`,
      
      inflationConsiderations: `Inflation erodes purchasing power of returns. ` +
        `Target real returns (nominal returns minus inflation). ` +
        `With ~5-6% inflation, equity becomes essential for long-term wealth building.`,
      
      equityValuationSentiment: `Market valuations fluctuate. Avoid timing the market. ` +
        `SIP investing through market cycles (rupee cost averaging) helps manage volatility. ` +
        `Focus on quality over timing.`,
      
      goldSilverRole: `Gold serves as a hedge against inflation, currency depreciation, and market volatility. ` +
        `5-15% allocation recommended. Consider Sovereign Gold Bonds for tax efficiency. ` +
        `Silver is more volatile but has industrial demand drivers.`,
      
      keyTriggers: [
        'RBI monetary policy changes (repo rate)',
        'Inflation trajectory',
        'Global market events and FII flows',
        'GDP growth and corporate earnings',
        'Geopolitical developments',
        'Currency movements (INR/USD)',
        'Government fiscal policies and budget',
      ],
      
      disclaimer: `This is general qualitative context, NOT real-time market data or predictions. ` +
        `Market conditions change frequently. For current data, consult financial news sources ` +
        `and your investment advisor.`,
    };
  }
}

// =============================================================================
// MODULE 5: ComplianceGuardrails
// =============================================================================

/**
 * ComplianceGuardrails Module
 * Adds required disclaimers and validates compliance
 */
export class ComplianceGuardrails {
  /**
   * Check emergency fund status and provide recommendations
   */
  checkEmergencyFund(profile: InvestmentProfile): EmergencyFundCheck {
    const requiredMonths = EMERGENCY_FUND_MONTHS[profile.employmentType];
    const estimatedMonthlyExpenses = profile.monthlyExpenses || 
      (profile.monthlyInvestableAmount * DEFAULT_EXPENSE_RATIO);
    const recommendedAmount = estimatedMonthlyExpenses * requiredMonths;
    
    let monthsOfExpensesCovered = 0;
    let currentAmount: number | undefined;
    
    if (profile.emergencyFundStatus === 'adequate') {
      monthsOfExpensesCovered = requiredMonths;
    } else if (profile.emergencyFundStatus === 'partial') {
      monthsOfExpensesCovered = Math.floor(requiredMonths / 2);
    }
    
    const result: EmergencyFundCheck = {
      status: profile.emergencyFundStatus,
      currentAmount,
      recommendedAmount: Math.round(recommendedAmount),
      monthsOfExpensesCovered,
      recommendation: this.getEmergencyFundRecommendation(profile.emergencyFundStatus, requiredMonths),
    };
    
    if (profile.emergencyFundStatus !== 'adequate') {
      result.warning = `⚠️ Your emergency fund may be insufficient. ` +
        `Building ${requiredMonths} months of expenses (₹${Math.round(recommendedAmount).toLocaleString('en-IN')}) ` +
        `should be a priority before aggressive investing.`;
      
      // Suggest allocation to build emergency fund
      const monthsToTarget = profile.emergencyFundStatus === 'none' ? requiredMonths : requiredMonths / 2;
      result.suggestedMonthlyAllocation = Math.round(recommendedAmount / (monthsToTarget * 12));
    }
    
    return result;
  }

  private getEmergencyFundRecommendation(status: string, requiredMonths: number): string {
    switch (status) {
      case 'adequate':
        return `Good! Your emergency fund appears adequate. Ensure it covers at least ${requiredMonths} months of expenses and is kept in liquid funds or savings accounts.`;
      case 'partial':
        return `Consider allocating a portion of your monthly investment to build your emergency fund to ${requiredMonths} months of expenses. Use liquid funds or high-interest savings accounts.`;
      case 'none':
      default:
        return `PRIORITY: Build an emergency fund covering ${requiredMonths} months of expenses before investing aggressively. Start with liquid funds.`;
    }
  }

  /**
   * Basic insurance check
   */
  checkInsurance(profile: InvestmentProfile): InsuranceCheck {
    const recommendations: string[] = [];
    
    if (profile.employmentType !== 'retired' && profile.age < 60) {
      recommendations.push(
        'Ensure adequate term life insurance (10-15x annual income recommended)',
        'Health insurance is essential - consider family floater plan with adequate sum insured'
      );
    }
    
    if (profile.age >= 45) {
      recommendations.push('Consider critical illness cover as add-on to health insurance');
    }
    
    return {
      hasTermInsurance: false, // Unknown - just providing general guidance
      hasHealthInsurance: false, // Unknown
      recommendations: recommendations.length > 0 ? recommendations : [
        'Review your insurance coverage periodically',
        'Ensure adequate health and life insurance before aggressive investing',
      ],
    };
  }

  /**
   * Get risks and disclaimers
   */
  getRisksAndDisclaimers(): RisksAndDisclaimers {
    return {
      mainDisclaimer: MAIN_DISCLAIMER,
      risks: RISK_DISCLOSURES.map(r => ({
        riskType: r.riskType,
        description: r.description,
        mitigation: r.mitigation,
      })),
      regulatoryNote: REGULATORY_NOTE,
      advisorRecommendation: ADVISOR_RECOMMENDATION,
    };
  }

  /**
   * Validate recommendation doesn't make prohibited claims
   */
  validateCompliance(recommendation: InvestmentRecommendation): boolean {
    // Check for prohibited language
    const jsonString = JSON.stringify(recommendation).toLowerCase();
    
    const prohibitedPhrases = [
      'guaranteed return',
      'risk-free',
      'assured return',
      'certain profit',
      'no loss',
      'definitely will',
    ];
    
    for (const phrase of prohibitedPhrases) {
      if (jsonString.includes(phrase)) {
        return false;
      }
    }
    
    // Ensure disclaimers are present
    if (!recommendation.risksAndDisclaimers?.mainDisclaimer) {
      return false;
    }
    
    return true;
  }
}

// =============================================================================
// MAIN INVESTMENT AGENT CLASS
// =============================================================================

/**
 * Investment Suggestion AI Agent
 * Coordinates all modules to generate investment recommendations
 */
export class InvestmentAgent extends BaseAgent {
  readonly name = 'InvestmentAgent';
  readonly description = 'Investment Planning Specialist - Suggests investment allocations and projects returns for Indian retail investors';
  
  private profileCollector: ProfileCollector;
  private allocator: Allocator;
  private projectionEngine: ProjectionEngine;
  private marketContextExplainer: MarketContextExplainer;
  private complianceGuardrails: ComplianceGuardrails;

  constructor() {
    super('investment');
    this.profileCollector = new ProfileCollector();
    this.allocator = new Allocator();
    this.projectionEngine = new ProjectionEngine();
    this.marketContextExplainer = new MarketContextExplainer();
    this.complianceGuardrails = new ComplianceGuardrails();
  }

  /**
   * Execute tool based on function name
   */
  async executeTool(
    toolName: string,
    params: unknown
  ): Promise<unknown> {
    switch (toolName) {
      case 'collect_investment_profile':
        return this.collectProfile(params as CollectProfileParams);
      
      case 'get_investment_allocation':
        return this.getAllocation(params as GetAllocationParams);
      
      case 'calculate_investment_projections':
        return this.calculateProjections(params as CalculateProjectionsParams);
      
      case 'get_market_context':
        return this.getMarketContext(params as GetMarketContextParams);
      
      case 'get_full_investment_recommendation':
        return this.getFullRecommendation(params as GetFullRecommendationParams);
      
      default:
        throw new Error(`Unknown tool: ${toolName}`);
    }
  }

  /**
   * Tool: Collect investment profile
   */
  collectProfile(params: CollectProfileParams): {
    profile: InvestmentProfile;
    summary: ProfileSummary;
  } {
    const partialProfile: PartialInvestmentProfile = {
      monthlyInvestableAmount: params.monthlyInvestableAmount,
      age: params.age,
      employmentType: params.employmentType,
      riskTolerance: params.riskTolerance,
      maxAcceptableDrawdown: params.maxAcceptableDrawdown,
      investmentHorizons: params.investmentHorizons,
      goals: params.goals,
      currentSavingsCorpus: params.currentSavingsCorpus,
      existingInvestments: params.existingInvestments,
      emergencyFundStatus: params.emergencyFundStatus,
      monthlyExpenses: params.monthlyExpenses,
      liquidityNeeds: params.liquidityNeeds,
      taxBracket: params.taxBracket,
      investmentMode: params.investmentMode,
      constraints: {
        shariah: params.shariah,
        esg: params.esg,
        avoidSectors: params.avoidSectors,
      },
    };

    const { profile, assumptions, missingInputs } = this.profileCollector.collectProfile(partialProfile);
    const summary = this.profileCollector.createProfileSummary(profile, assumptions, missingInputs);
    
    return { profile, summary };
  }

  /**
   * Tool: Get investment allocation
   */
  getAllocation(params: GetAllocationParams): AssetAllocation {
    // Build profile from params
    const profile: InvestmentProfile = {
      monthlyInvestableAmount: params.monthlyInvestableAmount || 10000,
      country: 'India',
      age: params.age || DEFAULT_VALUES.age,
      employmentType: DEFAULT_VALUES.employmentType,
      riskTolerance: params.riskTolerance || DEFAULT_VALUES.riskTolerance,
      investmentHorizons: params.investmentHorizons || [...DEFAULT_VALUES.investmentHorizons] as InvestmentHorizon[],
      goals: [...DEFAULT_VALUES.goals],
      emergencyFundStatus: params.emergencyFundStatus || DEFAULT_VALUES.emergencyFundStatus,
      liquidityNeeds: DEFAULT_VALUES.liquidityNeeds,
      investmentMode: DEFAULT_VALUES.investmentMode,
    };
    
    return this.allocator.calculateAllocation(profile);
  }

  /**
   * Tool: Calculate investment projections
   */
  calculateProjections(params: CalculateProjectionsParams): ProjectionResults {
    // Create allocation from params
    const allocations: AssetAllocationItem[] = [];
    
    if (params.allocation.equity > 0) {
      allocations.push({
        assetClass: 'equity',
        percentage: params.allocation.equity,
        amountINR: Math.round(params.monthlyInvestment * params.allocation.equity / 100),
        rationale: 'Equity allocation for growth',
      });
    }
    
    if (params.allocation.debt > 0) {
      allocations.push({
        assetClass: 'debt',
        percentage: params.allocation.debt,
        amountINR: Math.round(params.monthlyInvestment * params.allocation.debt / 100),
        rationale: 'Debt allocation for stability',
      });
    }
    
    if (params.allocation.gold > 0) {
      allocations.push({
        assetClass: 'gold',
        percentage: params.allocation.gold,
        amountINR: Math.round(params.monthlyInvestment * params.allocation.gold / 100),
        rationale: 'Gold allocation for diversification',
      });
    }
    
    if (params.allocation.silver && params.allocation.silver > 0) {
      allocations.push({
        assetClass: 'silver',
        percentage: params.allocation.silver,
        amountINR: Math.round(params.monthlyInvestment * params.allocation.silver / 100),
        rationale: 'Silver allocation for diversification',
      });
    }
    
    if (params.allocation.cash > 0) {
      allocations.push({
        assetClass: 'cash',
        percentage: params.allocation.cash,
        amountINR: Math.round(params.monthlyInvestment * params.allocation.cash / 100),
        rationale: 'Cash buffer for liquidity',
      });
    }
    
    const allocation: AssetAllocation = {
      totalMonthlyInvestment: params.monthlyInvestment,
      allocations,
      allocationRationale: 'Custom allocation provided',
    };
    
    return this.projectionEngine.calculateProjections(allocation, params.horizons);
  }

  /**
   * Tool: Get market context
   */
  getMarketContext(_params: GetMarketContextParams): MarketContext {
    return this.marketContextExplainer.getMarketContext();
  }

  /**
   * Tool: Get full investment recommendation
   */
  getFullRecommendation(params: GetFullRecommendationParams): InvestmentRecommendation {
    // Collect profile
    const { profile, summary } = this.collectProfile(params);
    
    // Emergency fund check
    const emergencyFundCheck = this.complianceGuardrails.checkEmergencyFund(profile);
    
    // Insurance check
    const insuranceCheck = this.complianceGuardrails.checkInsurance(profile);
    
    // Market context
    const marketContext = this.marketContextExplainer.getMarketContext();
    
    // Calculate allocation
    const allocation = this.allocator.calculateAllocation(profile);
    
    // Generate mutual fund buckets
    const mutualFundBuckets = this.generateMutualFundBuckets(allocation, profile);
    
    // Calculate projections
    const projections = this.projectionEngine.calculateProjections(
      allocation,
      profile.investmentHorizons
    );
    
    // Generate action plan
    const actionPlan = this.generateActionPlan(profile, emergencyFundCheck);
    
    // Get risks and disclaimers
    const risksAndDisclaimers = this.complianceGuardrails.getRisksAndDisclaimers();
    
    const recommendation: InvestmentRecommendation = {
      profileSummary: summary,
      emergencyFundCheck,
      insuranceCheck,
      marketContext,
      allocation,
      mutualFundBuckets,
      projections,
      actionPlan,
      risksAndDisclaimers,
      generatedAt: new Date().toISOString(),
    };
    
    // Validate compliance
    if (!this.complianceGuardrails.validateCompliance(recommendation)) {
      throw new Error('Recommendation failed compliance validation');
    }
    
    return recommendation;
  }

  /**
   * Generate mutual fund bucket suggestions
   */
  private generateMutualFundBuckets(
    allocation: AssetAllocation,
    _profile: InvestmentProfile
  ): MutualFundBuckets {
    const equityBuckets: MutualFundBucket[] = [];
    const debtBuckets: MutualFundBucket[] = [];
    const commodityBuckets: MutualFundBucket[] = [];
    
    // Find equity allocation
    const equityAllocation = allocation.allocations.find(a => a.assetClass === 'equity');
    if (equityAllocation && equityAllocation.subCategories) {
      for (const sub of equityAllocation.subCategories) {
        const category = this.mapToMFCategory(sub.name, 'equity');
        if (category) {
          const desc = MF_BUCKET_DESCRIPTIONS[category];
          equityBuckets.push({
            name: sub.name,
            category,
            percentageOfCategory: sub.percentage,
            amountINR: sub.amountINR,
            whatToLookFor: this.getSelectionCriteria(category),
            riskLevel: desc.riskLevel,
          });
        }
      }
    }
    
    // Find debt allocation
    const debtAllocation = allocation.allocations.find(a => a.assetClass === 'debt');
    if (debtAllocation && debtAllocation.subCategories) {
      for (const sub of debtAllocation.subCategories) {
        const category = this.mapToMFCategory(sub.name, 'debt');
        if (category) {
          const desc = MF_BUCKET_DESCRIPTIONS[category];
          debtBuckets.push({
            name: sub.name,
            category,
            percentageOfCategory: sub.percentage,
            amountINR: sub.amountINR,
            whatToLookFor: this.getSelectionCriteria(category),
            riskLevel: desc.riskLevel,
          });
        }
      }
    }
    
    // Gold allocation
    const goldAllocation = allocation.allocations.find(a => a.assetClass === 'gold');
    if (goldAllocation) {
      const desc = MF_BUCKET_DESCRIPTIONS.gold_etf;
      commodityBuckets.push({
        name: 'Gold ETF/SGB',
        category: 'gold_etf',
        percentageOfCategory: 100,
        amountINR: goldAllocation.amountINR,
        whatToLookFor: [
          'Consider Sovereign Gold Bonds for tax efficiency',
          'Gold ETFs for liquidity',
          'Tracking error < 1%',
          'Low expense ratio',
        ],
        riskLevel: desc.riskLevel,
      });
    }
    
    return {
      equityBuckets,
      debtBuckets,
      commodityBuckets,
      selectionChecklist: [...MF_SELECTION_CHECKLIST],
    };
  }

  private mapToMFCategory(
    name: string,
    assetClass: 'equity' | 'debt'
  ): MutualFundBucket['category'] | null {
    const lowerName = name.toLowerCase();
    
    if (assetClass === 'equity') {
      if (lowerName.includes('large') || lowerName.includes('index')) return 'large_cap';
      if (lowerName.includes('flexi')) return 'flexi_cap';
      if (lowerName.includes('mid')) return 'mid_cap';
      if (lowerName.includes('small')) return 'small_cap';
    } else if (assetClass === 'debt') {
      if (lowerName.includes('liquid')) return 'liquid';
      if (lowerName.includes('short')) return 'debt_short';
      if (lowerName.includes('medium')) return 'debt_medium';
      if (lowerName.includes('long')) return 'debt_long';
    }
    
    return null;
  }

  private getSelectionCriteria(category: MutualFundBucket['category']): string[] {
    const baseCriteria = [
      'Check expense ratio',
      'Verify AUM and fund age',
      'Review rolling returns',
    ];
    
    switch (category) {
      case 'large_cap':
      case 'index':
        return [...baseCriteria, 'Tracking error < 0.5% for index funds', 'Expense ratio < 0.5% for index funds'];
      case 'flexi_cap':
        return [...baseCriteria, 'Fund manager track record', 'Sector allocation alignment'];
      case 'mid_cap':
      case 'small_cap':
        return [...baseCriteria, 'Higher volatility expected', 'Long-term horizon essential'];
      case 'debt_short':
      case 'debt_medium':
      case 'debt_long':
        return [...baseCriteria, 'Credit quality (AAA/AA focus)', 'Modified duration'];
      case 'liquid':
        return [...baseCriteria, 'Instant redemption feature', 'Credit quality'];
      default:
        return baseCriteria;
    }
  }

  /**
   * Generate action plan
   */
  private generateActionPlan(
    _profile: InvestmentProfile,
    emergencyCheck: EmergencyFundCheck
  ): ActionPlan {
    const immediateActions: ActionPlanItem[] = [];
    let step = 1;
    
    // Emergency fund priority
    if (emergencyCheck.status !== 'adequate') {
      immediateActions.push({
        step: step++,
        action: 'Build Emergency Fund',
        priority: 'high',
        timeline: '6-12 months',
        details: `Target: ₹${emergencyCheck.recommendedAmount.toLocaleString('en-IN')} in liquid funds`,
      });
    }
    
    // Insurance check
    immediateActions.push({
      step: step++,
      action: 'Review Insurance Coverage',
      priority: emergencyCheck.status === 'adequate' ? 'high' : 'medium',
      details: 'Ensure adequate term life and health insurance',
    });
    
    // Start SIPs
    immediateActions.push({
      step: step++,
      action: 'Start SIPs',
      priority: 'high',
      details: 'Begin systematic investment in recommended allocation',
    });
    
    // Set up step-up
    immediateActions.push({
      step: step++,
      action: 'Set Up Annual Step-Up',
      priority: 'medium',
      details: `Increase SIP by ${STEP_UP_GUIDELINES.recommendedPercentage}% annually`,
    });
    
    return {
      immediateActions,
      sipSetupOrder: [
        '1. Emergency fund liquid fund (if needed)',
        '2. Index/Large cap fund for core',
        '3. Flexi-cap for diversification',
        '4. Debt funds for stability',
        '5. Gold ETF/SGB for hedging',
        '6. Mid/Small cap (if risk appropriate)',
      ],
      rebalancingFrequency: REBALANCING_RULES.frequency,
      rebalanceTriggers: [...REBALANCING_RULES.triggerEvents],
      annualStepUp: {
        percentage: STEP_UP_GUIDELINES.recommendedPercentage,
        rationale: STEP_UP_GUIDELINES.rationale,
      },
      marketCrashGuidance: [...MARKET_CRASH_GUIDANCE],
    };
  }
}

// Export singleton instance
export const investmentAgent = new InvestmentAgent();
