import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { LoansRepository } from './loans.repository.js';
import { CreateLoanDto, CreateLoanPaymentDto } from '@money-tracker/contracts';

@Injectable()
export class LoansService {
  constructor(private readonly repository: LoansRepository) {}

  async findAll(userId: string) {
    return this.repository.findAll(userId);
  }

  async findOne(userId: string, id: string) {
    const loan = await this.repository.findOne(userId, id);
    if (!loan) {
      throw new NotFoundException(`Loan with ID ${id} not found`);
    }
    return loan;
  }

  async create(userId: string, data: CreateLoanDto) {
    return this.repository.create(userId, data);
  }

  async remove(userId: string, id: string) {
    await this.findOne(userId, id); // Ensure exists
    return this.repository.remove(userId, id);
  }

  async addPayment(userId: string, loanId: string, data: CreateLoanPaymentDto) {
    await this.findOne(userId, loanId); // Ensure exists
    return this.repository.addPayment(loanId, userId, data);
  }

  async getSchedule(userId: string, loanId: string) {
    const loan = await this.findOne(userId, loanId);

    // Calculate EMI schedule (amortization table)
    const principal = Number(loan.principalAmount);
    const annualRate = Number(loan.interestRateAnnual);
    const monthlyRate = annualRate / 12 / 100;
    const tenureMonths = loan.tenureMonths;

    // Calculate EMI using reducing balance formula
    let emi: number;
    if (loan.interestType === 'reducing_balance') {
      if (monthlyRate === 0) {
        emi = principal / tenureMonths;
      } else {
        emi = (principal * monthlyRate * Math.pow(1 + monthlyRate, tenureMonths)) /
              (Math.pow(1 + monthlyRate, tenureMonths) - 1);
      }
    } else {
      // Simple interest
      const totalInterest = principal * annualRate / 100 * (tenureMonths / 12);
      emi = (principal + totalInterest) / tenureMonths;
    }

    // Generate schedule
    const schedule = [];
    let remainingPrincipal = principal;
    const startDate = new Date(loan.startDate);
    const emiDay = loan.emiDayOfMonth || startDate.getDate();

    for (let i = 0; i < tenureMonths; i++) {
      const paymentDate = new Date(startDate);
      paymentDate.setMonth(startDate.getMonth() + i);
      paymentDate.setDate(Math.min(emiDay, new Date(paymentDate.getFullYear(), paymentDate.getMonth() + 1, 0).getDate()));

      let interest: number;
      let principalPayment: number;

      if (loan.interestType === 'reducing_balance') {
        interest = remainingPrincipal * monthlyRate;
        principalPayment = emi - interest;
      } else {
        // Simple interest - equal interest each month
        interest = principal * monthlyRate;
        principalPayment = emi - interest;
      }

      remainingPrincipal -= principalPayment;

      schedule.push({
        installment: i + 1,
        paymentDate,
        emi: Math.round(emi * 100) / 100,
        principal: Math.round(principalPayment * 100) / 100,
        interest: Math.round(interest * 100) / 100,
        remainingPrincipal: Math.max(0, Math.round(remainingPrincipal * 100) / 100),
      });
    }

    return {
      loan,
      emi: Math.round(emi * 100) / 100,
      schedule,
    };
  }
}
