import { Injectable } from '@nestjs/common';
import { prisma } from '@money-tracker/db';
import { CreateLoanDto, CreateLoanPaymentDto } from '@money-tracker/contracts';

@Injectable()
export class LoansRepository {
  async findAll(userId: string) {
    return prisma.loan.findMany({
      where: {
        userId,
        deletedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(userId: string, id: string) {
    return prisma.loan.findFirst({
      where: {
        id,
        userId,
        deletedAt: null,
      },
      include: {
        payments: {
          orderBy: { paymentDate: 'desc' },
        },
      },
    });
  }

  async create(userId: string, data: CreateLoanDto) {
    return prisma.loan.create({
      data: {
        userId,
        loanName: data.loanName,
        lenderName: data.lenderName,
        loanType: data.loanType,
        principalAmount: data.principalAmount,
        interestRateAnnual: data.interestRateAnnual,
        interestType: data.interestType,
        tenureMonths: data.tenureMonths,
        startDate: new Date(data.startDate),
        emiDayOfMonth: data.emiDayOfMonth,
        prepaymentAllowed: data.prepaymentAllowed ?? true,
        prepaymentPenaltyPercent: data.prepaymentPenaltyPercent ?? 0,
        foreclosureFeeFlat: data.foreclosureFeeFlat ?? 0,
        notes: data.notes,
      },
    });
  }

  async remove(userId: string, id: string) {
    return prisma.loan.update({
      where: {
        id,
        userId,
      },
      data: {
        deletedAt: new Date(),
        status: 'closed',
      },
    });
  }

  async addPayment(loanId: string, userId: string, data: CreateLoanPaymentDto) {
    // Verify loan belongs to user
    const loan = await this.findOne(userId, loanId);
    if (!loan) {
      throw new Error('Loan not found');
    }

    return prisma.loanPayment.create({
      data: {
        loanId,
        paymentDate: new Date(data.paymentDate),
        amount: data.amount,
        paymentType: data.paymentType,
        notes: data.notes,
      },
    });
  }

  async getPayments(loanId: string, userId: string) {
    // Verify loan belongs to user
    const loan = await this.findOne(userId, loanId);
    if (!loan) {
      throw new Error('Loan not found');
    }

    return prisma.loanPayment.findMany({
      where: { loanId },
      orderBy: { paymentDate: 'asc' },
    });
  }
}
