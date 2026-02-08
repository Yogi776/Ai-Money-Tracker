import { debtService } from '../../debt/debt.service.js';

/**
 * Debt Optimizer Agent
 * Simulates debt payoff strategies (snowball, avalanche, refinance).
 * Provides educational analysis - NOT professional financial advice.
 */
export class DebtAgent {
  async query(userId: string, intent: DebtIntent): Promise<DebtResult> {
    switch (intent.type) {
      case 'debt_overview':
        return this.getDebtOverview(userId);
      case 'payoff_simulation':
        return this.simulatePayoff(userId, intent.params);
      case 'compare_strategies':
        return this.compareStrategies(userId, intent.params);
      case 'debt_free_date':
        return this.getDebtFreeDate(userId, intent.params);
      default:
        return { type: 'error', data: null, message: 'Unknown debt query type' };
    }
  }

  private async getDebtOverview(userId: string): Promise<DebtResult> {
    const overview = await debtService.getOverview(userId);

    if (overview.debts.length === 0) {
      return {
        type: 'overview',
        data: null,
        message: 'No debts tracked yet. Add your debts (credit cards, loans, EMIs) to get personalized payoff strategies.',
      };
    }

    const debtDetails = overview.debts.map(d => ({
      name: d.name,
      type: d.type,
      balance: Number(d.currentBalance),
      rate: Number(d.interestRate),
      minPayment: Number(d.minimumPayment),
      dueDate: d.dueDate,
    }));

    return {
      type: 'overview',
      data: {
        debts: debtDetails,
        summary: overview.summary,
      },
      message: `You have ${overview.summary.totalDebts} active debt(s) totaling ₹${overview.summary.totalBalance.toLocaleString()} at a weighted average rate of ${overview.summary.weightedAverageRate}%.`,
    };
  }

  private async simulatePayoff(
    userId: string,
    params: { strategy?: string; extraMonthly?: number }
  ): Promise<DebtResult> {
    const overview = await debtService.getOverview(userId);
    if (overview.debts.length === 0) {
      return { type: 'error', data: null, message: 'No debts to simulate. Add your debts first.' };
    }

    const strategy = (params.strategy as 'snowball' | 'avalanche' | 'minimum') || 'avalanche';
    const extraMonthly = params.extraMonthly || 0;

    const debts = overview.debts.map(d => ({
      name: d.name,
      currentBalance: Number(d.currentBalance),
      interestRate: Number(d.interestRate),
      minimumPayment: Number(d.minimumPayment),
    }));

    const simulation = debtService.simulatePayoff(debts, extraMonthly, strategy);

    return {
      type: 'simulation',
      data: {
        ...simulation,
        // Don't return all monthly breakdown rows to AI (too much data)
        monthlyBreakdown: simulation.monthlyBreakdown.slice(0, 24),
      },
      message: `Using the ${strategy} method${extraMonthly > 0 ? ` with ₹${extraMonthly.toLocaleString()} extra monthly` : ''}: You'll be debt-free in ${simulation.months} months (by ${simulation.debtFreeDate}), paying ₹${simulation.totalInterest.toLocaleString()} in total interest.`,
    };
  }

  private async compareStrategies(
    userId: string,
    params: { extraMonthly?: number }
  ): Promise<DebtResult> {
    const overview = await debtService.getOverview(userId);
    if (overview.debts.length === 0) {
      return { type: 'error', data: null, message: 'No debts to compare. Add your debts first.' };
    }

    const extra = params.extraMonthly || 0;
    const debts = overview.debts.map(d => ({
      name: d.name,
      currentBalance: Number(d.currentBalance),
      interestRate: Number(d.interestRate),
      minimumPayment: Number(d.minimumPayment),
    }));

    const [snowball, avalanche, minimum] = [
      debtService.simulatePayoff(debts, extra, 'snowball'),
      debtService.simulatePayoff(debts, extra, 'avalanche'),
      debtService.simulatePayoff(debts, 0, 'minimum'),
    ];

    const interestSaved = minimum.totalInterest - avalanche.totalInterest;
    const monthsSaved = minimum.months - avalanche.months;

    return {
      type: 'comparison',
      data: {
        strategies: {
          snowball: { months: snowball.months, totalInterest: snowball.totalInterest, debtFreeDate: snowball.debtFreeDate },
          avalanche: { months: avalanche.months, totalInterest: avalanche.totalInterest, debtFreeDate: avalanche.debtFreeDate },
          minimum: { months: minimum.months, totalInterest: minimum.totalInterest, debtFreeDate: minimum.debtFreeDate },
        },
        recommendation: 'avalanche',
        interestSaved: Math.round(interestSaved * 100) / 100,
        monthsSaved,
      },
      message: `The avalanche method saves you ₹${Math.round(interestSaved).toLocaleString()} in interest and ${monthsSaved} months compared to minimum payments.\n\nDisclaimer: This is educational analysis, not professional financial advice. Please consult a financial adviser for personalized guidance.`,
    };
  }

  private async getDebtFreeDate(
    userId: string,
    params: { extraMonthly?: number }
  ): Promise<DebtResult> {
    const overview = await debtService.getOverview(userId);
    if (overview.debts.length === 0) {
      return { type: 'info', data: null, message: 'No debts tracked. You\'re debt-free!' };
    }

    const debts = overview.debts.map(d => ({
      name: d.name,
      currentBalance: Number(d.currentBalance),
      interestRate: Number(d.interestRate),
      minimumPayment: Number(d.minimumPayment),
    }));

    const simulation = debtService.simulatePayoff(debts, params.extraMonthly || 0, 'avalanche');

    return {
      type: 'debt_free_date',
      data: {
        date: simulation.debtFreeDate,
        months: simulation.months,
        totalInterest: simulation.totalInterest,
      },
      message: `At your current pace${params.extraMonthly ? ` + ₹${params.extraMonthly?.toLocaleString()} extra/month` : ''}, you'll be debt-free by ${simulation.debtFreeDate} (${simulation.months} months).`,
    };
  }
}

export interface DebtIntent {
  type: 'debt_overview' | 'payoff_simulation' | 'compare_strategies' | 'debt_free_date';
  params: Record<string, unknown>;
}

export interface DebtResult {
  type: string;
  data: unknown;
  message: string;
}

export const debtAgent = new DebtAgent();
