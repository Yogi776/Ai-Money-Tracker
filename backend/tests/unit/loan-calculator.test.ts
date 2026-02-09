/**
 * Unit tests for loan-calculator.ts — pure functions.
 */

import {
  calculateEMI,
  generateAmortizationSchedule,
  computeLoanDashboard,
  simulateExtraMonthlyPayment,
  simulateLumpSumPrepayment,
  calculateEMIForTargetTenure,
  calculateTenureForIncreasedEMI,
  calculateInterestSavedForReducedTenure,
  computeNetSavings,
  compareScenarios,
  compareTenures,
  generateTips,
  type LoanInput,
  type SimulationResult,
} from '../../src/modules/loans/loan-calculator.js';

// ─── Test fixtures ──────────────────────────────────────────

const homeLoan: LoanInput = {
  principalAmount: 1000000, // 10 lakhs
  interestRateAnnual: 8.5,
  interestType: 'reducing_balance',
  tenureMonths: 240,
  startDate: '2024-01-01',
  emiDayOfMonth: 5,
  prepaymentAllowed: true,
  prepaymentPenaltyPercent: 2,
  foreclosureFeeFlat: 5000,
  loanType: 'home',
};

const simpleLoan: LoanInput = {
  principalAmount: 500000,
  interestRateAnnual: 10,
  interestType: 'simple_interest',
  tenureMonths: 60,
  startDate: '2024-06-01',
  prepaymentAllowed: true,
  prepaymentPenaltyPercent: 0,
  foreclosureFeeFlat: 0,
  loanType: 'personal',
};

// ─── EMI Calculation ────────────────────────────────────────

describe('calculateEMI', () => {
  it('should calculate reducing balance EMI for standard home loan', () => {
    const emi = calculateEMI(1000000, 8.5, 240, 'reducing_balance');
    // Known value for 10L at 8.5% for 20 years ≈ ₹8,678
    expect(emi).toBeGreaterThan(8600);
    expect(emi).toBeLessThan(8800);
  });

  it('should calculate simple interest EMI correctly', () => {
    const emi = calculateEMI(500000, 10, 60, 'simple_interest');
    // Total interest = 500000 * 10/100 * 60/12 = 250000
    // Total payable = 750000
    // EMI = 750000 / 60 = 12500
    expect(emi).toBe(12500);
  });

  it('should return 0 for non-positive principal or tenure', () => {
    expect(calculateEMI(0, 8.5, 240, 'reducing_balance')).toBe(0);
    expect(calculateEMI(100000, 8.5, 0, 'reducing_balance')).toBe(0);
    expect(calculateEMI(-100, 8.5, 12, 'reducing_balance')).toBe(0);
  });

  it('should handle 0% interest rate', () => {
    const emi = calculateEMI(120000, 0, 12, 'reducing_balance');
    expect(emi).toBe(10000);
  });
});

// ─── Amortization Schedule ──────────────────────────────────

describe('generateAmortizationSchedule', () => {
  it('should produce schedule length equal to tenure months', () => {
    const schedule = generateAmortizationSchedule(homeLoan);
    expect(schedule.length).toBe(homeLoan.tenureMonths);
  });

  it('should have closing principal near 0 in last row (reducing balance)', () => {
    const schedule = generateAmortizationSchedule(homeLoan);
    const lastRow = schedule[schedule.length - 1];
    expect(lastRow.closingPrincipal).toBeLessThanOrEqual(1); // rounding
  });

  it('should have all interest components sum to total interest', () => {
    const schedule = generateAmortizationSchedule(homeLoan);
    const totalInterest = schedule.reduce((s, r) => s + r.interestComponent, 0);
    // Total interest for 10L @ 8.5% for 20y ≈ 10.8L
    expect(totalInterest).toBeGreaterThan(1000000);
    expect(totalInterest).toBeLessThan(1200000);
  });

  it('should generate correct simple interest schedule', () => {
    const schedule = generateAmortizationSchedule(simpleLoan);
    expect(schedule.length).toBe(60);
    const totalInterest = schedule.reduce((s, r) => s + r.interestComponent, 0);
    // 500000 * 10% * 5 = 250000
    expect(Math.round(totalInterest)).toBe(250000);
  });

  it('should have cumulative principal equal to original principal at end', () => {
    const schedule = generateAmortizationSchedule(homeLoan);
    const lastRow = schedule[schedule.length - 1];
    expect(Math.abs(lastRow.cumulativePrincipalPaid - homeLoan.principalAmount)).toBeLessThan(5);
  });
});

// ─── Dashboard ──────────────────────────────────────────────

describe('computeLoanDashboard', () => {
  it('should return correct EMI and total payable', () => {
    const dashboard = computeLoanDashboard(homeLoan, []);
    expect(dashboard.emi).toBeGreaterThan(0);
    expect(dashboard.totalPayable).toBeGreaterThan(homeLoan.principalAmount);
  });

  it('should compute progress based on payments', () => {
    const payments = [
      { paymentDate: '2024-02-05', amount: 8700, paymentType: 'emi' as const },
      { paymentDate: '2024-03-05', amount: 8700, paymentType: 'emi' as const },
    ];
    const dashboard = computeLoanDashboard(homeLoan, payments);
    expect(dashboard.totalPaidToDate).toBe(17400);
    expect(dashboard.progressPercent).toBeGreaterThan(0);
  });

  it('should return remaining principal', () => {
    const dashboard = computeLoanDashboard(homeLoan, []);
    expect(dashboard.remainingPrincipal).toBe(homeLoan.principalAmount);
  });
});

// ─── Simulation: Extra Monthly Payment ──────────────────────

describe('simulateExtraMonthlyPayment', () => {
  it('should reduce tenure when extra monthly is paid', () => {
    const baseSchedule = generateAmortizationSchedule(homeLoan);
    const extraSchedule = simulateExtraMonthlyPayment(homeLoan, 2000);
    expect(extraSchedule.length).toBeLessThan(baseSchedule.length);
  });

  it('should reduce total interest paid', () => {
    const baseSchedule = generateAmortizationSchedule(homeLoan);
    const extraSchedule = simulateExtraMonthlyPayment(homeLoan, 2000);
    const baseInterest = baseSchedule.reduce((s, r) => s + r.interestComponent, 0);
    const extraInterest = extraSchedule.reduce((s, r) => s + r.interestComponent, 0);
    expect(extraInterest).toBeLessThan(baseInterest);
  });
});

// ─── Simulation: Lump Sum ───────────────────────────────────

describe('simulateLumpSumPrepayment', () => {
  it('should reduce total interest', () => {
    const baseSchedule = generateAmortizationSchedule(homeLoan);
    const lumpSchedule = simulateLumpSumPrepayment(homeLoan, 100000, 6);
    const baseInterest = baseSchedule.reduce((s, r) => s + r.interestComponent, 0);
    const lumpInterest = lumpSchedule.reduce((s, r) => s + r.interestComponent, 0);
    expect(lumpInterest).toBeLessThan(baseInterest);
  });
});

// ─── Net Savings ────────────────────────────────────────────

describe('computeNetSavings', () => {
  it('should subtract penalty and fee from interest saved', () => {
    const net = computeNetSavings(100000, 50000, 2, 5000);
    // penalty = 50000 * 2/100 = 1000
    // net = 100000 - 1000 - 5000 = 94000
    expect(net).toBe(94000);
  });

  it('should return full savings if no penalty or fee', () => {
    const net = computeNetSavings(50000, 100000, 0, 0);
    expect(net).toBe(50000);
  });
});

// ─── Tenure Calculators ─────────────────────────────────────

describe('calculateEMIForTargetTenure', () => {
  it('should return higher EMI for shorter tenure', () => {
    const baseEMI = calculateEMI(1000000, 8.5, 240, 'reducing_balance');
    const newEMI = calculateEMIForTargetTenure(1000000, 8.5, 180);
    expect(newEMI).toBeGreaterThan(baseEMI);
  });
});

describe('calculateTenureForIncreasedEMI', () => {
  it('should reduce tenure when EMI is increased', () => {
    const baseEMI = calculateEMI(homeLoan.principalAmount, homeLoan.interestRateAnnual, homeLoan.tenureMonths, homeLoan.interestType);
    const { tenureMonths } = calculateTenureForIncreasedEMI(homeLoan, baseEMI + 2000);
    expect(tenureMonths).toBeLessThan(homeLoan.tenureMonths);
  });
});

describe('calculateInterestSavedForReducedTenure', () => {
  it('should show positive interest savings', () => {
    const result = calculateInterestSavedForReducedTenure(homeLoan, 24);
    expect(result.interestSaved).toBeGreaterThan(0);
    expect(result.newEMI).toBeGreaterThan(result.baselineInterest / homeLoan.tenureMonths); // new EMI must be > 0
    expect(result.newTenure).toBe(homeLoan.tenureMonths - 24);
  });
});

// ─── Compare Scenarios ──────────────────────────────────────

describe('compareScenarios', () => {
  it('should rank scenarios by net savings descending', () => {
    const baseline: SimulationResult = {
      scenarioName: 'Baseline', emi: 8700, tenureMonths: 240,
      closeDate: '2044-01-01', totalInterest: 1088000, interestSaved: 0,
      extraOutflowPerMonth: 0, netSavings: 0, schedule: [],
    };
    const s1: SimulationResult = {
      ...baseline, scenarioName: 'Extra 1K', tenureMonths: 220,
      totalInterest: 900000, interestSaved: 188000, netSavings: 180000, extraOutflowPerMonth: 1000,
    };
    const s2: SimulationResult = {
      ...baseline, scenarioName: 'Extra 3K', tenureMonths: 190,
      totalInterest: 700000, interestSaved: 388000, netSavings: 370000, extraOutflowPerMonth: 3000,
    };

    const result = compareScenarios(baseline, [s1, s2]);
    expect(result.bestScenario?.scenarioName).toBe('Extra 3K');
    expect(result.scenarios[0].netSavings).toBeGreaterThan(result.scenarios[1].netSavings);
  });

  it('should return null best if no scenarios', () => {
    const baseline: SimulationResult = {
      scenarioName: 'Baseline', emi: 8700, tenureMonths: 240,
      closeDate: '2044-01-01', totalInterest: 1088000, interestSaved: 0,
      extraOutflowPerMonth: 0, netSavings: 0, schedule: [],
    };
    const result = compareScenarios(baseline, []);
    expect(result.bestScenario).toBeNull();
  });
});

// ─── Tips ───────────────────────────────────────────────────

describe('generateTips', () => {
  it('should include reducing balance tip for such loans', () => {
    const tips = generateTips(homeLoan);
    expect(tips.some(t => t.includes('reducing balance'))).toBe(true);
  });

  it('should include penalty warning when penalty exists', () => {
    const tips = generateTips(homeLoan);
    expect(tips.some(t => t.includes('penalty'))).toBe(true);
  });

  it('should always include disclaimer', () => {
    const tips = generateTips(simpleLoan);
    expect(tips.some(t => t.includes('Estimates only'))).toBe(true);
  });
});

// ─── Compare Tenures ─────────────────────────────────────────

describe('compareTenures', () => {
  it('should show shorter tenure has higher EMI but lower total interest', () => {
    const result = compareTenures(homeLoan, 240, 180);
    // Tenure A (240 months) should have lower EMI
    expect(result.tenureA.emi).toBeLessThan(result.tenureB.emi);
    // Tenure A (240 months) should have higher total interest
    expect(result.tenureA.totalInterest).toBeGreaterThan(result.tenureB.totalInterest);
  });

  it('should compute correct interest saved and months saved', () => {
    const result = compareTenures(homeLoan, 240, 180);
    const expectedInterestDiff = Math.abs(result.tenureA.totalInterest - result.tenureB.totalInterest);
    expect(result.interestSaved).toBeCloseTo(expectedInterestDiff, 0);
    expect(result.monthsSaved).toBe(60);
  });

  it('should show zero differences when both tenures are identical', () => {
    const result = compareTenures(homeLoan, 240, 240);
    expect(result.emiDifference).toBe(0);
    expect(result.interestSaved).toBe(0);
    expect(result.monthsSaved).toBe(0);
    expect(result.recommendation).toContain('identical');
  });

  it('should return correct close dates for each tenure', () => {
    const result = compareTenures(homeLoan, 240, 120);
    // Tenure A close date should be later than Tenure B
    expect(new Date(result.tenureA.closeDate).getTime()).toBeGreaterThan(new Date(result.tenureB.closeDate).getTime());
  });

  it('should include a recommendation string', () => {
    const result = compareTenures(homeLoan, 240, 180);
    expect(result.recommendation).toBeTruthy();
    expect(result.recommendation.length).toBeGreaterThan(10);
    expect(result.recommendation).toContain('saves');
  });

  it('should work for simple interest loans', () => {
    const result = compareTenures(simpleLoan, 60, 36);
    expect(result.tenureA.emi).toBeLessThan(result.tenureB.emi);
    expect(result.tenureA.totalInterest).toBeGreaterThan(result.tenureB.totalInterest);
    expect(result.monthsSaved).toBe(24);
  });
});
