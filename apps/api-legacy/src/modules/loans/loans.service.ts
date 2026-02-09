/**
 * Loans Service — CRUD, payments, dashboard, and recommendation operations.
 */

import { prisma } from '../../config/database.js';
import {
  type LoanInput,
  type PaymentRecord,
  type TenureComparison,
  calculateEMI,
  generateAmortizationSchedule,
  generatePaymentAwareSchedule,
  computeLoanDashboard,
  simulateExtraMonthlyPayment,
  simulateLumpSumPrepayment,
  calculateEMIForTargetCloseDate,
  calculateTenureForIncreasedEMI,
  calculateInterestSavedForReducedTenure,
  buildSimulationResult,
  compareScenarios,
  compareTenures,
  computeTenureSavingsGrid,
  generateTips,
} from './loan-calculator.js';

// ─── Input types ────────────────────────────────────────────────

export interface CreateLoanInput {
  loanName: string;
  lenderName?: string;
  loanType: string;
  principalAmount: number;
  interestRateAnnual: number;
  interestType: string;
  tenureMonths: number;
  startDate: string;
  emiDayOfMonth?: number;
  prepaymentAllowed?: boolean;
  prepaymentPenaltyPercent?: number;
  foreclosureFeeFlat?: number;
  notes?: string;
}

export interface CreatePaymentInput {
  paymentDate: string;
  amount: number;
  paymentType: string;
  notes?: string;
}

export interface RecommendationParams {
  extraPerMonth?: number;
  lumpSum?: number;
  lumpSumMonth?: number;
  reduceMonths?: number;
  increaseEmiBy?: number;
  targetCloseDate?: string;
  tenureA?: number;
  tenureB?: number;
}

// ─── Helpers ────────────────────────────────────────────────────

function toLoanInput(loan: {
  principalAmount: unknown;
  interestRateAnnual: unknown;
  interestType: string;
  tenureMonths: number;
  startDate: Date | string;
  emiDayOfMonth: number | null;
  prepaymentAllowed: boolean;
  prepaymentPenaltyPercent: unknown;
  foreclosureFeeFlat: unknown;
  loanType: string;
}): LoanInput {
  return {
    principalAmount: Number(loan.principalAmount),
    interestRateAnnual: Number(loan.interestRateAnnual),
    interestType: loan.interestType as 'reducing_balance' | 'simple_interest',
    tenureMonths: loan.tenureMonths,
    startDate: typeof loan.startDate === 'string' ? loan.startDate : loan.startDate.toISOString().split('T')[0],
    emiDayOfMonth: loan.emiDayOfMonth ?? undefined,
    prepaymentAllowed: loan.prepaymentAllowed,
    prepaymentPenaltyPercent: Number(loan.prepaymentPenaltyPercent),
    foreclosureFeeFlat: Number(loan.foreclosureFeeFlat),
    loanType: loan.loanType,
  };
}

function toPaymentRecords(payments: Array<{ paymentDate: Date | string; amount: unknown; paymentType: string }>): PaymentRecord[] {
  return payments.map(p => ({
    paymentDate: typeof p.paymentDate === 'string' ? p.paymentDate : p.paymentDate.toISOString().split('T')[0],
    amount: Number(p.amount),
    paymentType: p.paymentType as 'emi' | 'prepayment' | 'fee',
  }));
}

// ─── Service ────────────────────────────────────────────────────

export const loansService = {
  // ── CRUD ────────────────────────────────────────────────────

  async create(userId: string, input: CreateLoanInput) {
    return prisma.loan.create({
      data: {
        userId,
        loanName: input.loanName,
        lenderName: input.lenderName,
        loanType: input.loanType,
        principalAmount: input.principalAmount,
        interestRateAnnual: input.interestRateAnnual,
        interestType: input.interestType,
        tenureMonths: input.tenureMonths,
        startDate: new Date(input.startDate),
        emiDayOfMonth: input.emiDayOfMonth,
        prepaymentAllowed: input.prepaymentAllowed ?? true,
        prepaymentPenaltyPercent: input.prepaymentPenaltyPercent ?? 0,
        foreclosureFeeFlat: input.foreclosureFeeFlat ?? 0,
        notes: input.notes,
      },
    });
  },

  async getAll(userId: string, filters?: { status?: string; loanType?: string }) {
    return prisma.loan.findMany({
      where: {
        userId,
        deletedAt: null,
        ...(filters?.status && { status: filters.status }),
        ...(filters?.loanType && { loanType: filters.loanType }),
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });
  },

  async getById(userId: string, id: string) {
    return prisma.loan.findFirst({
      where: { id, userId, deletedAt: null },
    });
  },

  async update(userId: string, id: string, input: Partial<CreateLoanInput>) {
    await prisma.loan.updateMany({
      where: { id, userId, deletedAt: null },
      data: {
        ...input,
        startDate: input.startDate ? new Date(input.startDate) : undefined,
      },
    });
    return prisma.loan.findFirst({ where: { id, userId } });
  },

  async softDelete(userId: string, id: string) {
    return prisma.loan.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
  },

  // ── Payments ────────────────────────────────────────────────

  async addPayment(userId: string, loanId: string, input: CreatePaymentInput) {
    // Verify ownership
    const loan = await prisma.loan.findFirst({ where: { id: loanId, userId, deletedAt: null } });
    if (!loan) throw new Error('Loan not found');

    // Validate input
    if (!input.amount || input.amount <= 0) throw new Error('Payment amount must be greater than zero');
    const validTypes = ['emi', 'prepayment', 'fee'];
    if (!input.paymentType || !validTypes.includes(input.paymentType)) {
      throw new Error(`Invalid payment type. Must be one of: ${validTypes.join(', ')}`);
    }
    if (!input.paymentDate || isNaN(Date.parse(input.paymentDate))) {
      throw new Error('Invalid payment date');
    }

    return prisma.loanPayment.create({
      data: {
        loanId,
        paymentDate: new Date(input.paymentDate),
        amount: input.amount,
        paymentType: input.paymentType,
        notes: input.notes,
      },
    });
  },

  async getPayments(userId: string, loanId: string) {
    // Verify ownership
    const loan = await prisma.loan.findFirst({ where: { id: loanId, userId, deletedAt: null } });
    if (!loan) throw new Error('Loan not found');

    return prisma.loanPayment.findMany({
      where: { loanId },
      orderBy: { paymentDate: 'desc' },
    });
  },

  async updatePayment(userId: string, loanId: string, paymentId: string, input: Partial<CreatePaymentInput>) {
    const loan = await prisma.loan.findFirst({ where: { id: loanId, userId, deletedAt: null } });
    if (!loan) throw new Error('Loan not found');

    const existing = await prisma.loanPayment.findFirst({ where: { id: paymentId, loanId } });
    if (!existing) throw new Error('Payment not found');

    // Validate input fields when present
    if (input.amount !== undefined && input.amount <= 0) {
      throw new Error('Payment amount must be greater than zero');
    }
    const validTypes = ['emi', 'prepayment', 'fee'];
    if (input.paymentType && !validTypes.includes(input.paymentType)) {
      throw new Error(`Invalid payment type. Must be one of: ${validTypes.join(', ')}`);
    }
    if (input.paymentDate && isNaN(Date.parse(input.paymentDate))) {
      throw new Error('Invalid payment date');
    }

    return prisma.loanPayment.update({
      where: { id: paymentId },
      data: {
        ...(input.paymentDate && { paymentDate: new Date(input.paymentDate) }),
        ...(input.amount !== undefined && { amount: input.amount }),
        ...(input.paymentType && { paymentType: input.paymentType }),
        ...(input.notes !== undefined && { notes: input.notes }),
      },
    });
  },

  async deletePayment(userId: string, loanId: string, paymentId: string) {
    const loan = await prisma.loan.findFirst({ where: { id: loanId, userId, deletedAt: null } });
    if (!loan) throw new Error('Loan not found');

    return prisma.loanPayment.deleteMany({
      where: { id: paymentId, loanId },
    });
  },

  // ── Dashboard ───────────────────────────────────────────────

  async getDashboard(userId: string, loanId: string) {
    const loan = await prisma.loan.findFirst({ where: { id: loanId, userId, deletedAt: null } });
    if (!loan) throw new Error('Loan not found');

    const payments = await prisma.loanPayment.findMany({
      where: { loanId },
      orderBy: { paymentDate: 'asc' },
    });

    const loanInput = toLoanInput(loan);
    const paymentRecords = toPaymentRecords(payments);

    const dashboard = computeLoanDashboard(loanInput, paymentRecords);

    // Use payment-aware schedule when actual payments exist
    const schedule = paymentRecords.length > 0
      ? generatePaymentAwareSchedule(loanInput, paymentRecords)
      : generateAmortizationSchedule(loanInput);

    // Update dashboard close date and remaining interest from the payment-aware schedule
    if (schedule.length > 0) {
      const projectedRows = schedule.filter(r => r.status === 'projected');
      if (projectedRows.length > 0) {
        dashboard.estimatedCloseDate = schedule[schedule.length - 1].paymentDate;
        dashboard.remainingInterestEstimate = Math.round(
          projectedRows.reduce((s, r) => s + r.interestComponent, 0) * 100
        ) / 100;
        dashboard.remainingBalance = Math.round(
          (dashboard.remainingPrincipal + dashboard.remainingInterestEstimate) * 100
        ) / 100;
      } else if (paymentRecords.length > 0) {
        // All payments made, no projected rows — loan is fully paid
        dashboard.estimatedCloseDate = schedule[schedule.length - 1].paymentDate;
        dashboard.remainingInterestEstimate = 0;
        dashboard.remainingBalance = dashboard.remainingPrincipal;
      }
    }

    return { loan, dashboard, schedule };
  },

  // ── Recommendations ─────────────────────────────────────────

  async getRecommendations(userId: string, loanId: string, params: RecommendationParams) {
    const loan = await prisma.loan.findFirst({ where: { id: loanId, userId, deletedAt: null } });
    if (!loan) throw new Error('Loan not found');

    const loanInput = toLoanInput(loan);
    const baselineSchedule = generateAmortizationSchedule(loanInput);
    const baselineInterest = baselineSchedule.reduce((s, row) => s + row.interestComponent, 0);
    const baselineEMI = calculateEMI(loanInput.principalAmount, loanInput.interestRateAnnual, loanInput.tenureMonths, loanInput.interestType);

    const baseline = buildSimulationResult('Baseline', loanInput, baselineSchedule, baselineInterest, baselineEMI);
    const scenarios = [];

    // A) Extra monthly payment
    if (params.extraPerMonth && params.extraPerMonth > 0) {
      const schedule = simulateExtraMonthlyPayment(loanInput, params.extraPerMonth);
      scenarios.push(buildSimulationResult(
        `Extra ₹${params.extraPerMonth.toLocaleString('en-IN')}/month`,
        loanInput, schedule, baselineInterest, baselineEMI, params.extraPerMonth,
        params.extraPerMonth * schedule.length
      ));
    }

    // B) Lump sum prepayment
    if (params.lumpSum && params.lumpSum > 0) {
      const month = params.lumpSumMonth ?? 0;
      const schedule = simulateLumpSumPrepayment(loanInput, params.lumpSum, month);
      scenarios.push(buildSimulationResult(
        `Lump sum ₹${params.lumpSum.toLocaleString('en-IN')}`,
        loanInput, schedule, baselineInterest, baselineEMI, 0, params.lumpSum
      ));
    }

    // C) Reduce tenure
    if (params.reduceMonths && params.reduceMonths > 0) {
      const result = calculateInterestSavedForReducedTenure(loanInput, params.reduceMonths);
      const newLoan: LoanInput = { ...loanInput, tenureMonths: result.newTenure };
      const schedule = generateAmortizationSchedule(newLoan);
      scenarios.push(buildSimulationResult(
        `Reduce ${params.reduceMonths} months`,
        loanInput, schedule, baselineInterest, baselineEMI, result.newEMI - baselineEMI
      ));
    }

    // D) Target close date
    if (params.targetCloseDate) {
      const newEMI = calculateEMIForTargetCloseDate(loanInput, params.targetCloseDate);
      const { schedule } = calculateTenureForIncreasedEMI(loanInput, newEMI);
      if (schedule.length > 0) {
        scenarios.push(buildSimulationResult(
          `Close by ${params.targetCloseDate}`,
          loanInput, schedule, baselineInterest, baselineEMI, newEMI - baselineEMI
        ));
      }
    }

    // E) Increase EMI by amount
    if (params.increaseEmiBy && params.increaseEmiBy > 0) {
      const newEMI = baselineEMI + params.increaseEmiBy;
      const { schedule } = calculateTenureForIncreasedEMI(loanInput, newEMI);
      if (schedule.length > 0) {
        scenarios.push(buildSimulationResult(
          `Increase EMI by ₹${params.increaseEmiBy.toLocaleString('en-IN')}`,
          loanInput, schedule, baselineInterest, baselineEMI, params.increaseEmiBy
        ));
      }
    }

    const comparison = compareScenarios(baseline, scenarios);
    const tips = generateTips(loanInput);

    // F) Tenure comparison
    let tenureComparison: TenureComparison | undefined;
    if (params.tenureA && params.tenureB && params.tenureA > 0 && params.tenureB > 0) {
      tenureComparison = compareTenures(loanInput, params.tenureA, params.tenureB);
    }

    // G) Tenure savings grid (N-3, N-5, N-7, N-10 years)
    const tenureSavingsGrid = computeTenureSavingsGrid(loanInput, [3, 5, 7, 10]);

    return { ...comparison, tips, tenureComparison, tenureSavingsGrid };
  },
};
