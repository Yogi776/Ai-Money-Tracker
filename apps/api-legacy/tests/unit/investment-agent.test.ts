/**
 * Unit Tests for Investment Agent
 * Tests projection calculations, allocation logic, and compliance guardrails
 */

import {
  ProfileCollector,
  Allocator,
  ProjectionEngine,
  MarketContextExplainer,
  ComplianceGuardrails,
  InvestmentAgent,
} from '../../src/modules/assistant/agents/investment-agent';
import {
  getAgeAdjustment,
} from '../../src/modules/assistant/agents/investment-agent.constants';
import type {
  InvestmentProfile,
  AssetAllocation,
  InvestmentHorizon,
} from '../../src/modules/assistant/agents/investment-agent.schema';

// =============================================================================
// PROFILE COLLECTOR TESTS
// =============================================================================

describe('ProfileCollector', () => {
  let collector: ProfileCollector;

  beforeEach(() => {
    collector = new ProfileCollector();
  });

  describe('collectProfile', () => {
    it('should collect profile with all required fields', () => {
      const result = collector.collectProfile({
        monthlyInvestableAmount: 25000,
        age: 30,
        riskTolerance: 'medium',
        investmentHorizons: [5, 7],
        goals: ['wealth_building'],
      });

      expect(result.profile.monthlyInvestableAmount).toBe(25000);
      expect(result.profile.age).toBe(30);
      expect(result.profile.riskTolerance).toBe('medium');
      expect(result.assumptions.length).toBeGreaterThanOrEqual(0);
    });

    it('should apply defaults for missing optional fields', () => {
      const result = collector.collectProfile({
        monthlyInvestableAmount: 10000,
      });

      expect(result.profile.age).toBe(30); // Default
      expect(result.profile.riskTolerance).toBe('medium'); // Default
      expect(result.profile.country).toBe('India'); // Default
      expect(result.assumptions.length).toBeGreaterThan(0);
    });

    it('should throw error when monthlyInvestableAmount is missing', () => {
      expect(() => {
        collector.collectProfile({});
      }).toThrow('Monthly investable amount is required');
    });

    it('should validate age range', () => {
      expect(() => {
        collector.collectProfile({
          monthlyInvestableAmount: 10000,
          age: 15, // Below minimum
        });
      }).toThrow();
    });

    it('should validate amount range', () => {
      expect(() => {
        collector.collectProfile({
          monthlyInvestableAmount: 100, // Below minimum ₹500
        });
      }).toThrow();
    });

    it('should track assumptions for missing inputs', () => {
      const result = collector.collectProfile({
        monthlyInvestableAmount: 10000,
      });

      expect(result.missingInputs).toContain('age');
      expect(result.missingInputs).toContain('riskTolerance');
      expect(result.missingInputs).toContain('employmentType');
    });
  });
});

// =============================================================================
// ALLOCATOR TESTS
// =============================================================================

describe('Allocator', () => {
  let allocator: Allocator;

  beforeEach(() => {
    allocator = new Allocator();
  });

  describe('calculateAllocation', () => {
    it('should return allocation for low risk profile', () => {
      const profile: InvestmentProfile = {
        monthlyInvestableAmount: 20000,
        country: 'India',
        age: 35,
        employmentType: 'salaried',
        riskTolerance: 'low',
        investmentHorizons: [5],
        goals: ['wealth_building'],
        emergencyFundStatus: 'adequate',
        liquidityNeeds: 'medium',
        investmentMode: 'sip',
      };

      const allocation = allocator.calculateAllocation(profile);

      expect(allocation.totalMonthlyInvestment).toBe(20000);
      expect(allocation.allocations.length).toBeGreaterThan(0);
      
      // Check that equity is lower for low risk
      const equity = allocation.allocations.find(a => a.assetClass === 'equity');
      expect(equity).toBeDefined();
      expect(equity!.percentage).toBeLessThanOrEqual(40);
    });

    it('should return allocation for high risk profile', () => {
      const profile: InvestmentProfile = {
        monthlyInvestableAmount: 50000,
        country: 'India',
        age: 25,
        employmentType: 'salaried',
        riskTolerance: 'high',
        investmentHorizons: [11],
        goals: ['retirement'],
        emergencyFundStatus: 'adequate',
        liquidityNeeds: 'low',
        investmentMode: 'sip',
      };

      const allocation = allocator.calculateAllocation(profile);

      // Check that equity is higher for high risk + young age + long horizon
      const equity = allocation.allocations.find(a => a.assetClass === 'equity');
      expect(equity).toBeDefined();
      expect(equity!.percentage).toBeGreaterThanOrEqual(70);
    });

    it('should include sub-categories for equity allocation', () => {
      const profile: InvestmentProfile = {
        monthlyInvestableAmount: 30000,
        country: 'India',
        age: 30,
        employmentType: 'salaried',
        riskTolerance: 'medium',
        investmentHorizons: [7],
        goals: ['wealth_building'],
        emergencyFundStatus: 'adequate',
        liquidityNeeds: 'medium',
        investmentMode: 'sip',
      };

      const allocation = allocator.calculateAllocation(profile);
      const equity = allocation.allocations.find(a => a.assetClass === 'equity');

      expect(equity?.subCategories).toBeDefined();
      expect(equity!.subCategories!.length).toBeGreaterThan(0);
    });

    it('should apply age adjustment for older investors', () => {
      const youngProfile: InvestmentProfile = {
        monthlyInvestableAmount: 20000,
        country: 'India',
        age: 25,
        employmentType: 'salaried',
        riskTolerance: 'medium',
        investmentHorizons: [5],
        goals: ['wealth_building'],
        emergencyFundStatus: 'adequate',
        liquidityNeeds: 'medium',
        investmentMode: 'sip',
      };

      const oldProfile: InvestmentProfile = {
        ...youngProfile,
        age: 55,
      };

      const youngAllocation = allocator.calculateAllocation(youngProfile);
      const oldAllocation = allocator.calculateAllocation(oldProfile);

      const youngEquity = youngAllocation.allocations.find(a => a.assetClass === 'equity');
      const oldEquity = oldAllocation.allocations.find(a => a.assetClass === 'equity');

      // Older investor should have less equity
      expect(oldEquity!.percentage).toBeLessThan(youngEquity!.percentage);
    });
  });
});

// =============================================================================
// PROJECTION ENGINE TESTS
// =============================================================================

describe('ProjectionEngine', () => {
  let engine: ProjectionEngine;

  beforeEach(() => {
    engine = new ProjectionEngine();
  });

  describe('calculateSIPFutureValue', () => {
    it('should calculate correct future value for SIP', () => {
      // ₹10,000/month at 12% for 5 years
      const fv = engine.calculateSIPFutureValue(10000, 0.12, 5);

      // Expected FV should be around ₹8.2-8.3L
      expect(fv).toBeGreaterThan(800000);
      expect(fv).toBeLessThan(850000);
    });

    it('should handle zero interest rate', () => {
      const fv = engine.calculateSIPFutureValue(10000, 0, 5);

      // Should equal total invested (10000 * 60 months)
      expect(fv).toBe(600000);
    });

    it('should calculate higher FV for longer duration', () => {
      const fv5 = engine.calculateSIPFutureValue(10000, 0.10, 5);
      const fv10 = engine.calculateSIPFutureValue(10000, 0.10, 10);

      expect(fv10).toBeGreaterThan(fv5 * 2); // Compound effect
    });
  });

  describe('calculateProjections', () => {
    it('should calculate projections for all horizons', () => {
      const allocation: AssetAllocation = {
        totalMonthlyInvestment: 25000,
        allocations: [
          { assetClass: 'equity', percentage: 60, amountINR: 15000, rationale: 'Growth' },
          { assetClass: 'debt', percentage: 25, amountINR: 6250, rationale: 'Stability' },
          { assetClass: 'gold', percentage: 10, amountINR: 2500, rationale: 'Hedge' },
          { assetClass: 'cash', percentage: 5, amountINR: 1250, rationale: 'Liquidity' },
        ],
        allocationRationale: 'Test allocation',
      };

      const horizons: InvestmentHorizon[] = [3, 5, 7, 11];
      const projections = engine.calculateProjections(allocation, horizons);

      expect(projections.horizonProjections.length).toBe(4);
      
      // Each horizon should have 3 scenarios
      for (const horizon of projections.horizonProjections) {
        expect(horizon.projections.conservative).toBeDefined();
        expect(horizon.projections.base).toBeDefined();
        expect(horizon.projections.aggressive).toBeDefined();
        
        // Conservative should be less than aggressive
        expect(horizon.projections.conservative.futureValue).toBeLessThan(
          horizon.projections.aggressive.futureValue
        );
      }
    });

    it('should include disclaimer in projections', () => {
      const allocation: AssetAllocation = {
        totalMonthlyInvestment: 10000,
        allocations: [
          { assetClass: 'equity', percentage: 100, amountINR: 10000, rationale: 'Test' },
        ],
        allocationRationale: 'Test',
      };

      const projections = engine.calculateProjections(allocation, [5]);

      expect(projections.disclaimer).toBeDefined();
      expect(projections.disclaimer.length).toBeGreaterThan(0);
    });
  });

  describe('calculateWeightedReturn', () => {
    it('should calculate correct weighted average return', () => {
      const allocation: AssetAllocation = {
        totalMonthlyInvestment: 10000,
        allocations: [
          { assetClass: 'equity', percentage: 60, amountINR: 6000, rationale: 'Test' },
          { assetClass: 'debt', percentage: 40, amountINR: 4000, rationale: 'Test' },
        ],
        allocationRationale: 'Test',
      };

      const baseReturn = engine.calculateWeightedReturn(allocation, 'base');

      // Expected: 0.6 * 0.11 + 0.4 * 0.065 = 0.066 + 0.026 = 0.092
      expect(baseReturn).toBeCloseTo(0.092, 2);
    });
  });
});

// =============================================================================
// MARKET CONTEXT EXPLAINER TESTS
// =============================================================================

describe('MarketContextExplainer', () => {
  let explainer: MarketContextExplainer;

  beforeEach(() => {
    explainer = new MarketContextExplainer();
  });

  describe('getMarketContext', () => {
    it('should return market context with all required fields', () => {
      const context = explainer.getMarketContext();

      expect(context.interestRateDirection).toBeDefined();
      expect(context.inflationConsiderations).toBeDefined();
      expect(context.equityValuationSentiment).toBeDefined();
      expect(context.goldSilverRole).toBeDefined();
      expect(context.keyTriggers).toBeDefined();
      expect(context.keyTriggers.length).toBeGreaterThan(0);
      expect(context.disclaimer).toBeDefined();
    });

    it('should include disclaimer about not being real-time data', () => {
      const context = explainer.getMarketContext();

      expect(context.disclaimer.toLowerCase()).toContain('not');
      expect(context.disclaimer.toLowerCase()).toContain('real-time');
    });
  });
});

// =============================================================================
// COMPLIANCE GUARDRAILS TESTS
// =============================================================================

describe('ComplianceGuardrails', () => {
  let guardrails: ComplianceGuardrails;

  beforeEach(() => {
    guardrails = new ComplianceGuardrails();
  });

  describe('checkEmergencyFund', () => {
    it('should warn when emergency fund status is none', () => {
      const profile: InvestmentProfile = {
        monthlyInvestableAmount: 25000,
        country: 'India',
        age: 30,
        employmentType: 'salaried',
        riskTolerance: 'medium',
        investmentHorizons: [5],
        goals: ['wealth_building'],
        emergencyFundStatus: 'none',
        liquidityNeeds: 'medium',
        investmentMode: 'sip',
      };

      const check = guardrails.checkEmergencyFund(profile);

      expect(check.status).toBe('none');
      expect(check.warning).toBeDefined();
      expect(check.recommendedAmount).toBeGreaterThan(0);
      expect(check.suggestedMonthlyAllocation).toBeDefined();
    });

    it('should not warn when emergency fund is adequate', () => {
      const profile: InvestmentProfile = {
        monthlyInvestableAmount: 25000,
        country: 'India',
        age: 30,
        employmentType: 'salaried',
        riskTolerance: 'medium',
        investmentHorizons: [5],
        goals: ['wealth_building'],
        emergencyFundStatus: 'adequate',
        liquidityNeeds: 'medium',
        investmentMode: 'sip',
      };

      const check = guardrails.checkEmergencyFund(profile);

      expect(check.status).toBe('adequate');
      expect(check.warning).toBeUndefined();
    });

    it('should recommend more months for self-employed', () => {
      const salariedProfile: InvestmentProfile = {
        monthlyInvestableAmount: 25000,
        country: 'India',
        age: 30,
        employmentType: 'salaried',
        riskTolerance: 'medium',
        investmentHorizons: [5],
        goals: ['wealth_building'],
        emergencyFundStatus: 'none',
        monthlyExpenses: 50000,
        liquidityNeeds: 'medium',
        investmentMode: 'sip',
      };

      const selfEmployedProfile: InvestmentProfile = {
        ...salariedProfile,
        employmentType: 'self_employed',
      };

      const salariedCheck = guardrails.checkEmergencyFund(salariedProfile);
      const selfEmployedCheck = guardrails.checkEmergencyFund(selfEmployedProfile);

      expect(selfEmployedCheck.recommendedAmount).toBeGreaterThan(salariedCheck.recommendedAmount);
    });
  });

  describe('getRisksAndDisclaimers', () => {
    it('should include main disclaimer', () => {
      const disclaimers = guardrails.getRisksAndDisclaimers();

      expect(disclaimers.mainDisclaimer).toBeDefined();
      expect(disclaimers.mainDisclaimer.toLowerCase()).toContain('not');
      expect(disclaimers.mainDisclaimer.toLowerCase()).toContain('financial advice');
    });

    it('should include multiple risk types', () => {
      const disclaimers = guardrails.getRisksAndDisclaimers();

      expect(disclaimers.risks.length).toBeGreaterThan(3);
      
      const riskTypes = disclaimers.risks.map(r => r.riskType);
      expect(riskTypes).toContain('Market Risk');
      expect(riskTypes).toContain('Liquidity Risk');
    });

    it('should recommend SEBI-registered advisor', () => {
      const disclaimers = guardrails.getRisksAndDisclaimers();

      expect(disclaimers.advisorRecommendation.toLowerCase()).toContain('sebi');
    });
  });

  describe('validateCompliance', () => {
    it('should fail validation for prohibited language', () => {
      const badRecommendation = {
        profileSummary: { assumptions: [] },
        risksAndDisclaimers: {
          mainDisclaimer: 'Guaranteed returns of 20%',
          risks: [],
        },
      } as any;

      const isValid = guardrails.validateCompliance(badRecommendation);
      expect(isValid).toBe(false);
    });

    it('should fail validation when disclaimer is missing', () => {
      const badRecommendation = {
        profileSummary: { assumptions: [] },
        risksAndDisclaimers: {
          mainDisclaimer: '',
          risks: [],
        },
      } as any;

      const isValid = guardrails.validateCompliance(badRecommendation);
      expect(isValid).toBe(false);
    });
  });
});

// =============================================================================
// AGE ADJUSTMENT TESTS
// =============================================================================

describe('getAgeAdjustment', () => {
  it('should increase equity for young investors', () => {
    const adjustment = getAgeAdjustment(25);
    expect(adjustment).toBeGreaterThan(0);
  });

  it('should have no adjustment for middle-aged investors', () => {
    const adjustment = getAgeAdjustment(35);
    expect(adjustment).toBe(0);
  });

  it('should decrease equity for pre-retirement', () => {
    const adjustment = getAgeAdjustment(50);
    expect(adjustment).toBeLessThan(0);
  });

  it('should significantly decrease equity for retired', () => {
    const adjustment = getAgeAdjustment(65);
    expect(adjustment).toBeLessThan(-10);
  });
});

// =============================================================================
// INTEGRATION TEST - FULL RECOMMENDATION
// =============================================================================

describe('InvestmentAgent - Full Recommendation', () => {
  let agent: InvestmentAgent;

  beforeEach(() => {
    agent = new InvestmentAgent();
  });

  it('should generate complete recommendation', () => {
    const recommendation = agent.getFullRecommendation({
      monthlyInvestableAmount: 25000,
      age: 28,
      riskTolerance: 'medium',
      investmentHorizons: [7],
      goals: ['wealth_building'],
      emergencyFundStatus: 'none',
    });

    // Profile summary
    expect(recommendation.profileSummary).toBeDefined();
    expect(recommendation.profileSummary.monthlyInvestableAmount).toBe(25000);

    // Emergency fund check
    expect(recommendation.emergencyFundCheck).toBeDefined();
    expect(recommendation.emergencyFundCheck.warning).toBeDefined(); // Should warn since status is 'none'

    // Allocation
    expect(recommendation.allocation).toBeDefined();
    expect(recommendation.allocation.allocations.length).toBeGreaterThan(0);

    // Projections
    expect(recommendation.projections).toBeDefined();
    expect(recommendation.projections.horizonProjections.length).toBe(1);

    // Mutual fund buckets
    expect(recommendation.mutualFundBuckets).toBeDefined();

    // Action plan
    expect(recommendation.actionPlan).toBeDefined();
    expect(recommendation.actionPlan.immediateActions.length).toBeGreaterThan(0);

    // Disclaimers
    expect(recommendation.risksAndDisclaimers).toBeDefined();
    expect(recommendation.risksAndDisclaimers.mainDisclaimer).toBeDefined();
  });

  it('should include timestamp', () => {
    const recommendation = agent.getFullRecommendation({
      monthlyInvestableAmount: 10000,
    });

    expect(recommendation.generatedAt).toBeDefined();
    expect(new Date(recommendation.generatedAt).getTime()).toBeLessThanOrEqual(Date.now());
  });
});
