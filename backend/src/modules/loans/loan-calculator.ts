/**
 * Loan Calculator — Pure functions for EMI, amortization, simulations, and scenario comparison.
 * Zero database dependencies. All monetary values use high precision internally, rounded to 2 decimals on output.
 */

// ─── Types ──────────────────────────────────────────────────────

export interface LoanInput {
  principalAmount: number;
  interestRateAnnual: number; // APR %
  interestType: 'reducing_balance' | 'simple_interest';
  tenureMonths: number;
  startDate: string; // ISO date
  emiDayOfMonth?: number; // 1-28
  prepaymentAllowed: boolean;
  prepaymentPenaltyPercent: number;
  foreclosureFeeFlat: number;
  loanType: string;
}

export interface AmortizationRow {
  monthNumber: number;
  paymentDate: string;
  openingPrincipal: number;
  emiAmount: number;
  interestComponent: number;
  principalComponent: number;
  closingPrincipal: number;
  cumulativeInterestPaid: number;
  cumulativePrincipalPaid: number;
  status?: 'paid' | 'projected';
}

export interface LoanDashboardData {
  emi: number;
  totalPayable: number;
  totalInterest: number;
  totalPrincipalPaidToDate: number;
  totalInterestPaidToDate: number;
  totalPaidToDate: number;
  remainingPrincipal: number;
  remainingInterestEstimate: number;
  remainingBalance: number;
  progressPercent: number;
  nextPaymentDate: string | null;
  nextPaymentAmount: number;
  estimatedCloseDate: string;
}

export interface SimulationResult {
  scenarioName: string;
  emi: number;
  tenureMonths: number;
  closeDate: string;
  totalInterest: number;
  interestSaved: number;
  extraOutflowPerMonth: number;
  netSavings: number;
  schedule: AmortizationRow[];
}

export interface ScenarioComparison {
  baseline: SimulationResult;
  scenarios: SimulationResult[];
  bestScenario: SimulationResult | null;
  bestExplanation: string;
}

export interface PaymentRecord {
  paymentDate: string;
  amount: number;
  paymentType: 'emi' | 'prepayment' | 'fee';
}

export interface TenureSide {
  tenureMonths: number;
  emi: number;
  totalInterest: number;
  totalPayable: number;
  closeDate: string;
}

export interface TenureComparison {
  tenureA: TenureSide;
  tenureB: TenureSide;
  emiDifference: number;
  interestSaved: number;
  monthsSaved: number;
  recommendation: string;
}

export interface TenureSavingsRow {
  offsetYears: number;
  tenureMonths: number;
  emi: number;
  totalInterest: number;
  totalPayable: number;
  closeDate: string;
  interestSaved: number;
  emiIncrease: number;
}

export interface TenureSavingsGrid {
  baseline: TenureSide;
  rows: TenureSavingsRow[];
}

// ─── Rounding ───────────────────────────────────────────────────

function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

// ─── Date helpers ───────────────────────────────────────────────

function getPaymentDate(startDate: string, monthOffset: number, emiDay?: number): string {
  const d = new Date(startDate + 'T00:00:00Z');
  d.setUTCMonth(d.getUTCMonth() + monthOffset);
  if (emiDay) {
    const maxDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    d.setUTCDate(Math.min(emiDay, maxDay));
  }
  return d.toISOString().split('T')[0];
}

function monthsBetween(startStr: string, endStr: string): number {
  const s = new Date(startStr + 'T00:00:00Z');
  const e = new Date(endStr + 'T00:00:00Z');
  return (e.getUTCFullYear() - s.getUTCFullYear()) * 12 + (e.getUTCMonth() - s.getUTCMonth());
}

// ─── Core Calculations ─────────────────────────────────────────

/**
 * Calculate EMI amount.
 * Reducing balance: P * r * (1+r)^n / ((1+r)^n - 1)
 * Simple interest: (P + P * APR/100 * tenure/12) / tenure
 */
export function calculateEMI(
  principal: number,
  annualRate: number,
  tenureMonths: number,
  interestType: 'reducing_balance' | 'simple_interest'
): number {
  if (principal <= 0 || tenureMonths <= 0 || annualRate < 0) return 0;

  if (interestType === 'simple_interest') {
    const totalInterest = principal * (annualRate / 100) * (tenureMonths / 12);
    return r2((principal + totalInterest) / tenureMonths);
  }

  // Reducing balance
  if (annualRate === 0) return r2(principal / tenureMonths);
  const r = annualRate / 12 / 100;
  const factor = Math.pow(1 + r, tenureMonths);
  return r2((principal * r * factor) / (factor - 1));
}

/**
 * Generate the full amortization schedule for a loan.
 */
export function generateAmortizationSchedule(loan: LoanInput): AmortizationRow[] {
  if (loan.principalAmount <= 0 || loan.tenureMonths <= 0 || loan.interestRateAnnual < 0) return [];
  const rows: AmortizationRow[] = [];
  const emi = calculateEMI(loan.principalAmount, loan.interestRateAnnual, loan.tenureMonths, loan.interestType);

  if (loan.interestType === 'simple_interest') {
    const totalInterest = loan.principalAmount * (loan.interestRateAnnual / 100) * (loan.tenureMonths / 12);
    const monthlyInterest = totalInterest / loan.tenureMonths;
    const monthlyPrincipal = loan.principalAmount / loan.tenureMonths;
    let cumulativeInterest = 0;
    let cumulativePrincipal = 0;
    let opening = loan.principalAmount;

    for (let m = 1; m <= loan.tenureMonths; m++) {
      cumulativeInterest += monthlyInterest;
      cumulativePrincipal += monthlyPrincipal;
      const closing = Math.max(0, opening - monthlyPrincipal);
      rows.push({
        monthNumber: m,
        paymentDate: getPaymentDate(loan.startDate, m, loan.emiDayOfMonth),
        openingPrincipal: r2(opening),
        emiAmount: r2(emi),
        interestComponent: r2(monthlyInterest),
        principalComponent: r2(monthlyPrincipal),
        closingPrincipal: r2(closing),
        cumulativeInterestPaid: r2(cumulativeInterest),
        cumulativePrincipalPaid: r2(cumulativePrincipal),
      });
      opening = closing;
    }
    return rows;
  }

  // Reducing balance
  const r = loan.interestRateAnnual / 12 / 100;
  let opening = loan.principalAmount;
  let cumulativeInterest = 0;
  let cumulativePrincipal = 0;

  for (let m = 1; m <= loan.tenureMonths; m++) {
    const interest = opening * r;
    const actualEmi = m === loan.tenureMonths ? opening + interest : emi; // last month adjustment
    const principalPaid = actualEmi - interest;
    const closing = Math.max(0, opening - principalPaid);

    cumulativeInterest += interest;
    cumulativePrincipal += principalPaid;

    rows.push({
      monthNumber: m,
      paymentDate: getPaymentDate(loan.startDate, m, loan.emiDayOfMonth),
      openingPrincipal: r2(opening),
      emiAmount: r2(actualEmi),
      interestComponent: r2(interest),
      principalComponent: r2(principalPaid),
      closingPrincipal: r2(closing),
      cumulativeInterestPaid: r2(cumulativeInterest),
      cumulativePrincipalPaid: r2(cumulativePrincipal),
    });
    opening = closing;
  }
  return rows;
}

/**
 * Generate a payment-aware amortization schedule.
 * Phase 1: walk through actual payments to build "paid" rows.
 * Phase 2: from the remaining principal, project the rest of the schedule.
 */
export function generatePaymentAwareSchedule(
  loan: LoanInput,
  payments: PaymentRecord[]
): AmortizationRow[] {
  const relevantPayments = payments
    .filter(p => p.paymentType === 'emi' || p.paymentType === 'prepayment')
    .sort((a, b) => a.paymentDate.localeCompare(b.paymentDate));

  if (relevantPayments.length === 0) {
    return generateAmortizationSchedule(loan);
  }

  const rows: AmortizationRow[] = [];
  let remaining = loan.principalAmount;
  let cumulativeInterest = 0;
  let cumulativePrincipal = 0;
  const monthlyRate = loan.interestRateAnnual / 12 / 100;

  // ── Phase 1: Paid rows ────────────────────────────────────
  for (let i = 0; i < relevantPayments.length; i++) {
    const payment = relevantPayments[i];
    if (remaining <= 0.01) break;

    let interestDue: number;
    let principalPart: number;

    if (payment.paymentType === 'prepayment') {
      // Prepayments go entirely toward principal — no interest component
      interestDue = 0;
      principalPart = Math.min(payment.amount, remaining);
    } else if (loan.interestType === 'reducing_balance') {
      interestDue = remaining * monthlyRate;
      principalPart = Math.max(0, Math.min(payment.amount - interestDue, remaining));
    } else {
      // Simple interest: fixed split per month
      const totalInterest = loan.principalAmount * (loan.interestRateAnnual / 100) * (loan.tenureMonths / 12);
      interestDue = totalInterest / loan.tenureMonths;
      principalPart = Math.max(0, Math.min(payment.amount - interestDue, remaining));
    }

    const closing = Math.max(0, remaining - principalPart);
    cumulativeInterest += interestDue;
    cumulativePrincipal += principalPart;

    rows.push({
      monthNumber: i + 1,
      paymentDate: typeof payment.paymentDate === 'string'
        ? payment.paymentDate.split('T')[0]
        : payment.paymentDate,
      openingPrincipal: r2(remaining),
      emiAmount: r2(payment.amount),
      interestComponent: r2(interestDue),
      principalComponent: r2(principalPart),
      closingPrincipal: r2(closing),
      cumulativeInterestPaid: r2(cumulativeInterest),
      cumulativePrincipalPaid: r2(cumulativePrincipal),
      status: 'paid',
    });

    remaining = closing;
  }

  // ── Phase 2: Projected rows from remaining principal ──────
  if (remaining > 0.01) {
    const paidMonths = rows.length;
    const remainingTenure = Math.max(1, loan.tenureMonths - paidMonths);

    // Recalculate EMI for remaining principal & remaining tenure
    const projectedEMI = calculateEMI(remaining, loan.interestRateAnnual, remainingTenure, loan.interestType);

    if (loan.interestType === 'simple_interest') {
      const totalInterestRemaining = remaining * (loan.interestRateAnnual / 100) * (remainingTenure / 12);
      const monthlyInterest = totalInterestRemaining / remainingTenure;
      const monthlyPrincipal = remaining / remainingTenure;

      for (let m = 1; m <= remainingTenure && remaining > 0.01; m++) {
        const actualPrincipal = Math.min(monthlyPrincipal, remaining);
        const closing = Math.max(0, remaining - actualPrincipal);
        cumulativeInterest += monthlyInterest;
        cumulativePrincipal += actualPrincipal;

        rows.push({
          monthNumber: paidMonths + m,
          paymentDate: getPaymentDate(loan.startDate, paidMonths + m, loan.emiDayOfMonth),
          openingPrincipal: r2(remaining),
          emiAmount: r2(projectedEMI),
          interestComponent: r2(monthlyInterest),
          principalComponent: r2(actualPrincipal),
          closingPrincipal: r2(closing),
          cumulativeInterestPaid: r2(cumulativeInterest),
          cumulativePrincipalPaid: r2(cumulativePrincipal),
          status: 'projected',
        });
        remaining = closing;
      }
    } else {
      // Reducing balance projection
      const maxMonths = 600;
      for (let m = 1; m <= maxMonths && remaining > 0.01; m++) {
        const interest = remaining * monthlyRate;
        const isLast = m === remainingTenure || (remaining + interest) <= projectedEMI * 1.01;
        const actualEmi = isLast ? remaining + interest : projectedEMI;
        const principalPaid = Math.min(actualEmi - interest, remaining);
        const closing = Math.max(0, remaining - principalPaid);

        cumulativeInterest += interest;
        cumulativePrincipal += principalPaid;

        rows.push({
          monthNumber: paidMonths + m,
          paymentDate: getPaymentDate(loan.startDate, paidMonths + m, loan.emiDayOfMonth),
          openingPrincipal: r2(remaining),
          emiAmount: r2(actualEmi),
          interestComponent: r2(interest),
          principalComponent: r2(principalPaid),
          closingPrincipal: r2(closing),
          cumulativeInterestPaid: r2(cumulativeInterest),
          cumulativePrincipalPaid: r2(cumulativePrincipal),
          status: 'projected',
        });

        remaining = closing;
        if (isLast) break;
      }
    }
  }

  return rows;
}

/**
 * Compute loan dashboard KPIs from loan data and actual payment records.
 */
export function computeLoanDashboard(
  loan: LoanInput,
  payments: PaymentRecord[]
): LoanDashboardData {
  const schedule = generateAmortizationSchedule(loan);
  const emi = calculateEMI(loan.principalAmount, loan.interestRateAnnual, loan.tenureMonths, loan.interestType);
  const totalInterest = schedule.reduce((s, row) => s + row.interestComponent, 0);
  const totalPayable = loan.principalAmount + totalInterest;

  // Sum actual payments
  const emiPayments = payments.filter(p => p.paymentType === 'emi' || p.paymentType === 'prepayment');
  const totalPaidToDate = emiPayments.reduce((s, p) => s + p.amount, 0);

  // Estimate principal vs interest split from payments using schedule
  let principalPaidToDate = 0;
  let interestPaidToDate = 0;
  let remainingFromPayments = loan.principalAmount;

  if (loan.interestType === 'reducing_balance') {
    const r = loan.interestRateAnnual / 12 / 100;
    // Walk through payments month by month
    const sortedPayments = [...emiPayments].sort((a, b) => a.paymentDate.localeCompare(b.paymentDate));
    for (const payment of sortedPayments) {
      if (payment.paymentType === 'prepayment') {
        // Prepayments go entirely toward principal — no interest component
        const principalPart = Math.min(payment.amount, remainingFromPayments);
        principalPaidToDate += principalPart;
        remainingFromPayments = Math.max(0, remainingFromPayments - principalPart);
      } else {
        const interestDue = remainingFromPayments * r;
        const principalPart = Math.max(0, payment.amount - interestDue);
        interestPaidToDate += Math.min(payment.amount, interestDue);
        principalPaidToDate += principalPart;
        remainingFromPayments = Math.max(0, remainingFromPayments - principalPart);
      }
    }
  } else {
    // Simple interest: derive months paid from total EMI payments vs expected EMI
    const totalInterestFull = loan.principalAmount * (loan.interestRateAnnual / 100) * (loan.tenureMonths / 12);
    const monthlyInterest = totalInterestFull / loan.tenureMonths;
    const monthlyPrincipal = loan.principalAmount / loan.tenureMonths;
    const emiOnly = emiPayments.filter(p => p.paymentType === 'emi');
    const prepayments = emiPayments.filter(p => p.paymentType === 'prepayment');
    const emiTotalPaid = emiOnly.reduce((s, p) => s + p.amount, 0);
    const expectedEmi = emi > 0 ? emi : 1;
    const monthsPaid = Math.min(Math.round(emiTotalPaid / expectedEmi), loan.tenureMonths);
    interestPaidToDate = monthlyInterest * monthsPaid;
    principalPaidToDate = monthlyPrincipal * monthsPaid;
    // Prepayments go entirely to principal
    const prepaymentTotal = prepayments.reduce((s, p) => s + p.amount, 0);
    principalPaidToDate += prepaymentTotal;
    remainingFromPayments = Math.max(0, loan.principalAmount - principalPaidToDate);
  }

  const remainingPrincipal = r2(remainingFromPayments);
  const remainingInterestEstimate = r2(Math.max(0, totalInterest - interestPaidToDate));
  const remainingBalance = r2(remainingPrincipal + remainingInterestEstimate);
  const progressPercent = totalPayable > 0 ? r2(Math.min(100, (totalPaidToDate / totalPayable) * 100)) : 0;

  // Next payment date: find the next schedule row after today
  const today = new Date().toISOString().split('T')[0];
  const nextRow = schedule.find(row => row.paymentDate > today);
  const estimatedCloseDate = schedule.length > 0 ? schedule[schedule.length - 1].paymentDate : loan.startDate;

  return {
    emi: r2(emi),
    totalPayable: r2(totalPayable),
    totalInterest: r2(totalInterest),
    totalPrincipalPaidToDate: r2(principalPaidToDate),
    totalInterestPaidToDate: r2(interestPaidToDate),
    totalPaidToDate: r2(totalPaidToDate),
    remainingPrincipal,
    remainingInterestEstimate,
    remainingBalance,
    progressPercent,
    nextPaymentDate: nextRow?.paymentDate ?? null,
    nextPaymentAmount: r2(emi),
    estimatedCloseDate,
  };
}

// ─── Simulation Functions ───────────────────────────────────────

/**
 * Simulate extra monthly payment on a reducing balance loan.
 * Returns a new schedule where EMI stays constant but extra goes to principal.
 */
export function simulateExtraMonthlyPayment(
  loan: LoanInput,
  extraPerMonth: number
): AmortizationRow[] {
  if (loan.interestType === 'simple_interest') {
    // Extra payments on simple interest just reduce months
    return generateSimulatedSchedule(loan, extraPerMonth, 0, -1);
  }
  return generateSimulatedSchedule(loan, extraPerMonth, 0, -1);
}

/**
 * Simulate a lump sum prepayment at a given month index.
 */
export function simulateLumpSumPrepayment(
  loan: LoanInput,
  lumpSumAmount: number,
  appliedAtMonthIndex: number = 0
): AmortizationRow[] {
  return generateSimulatedSchedule(loan, 0, lumpSumAmount, appliedAtMonthIndex);
}

/**
 * Internal: generate a simulated amortization schedule with extra payments.
 */
function generateSimulatedSchedule(
  loan: LoanInput,
  extraPerMonth: number,
  lumpSum: number,
  lumpSumMonth: number
): AmortizationRow[] {
  const emi = calculateEMI(loan.principalAmount, loan.interestRateAnnual, loan.tenureMonths, loan.interestType);
  const rows: AmortizationRow[] = [];
  const maxMonths = 600; // safety limit

  if (loan.interestType === 'simple_interest') {
    // For simple interest, extra payments reduce remaining principal proportionally
    const totalInterest = loan.principalAmount * (loan.interestRateAnnual / 100) * (loan.tenureMonths / 12);
    const monthlyInterest = totalInterest / loan.tenureMonths;
    let opening = loan.principalAmount;
    let cumulativeInterest = 0;
    let cumulativePrincipal = 0;

    for (let m = 1; m <= maxMonths && opening > 0.01; m++) {
      const principalPart = emi - monthlyInterest + extraPerMonth + (m - 1 === lumpSumMonth ? lumpSum : 0);
      const actualPrincipal = Math.min(principalPart, opening);
      const closing = Math.max(0, opening - actualPrincipal);
      cumulativeInterest += monthlyInterest;
      cumulativePrincipal += actualPrincipal;

      rows.push({
        monthNumber: m,
        paymentDate: getPaymentDate(loan.startDate, m, loan.emiDayOfMonth),
        openingPrincipal: r2(opening),
        emiAmount: r2(emi + extraPerMonth + (m - 1 === lumpSumMonth ? lumpSum : 0)),
        interestComponent: r2(monthlyInterest),
        principalComponent: r2(actualPrincipal),
        closingPrincipal: r2(closing),
        cumulativeInterestPaid: r2(cumulativeInterest),
        cumulativePrincipalPaid: r2(cumulativePrincipal),
      });
      opening = closing;
    }
    return rows;
  }

  // Reducing balance
  const r = loan.interestRateAnnual / 12 / 100;
  let opening = loan.principalAmount;
  let cumulativeInterest = 0;
  let cumulativePrincipal = 0;

  for (let m = 1; m <= maxMonths && opening > 0.01; m++) {
    const interest = opening * r;
    const basePrincipal = emi - interest;
    const extra = extraPerMonth + (m - 1 === lumpSumMonth ? lumpSum : 0);
    const totalPrincipal = Math.min(basePrincipal + extra, opening);
    const totalPayment = interest + totalPrincipal;
    const closing = Math.max(0, opening - totalPrincipal);

    cumulativeInterest += interest;
    cumulativePrincipal += totalPrincipal;

    rows.push({
      monthNumber: m,
      paymentDate: getPaymentDate(loan.startDate, m, loan.emiDayOfMonth),
      openingPrincipal: r2(opening),
      emiAmount: r2(totalPayment),
      interestComponent: r2(interest),
      principalComponent: r2(totalPrincipal),
      closingPrincipal: r2(closing),
      cumulativeInterestPaid: r2(cumulativeInterest),
      cumulativePrincipalPaid: r2(cumulativePrincipal),
    });
    opening = closing;
  }
  return rows;
}

/**
 * Calculate the EMI required to finish a loan in targetTenureMonths.
 */
export function calculateEMIForTargetTenure(
  principal: number,
  annualRate: number,
  targetTenureMonths: number,
  interestType: 'reducing_balance' | 'simple_interest' = 'reducing_balance'
): number {
  return calculateEMI(principal, annualRate, targetTenureMonths, interestType);
}

/**
 * Calculate the EMI required to finish a loan by a target close date.
 */
export function calculateEMIForTargetCloseDate(
  loan: LoanInput,
  targetCloseDate: string
): number {
  const targetMonths = Math.max(1, monthsBetween(loan.startDate, targetCloseDate));
  return calculateEMI(loan.principalAmount, loan.interestRateAnnual, targetMonths, loan.interestType);
}

/**
 * Calculate the new tenure when EMI is increased to newEMI.
 * Simulates month-by-month until principal reaches 0.
 */
export function calculateTenureForIncreasedEMI(
  loan: LoanInput,
  newEMI: number
): { tenureMonths: number; schedule: AmortizationRow[] } {
  if (loan.interestType === 'simple_interest') {
    const totalInterest = loan.principalAmount * (loan.interestRateAnnual / 100) * (loan.tenureMonths / 12);
    const totalPayable = loan.principalAmount + totalInterest;
    const months = Math.max(1, Math.ceil(totalPayable / newEMI));
    const newLoan: LoanInput = { ...loan, tenureMonths: months };
    const schedule = generateAmortizationSchedule(newLoan);
    return { tenureMonths: months, schedule };
  }

  const r = loan.interestRateAnnual / 12 / 100;
  let opening = loan.principalAmount;
  const rows: AmortizationRow[] = [];
  let cumulativeInterest = 0;
  let cumulativePrincipal = 0;
  const maxMonths = 600;

  for (let m = 1; m <= maxMonths && opening > 0.01; m++) {
    const interest = opening * r;
    const principal = Math.min(newEMI - interest, opening);
    if (principal <= 0) break; // EMI too low to cover interest
    const closing = Math.max(0, opening - principal);
    cumulativeInterest += interest;
    cumulativePrincipal += principal;

    rows.push({
      monthNumber: m,
      paymentDate: getPaymentDate(loan.startDate, m, loan.emiDayOfMonth),
      openingPrincipal: r2(opening),
      emiAmount: r2(Math.min(newEMI, opening + interest)),
      interestComponent: r2(interest),
      principalComponent: r2(principal),
      closingPrincipal: r2(closing),
      cumulativeInterestPaid: r2(cumulativeInterest),
      cumulativePrincipalPaid: r2(cumulativePrincipal),
    });
    opening = closing;
  }

  return { tenureMonths: rows.length, schedule: rows };
}

/**
 * Calculate interest saved when reducing tenure by reducedMonths.
 */
export function calculateInterestSavedForReducedTenure(
  loan: LoanInput,
  reducedMonths: number
): { newTenure: number; newEMI: number; baselineInterest: number; newInterest: number; interestSaved: number } {
  const newTenure = Math.max(1, loan.tenureMonths - reducedMonths);
  const baselineSchedule = generateAmortizationSchedule(loan);
  const baselineInterest = baselineSchedule.reduce((s, row) => s + row.interestComponent, 0);

  const newEMI = calculateEMI(loan.principalAmount, loan.interestRateAnnual, newTenure, loan.interestType);
  const newLoan: LoanInput = { ...loan, tenureMonths: newTenure };
  const newSchedule = generateAmortizationSchedule(newLoan);
  const newInterest = newSchedule.reduce((s, row) => s + row.interestComponent, 0);

  return {
    newTenure,
    newEMI: r2(newEMI),
    baselineInterest: r2(baselineInterest),
    newInterest: r2(newInterest),
    interestSaved: r2(baselineInterest - newInterest),
  };
}

// ─── Net Savings & Comparison ───────────────────────────────────

/**
 * Compute net savings after accounting for prepayment penalties and foreclosure fees.
 */
export function computeNetSavings(
  interestSaved: number,
  prepaymentAmount: number,
  penaltyPercent: number,
  foreclosureFee: number
): number {
  const penaltyCost = prepaymentAmount * (penaltyPercent / 100);
  return r2(interestSaved - penaltyCost - foreclosureFee);
}

/**
 * Build a SimulationResult from a schedule.
 */
export function buildSimulationResult(
  scenarioName: string,
  loan: LoanInput,
  schedule: AmortizationRow[],
  baselineInterest: number,
  _baselineEMI: number,
  extraOutflow: number = 0,
  totalPrepayment: number = 0
): SimulationResult {
  const totalInterest = schedule.reduce((s, row) => s + row.interestComponent, 0);
  const interestSaved = baselineInterest - totalInterest;
  const netSavings = computeNetSavings(interestSaved, totalPrepayment, loan.prepaymentPenaltyPercent, loan.foreclosureFeeFlat);
  const lastRow = schedule[schedule.length - 1];

  return {
    scenarioName,
    emi: r2(schedule.length > 0 ? schedule[0].emiAmount : 0),
    tenureMonths: schedule.length,
    closeDate: lastRow?.paymentDate ?? loan.startDate,
    totalInterest: r2(totalInterest),
    interestSaved: r2(interestSaved),
    extraOutflowPerMonth: r2(extraOutflow),
    netSavings,
    schedule,
  };
}

/**
 * Compare multiple scenarios against a baseline. Rank by net savings (desc), then earliest close date, then lowest extra EMI.
 */
export function compareScenarios(
  baseline: SimulationResult,
  scenarios: SimulationResult[]
): ScenarioComparison {
  const sorted = [...scenarios].sort((a, b) => {
    if (b.netSavings !== a.netSavings) return b.netSavings - a.netSavings;
    if (a.closeDate !== b.closeDate) return a.closeDate.localeCompare(b.closeDate);
    return a.extraOutflowPerMonth - b.extraOutflowPerMonth;
  });

  const best = sorted.length > 0 ? sorted[0] : null;
  let bestExplanation = '';
  if (best) {
    const monthsSaved = baseline.tenureMonths - best.tenureMonths;
    bestExplanation = best.extraOutflowPerMonth > 0
      ? `Adding ₹${best.extraOutflowPerMonth.toLocaleString('en-IN')}/month saves ₹${best.interestSaved.toLocaleString('en-IN')} interest and closes your loan ${monthsSaved} month${monthsSaved !== 1 ? 's' : ''} early.`
      : `This scenario saves ₹${best.interestSaved.toLocaleString('en-IN')} in interest and finishes ${monthsSaved} month${monthsSaved !== 1 ? 's' : ''} earlier.`;
  }

  return { baseline, scenarios: sorted, bestScenario: best, bestExplanation };
}

/**
 * Build a TenureSide summary for a given loan and tenure.
 * Shared helper used by compareTenures and computeTenureSavingsGrid.
 */
function buildTenureSide(loan: LoanInput, tenure: number): TenureSide {
  const emi = calculateEMI(loan.principalAmount, loan.interestRateAnnual, tenure, loan.interestType);
  const tempLoan: LoanInput = { ...loan, tenureMonths: tenure };
  const schedule = generateAmortizationSchedule(tempLoan);
  const totalInterest = schedule.reduce((s, row) => s + row.interestComponent, 0);
  const totalPayable = loan.principalAmount + totalInterest;
  const closeDate = schedule.length > 0 ? schedule[schedule.length - 1].paymentDate : loan.startDate;
  return {
    tenureMonths: tenure,
    emi: r2(emi),
    totalInterest: r2(totalInterest),
    totalPayable: r2(totalPayable),
    closeDate,
  };
}

/**
 * Compare two tenure options for the same loan side-by-side.
 * Returns EMI, total interest, total payable, close date, and deltas.
 */
export function compareTenures(
  loan: LoanInput,
  tenureA: number,
  tenureB: number
): TenureComparison {
  const sideA = buildTenureSide(loan, tenureA);
  const sideB = buildTenureSide(loan, tenureB);

  const emiDifference = r2(Math.abs(sideA.emi - sideB.emi));
  const interestSaved = r2(Math.abs(sideA.totalInterest - sideB.totalInterest));
  const monthsSaved = Math.abs(tenureA - tenureB);

  // Build a human-readable recommendation
  const shorter = tenureA < tenureB ? 'A' : tenureA > tenureB ? 'B' : null;
  let recommendation: string;
  if (!shorter) {
    recommendation = 'Both tenures are identical — no difference in EMI or interest.';
  } else {
    const shorterSide = shorter === 'A' ? sideA : sideB;
    const longerSide = shorter === 'A' ? sideB : sideA;
    const emiIncrease = r2(shorterSide.emi - longerSide.emi);
    recommendation = `Tenure ${shorter} (${shorterSide.tenureMonths} months) saves ₹${interestSaved.toLocaleString('en-IN')} in interest but requires ₹${emiIncrease.toLocaleString('en-IN')}/month higher EMI.`;
  }

  return { tenureA: sideA, tenureB: sideB, emiDifference, interestSaved, monthsSaved, recommendation };
}

/**
 * Compute a savings grid showing interest saved for multiple "finish early" offsets.
 * For a loan with tenure N years, shows what happens at N-3, N-5, N-7, N-10.
 * Skips offsets that would make the tenure <= 0.
 */
export function computeTenureSavingsGrid(
  loan: LoanInput,
  offsets: number[] = [3, 5, 7, 10]
): TenureSavingsGrid {
  const baseline = buildTenureSide(loan, loan.tenureMonths);
  const rows: TenureSavingsRow[] = [];

  for (const offsetYears of offsets) {
    const reducedMonths = loan.tenureMonths - offsetYears * 12;
    if (reducedMonths <= 0) continue; // skip impossible reductions

    const side = buildTenureSide(loan, reducedMonths);
    rows.push({
      offsetYears,
      tenureMonths: reducedMonths,
      emi: side.emi,
      totalInterest: side.totalInterest,
      totalPayable: side.totalPayable,
      closeDate: side.closeDate,
      interestSaved: r2(baseline.totalInterest - side.totalInterest),
      emiIncrease: r2(side.emi - baseline.emi),
    });
  }

  return { baseline, rows };
}

/**
 * Generate personalized tips based on loan characteristics.
 */
export function generateTips(loan: LoanInput): string[] {
  const tips: string[] = [];

  if (loan.interestType === 'reducing_balance') {
    tips.push('Paying extra early in the loan tenure saves the most interest on reducing balance loans.');
  }

  if (loan.prepaymentPenaltyPercent > 0) {
    tips.push(`Your loan has a ${loan.prepaymentPenaltyPercent}% prepayment penalty. Consider smaller monthly prepayments instead of a large lump sum to minimize penalty costs.`);
  }

  if (loan.loanType === 'credit_card' || loan.interestRateAnnual >= 15) {
    tips.push('High-APR loans benefit most from aggressive repayment. Even small extra payments significantly reduce total interest.');
  }

  if (loan.interestRateAnnual < 10) {
    tips.push('Compare your loan APR with potential investment returns before making large prepayments.');
  }

  tips.push('Estimates only. Actual lender calculations may differ slightly due to rounding and compounding methods.');

  return tips;
}
