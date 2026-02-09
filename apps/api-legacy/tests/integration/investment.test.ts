/**
 * Integration Tests for Investment Agent
 * Tests the full flow from OpenAI tools to agent responses
 */

import { describe, it, expect } from '@jest/globals';
import { investmentAgent } from '../../src/modules/assistant/agents/investment-agent';
import { AGENT_ROLES } from '../../src/modules/assistant/agent-registry';
import { intentClassifier } from '../../src/modules/assistant/intent-classifier';

// =============================================================================
// AGENT REGISTRY INTEGRATION TESTS
// =============================================================================

describe('Investment Agent Registry', () => {
  it('should be registered in AGENT_ROLES', () => {
    const investmentRole = AGENT_ROLES.find(a => a.id === 'investment');
    
    expect(investmentRole).toBeDefined();
    expect(investmentRole!.name).toBe('Investment Suggestion Agent');
    expect(investmentRole!.toolNames).toContain('get_full_investment_recommendation');
  });

  it('should have correct keywords registered', () => {
    const investmentRole = AGENT_ROLES.find(a => a.id === 'investment');
    
    expect(investmentRole!.keywords).toContain('invest');
    expect(investmentRole!.keywords).toContain('sip');
    expect(investmentRole!.keywords).toContain('mutual fund');
    expect(investmentRole!.keywords).toContain('portfolio');
  });

  it('should have keyword weights defined', () => {
    const investmentRole = AGENT_ROLES.find(a => a.id === 'investment');
    
    expect(investmentRole!.keywordWeights['where should i invest']).toBeGreaterThanOrEqual(10);
    expect(investmentRole!.keywordWeights['investment suggestion']).toBeGreaterThanOrEqual(10);
    expect(investmentRole!.keywordWeights['start sip']).toBeGreaterThanOrEqual(8);
  });
});

// =============================================================================
// INTENT CLASSIFIER INTEGRATION TESTS
// =============================================================================

describe('Intent Classifier - Investment Queries', () => {
  it('should classify "where should I invest" as investment intent', () => {
    const result = intentClassifier.classify('Where should I invest my savings?');
    
    expect(result.primaryAgent).toBe('investment');
    expect(result.confidence).toBeGreaterThan(0);
  });

  it('should classify SIP queries as investment intent', () => {
    const result = intentClassifier.classify('I want to start SIP of Rs 25000 per month');
    
    expect(result.primaryAgent).toBe('investment');
  });

  it('should classify mutual fund queries as investment intent', () => {
    const result = intentClassifier.classify('Suggest mutual funds for wealth building');
    
    expect(result.primaryAgent).toBe('investment');
  });

  it('should classify return projection queries as investment intent', () => {
    const result = intentClassifier.classify('What returns can I expect from investing 50000 monthly for 7 years?');
    
    expect(result.primaryAgent).toBe('investment');
  });

  it('should detect investment intent type', () => {
    const result = intentClassifier.classify('Where should I invest 25000 monthly for retirement?');
    
    expect(result.detectedIntents).toContain('investment');
  });

  it('should extract amount from investment query', () => {
    const result = intentClassifier.classify('I want to invest Rs 30,000 monthly');
    
    expect(result.extractedEntities.amount).toBe(30000);
  });

  it('should prefer investment over advisor for investment-specific queries', () => {
    const result = intentClassifier.classify('How should I allocate my portfolio between equity and debt?');
    
    // Should prefer investment agent over advisor for allocation queries
    expect(result.primaryAgent === 'investment' || result.alternativeAgents.some(a => a.agentId === 'investment')).toBe(true);
  });
});

// =============================================================================
// TOOL EXECUTION TESTS
// =============================================================================

describe('Investment Agent Tool Execution', () => {
  describe('collect_investment_profile', () => {
    it('should collect profile with minimal input', async () => {
      const result = await investmentAgent.executeTool('collect_investment_profile', {
        monthlyInvestableAmount: 25000,
      });

      expect(result).toBeDefined();
      const typedResult = result as { profile: { monthlyInvestableAmount: number }; summary: { assumptions: string[] } };
      expect(typedResult.profile.monthlyInvestableAmount).toBe(25000);
      expect(typedResult.summary.assumptions.length).toBeGreaterThan(0);
    });

    it('should collect profile with full input', async () => {
      const result = await investmentAgent.executeTool('collect_investment_profile', {
        monthlyInvestableAmount: 50000,
        age: 35,
        riskTolerance: 'high',
        investmentHorizons: [5, 7, 11],
        goals: ['retirement', 'wealth_building'],
        emergencyFundStatus: 'adequate',
      });

      expect(result).toBeDefined();
      const typedResult = result as { profile: { age: number; riskTolerance: string } };
      expect(typedResult.profile.age).toBe(35);
      expect(typedResult.profile.riskTolerance).toBe('high');
    });
  });

  describe('get_investment_allocation', () => {
    it('should return allocation for given profile', async () => {
      const result = await investmentAgent.executeTool('get_investment_allocation', {
        age: 30,
        monthlyInvestableAmount: 25000,
        riskTolerance: 'medium',
        investmentHorizons: [5, 7],
      });

      expect(result).toBeDefined();
      const allocation = result as { totalMonthlyInvestment: number; allocations: { assetClass: string; percentage: number }[] };
      expect(allocation.totalMonthlyInvestment).toBe(25000);
      expect(allocation.allocations.length).toBeGreaterThan(0);
      
      // Sum of percentages should be 100
      const totalPercentage = allocation.allocations.reduce((sum, a) => sum + a.percentage, 0);
      expect(totalPercentage).toBe(100);
    });
  });

  describe('calculate_investment_projections', () => {
    it('should calculate projections for given allocation', async () => {
      const result = await investmentAgent.executeTool('calculate_investment_projections', {
        monthlyInvestment: 25000,
        allocation: {
          equity: 60,
          debt: 25,
          gold: 10,
          cash: 5,
        },
        horizons: [3, 5, 7],
      });

      expect(result).toBeDefined();
      const projections = result as { horizonProjections: { horizonYears: number; projections: { base: { futureValue: number } } }[] };
      expect(projections.horizonProjections.length).toBe(3);
      
      // Longer horizon should have higher FV
      const fv3 = projections.horizonProjections.find(p => p.horizonYears === 3)!.projections.base.futureValue;
      const fv7 = projections.horizonProjections.find(p => p.horizonYears === 7)!.projections.base.futureValue;
      expect(fv7).toBeGreaterThan(fv3);
    });
  });

  describe('get_market_context', () => {
    it('should return market context', async () => {
      const result = await investmentAgent.executeTool('get_market_context', {});

      expect(result).toBeDefined();
      const context = result as { interestRateDirection: string; disclaimer: string };
      expect(context.interestRateDirection).toBeDefined();
      expect(context.disclaimer).toBeDefined();
    });
  });

  describe('get_full_investment_recommendation', () => {
    it('should return complete recommendation', async () => {
      const result = await investmentAgent.executeTool('get_full_investment_recommendation', {
        monthlyInvestableAmount: 30000,
        age: 28,
        riskTolerance: 'medium',
        investmentHorizons: [5, 7],
        goals: ['wealth_building'],
        emergencyFundStatus: 'partial',
      });

      expect(result).toBeDefined();
      const recommendation = result as {
        profileSummary: { monthlyInvestableAmount: number };
        emergencyFundCheck: { status: string };
        allocation: { totalMonthlyInvestment: number };
        projections: { horizonProjections: unknown[] };
        actionPlan: { immediateActions: unknown[] };
        risksAndDisclaimers: { mainDisclaimer: string };
        generatedAt: string;
      };

      expect(recommendation.profileSummary.monthlyInvestableAmount).toBe(30000);
      expect(recommendation.allocation.totalMonthlyInvestment).toBe(30000);
      expect(recommendation.projections.horizonProjections.length).toBe(2);
      expect(recommendation.risksAndDisclaimers.mainDisclaimer).toBeDefined();
      expect(recommendation.generatedAt).toBeDefined();
    });

    it('should warn about emergency fund when status is none', async () => {
      const result = await investmentAgent.executeTool('get_full_investment_recommendation', {
        monthlyInvestableAmount: 20000,
        emergencyFundStatus: 'none',
      });

      const recommendation = result as { emergencyFundCheck: { warning?: string; status: string } };
      expect(recommendation.emergencyFundCheck.status).toBe('none');
      expect(recommendation.emergencyFundCheck.warning).toBeDefined();
    });
  });

  describe('unknown tool', () => {
    it('should throw error for unknown tool', async () => {
      await expect(
        investmentAgent.executeTool('unknown_tool', {})
      ).rejects.toThrow('Unknown tool');
    });
  });
});

// =============================================================================
// EDGE CASE TESTS
// =============================================================================

describe('Investment Agent Edge Cases', () => {
  it('should handle minimum investment amount', () => {
    const recommendation = investmentAgent.getFullRecommendation({
      monthlyInvestableAmount: 500, // Minimum ₹500
    });

    expect(recommendation).toBeDefined();
    expect(recommendation.allocation.totalMonthlyInvestment).toBe(500);
  });

  it('should handle retirement age profile', () => {
    const recommendation = investmentAgent.getFullRecommendation({
      monthlyInvestableAmount: 50000,
      age: 65,
      employmentType: 'retired',
      riskTolerance: 'low',
    });

    // Should have conservative allocation for retired
    const equity = recommendation.allocation.allocations.find(a => a.assetClass === 'equity');
    expect(equity!.percentage).toBeLessThanOrEqual(30);
  });

  it('should handle short horizon with high risk profile', () => {
    const recommendation = investmentAgent.getFullRecommendation({
      monthlyInvestableAmount: 100000,
      age: 25,
      riskTolerance: 'high',
      investmentHorizons: [3], // Short horizon
    });

    // Even with high risk, short horizon should reduce equity
    const equity = recommendation.allocation.allocations.find(a => a.assetClass === 'equity');
    expect(equity!.percentage).toBeLessThan(80);
  });

  it('should handle all horizons request', () => {
    const recommendation = investmentAgent.getFullRecommendation({
      monthlyInvestableAmount: 25000,
      investmentHorizons: [3, 5, 7, 11],
    });

    expect(recommendation.projections.horizonProjections.length).toBe(4);
  });

  it('should handle Shariah-compliant constraint', () => {
    const recommendation = investmentAgent.getFullRecommendation({
      monthlyInvestableAmount: 25000,
      shariah: true,
    });

    // Should note constraint was applied
    expect(
      recommendation.allocation.constraintsApplied?.some(c => c.toLowerCase().includes('shariah'))
    ).toBe(true);
  });

  it('should handle ESG constraint', () => {
    const recommendation = investmentAgent.getFullRecommendation({
      monthlyInvestableAmount: 25000,
      esg: true,
    });

    expect(
      recommendation.allocation.constraintsApplied?.some(c => c.toLowerCase().includes('esg'))
    ).toBe(true);
  });
});

// =============================================================================
// COMPLIANCE TESTS
// =============================================================================

describe('Investment Agent Compliance', () => {
  it('should always include disclaimer in recommendations', () => {
    const recommendation = investmentAgent.getFullRecommendation({
      monthlyInvestableAmount: 25000,
    });

    expect(recommendation.risksAndDisclaimers.mainDisclaimer).toBeDefined();
    expect(recommendation.risksAndDisclaimers.mainDisclaimer.length).toBeGreaterThan(50);
  });

  it('should never use guaranteed return language', () => {
    const recommendation = investmentAgent.getFullRecommendation({
      monthlyInvestableAmount: 50000,
    });

    const jsonString = JSON.stringify(recommendation).toLowerCase();
    
    expect(jsonString).not.toContain('guaranteed return');
    expect(jsonString).not.toContain('risk-free');
    expect(jsonString).not.toContain('assured return');
  });

  it('should include SEBI advisor recommendation', () => {
    const recommendation = investmentAgent.getFullRecommendation({
      monthlyInvestableAmount: 25000,
    });

    const advisorRec = recommendation.risksAndDisclaimers.advisorRecommendation.toLowerCase();
    expect(advisorRec).toContain('sebi');
    expect(advisorRec).toContain('advisor');
  });

  it('should include multiple risk types', () => {
    const recommendation = investmentAgent.getFullRecommendation({
      monthlyInvestableAmount: 25000,
    });

    const riskTypes = recommendation.risksAndDisclaimers.risks.map(r => r.riskType);
    expect(riskTypes.length).toBeGreaterThanOrEqual(5);
    expect(riskTypes).toContain('Market Risk');
    expect(riskTypes).toContain('Inflation Risk');
  });
});
