import { z } from 'zod';

export const LoanTypeEnum = z.enum([
  'personal',
  'home',
  'auto',
  'education',
  'credit_card',
  'other',
]);

export const InterestTypeEnum = z.enum(['reducing_balance', 'simple_interest']);

export const CreateLoanSchema = z.object({
  loanName: z.string().min(1).max(200),
  lenderName: z.string().max(200).optional(),
  loanType: LoanTypeEnum,
  principalAmount: z.number().positive(),
  interestRateAnnual: z.number().min(0).max(100),
  interestType: InterestTypeEnum,
  tenureMonths: z.number().int().positive().max(600),
  startDate: z.string(),
  emiDayOfMonth: z.number().int().min(1).max(28).optional(),
  prepaymentAllowed: z.boolean().default(true),
  prepaymentPenaltyPercent: z.number().min(0).max(100).default(0),
  foreclosureFeeFlat: z.number().min(0).default(0),
  notes: z.string().max(2000).optional(),
});

export const CreateLoanPaymentSchema = z.object({
  paymentDate: z.string(),
  amount: z.number().positive(),
  paymentType: z.enum(['emi', 'prepayment', 'fee']),
  notes: z.string().max(2000).optional(),
});

export type CreateLoanDto = z.infer<typeof CreateLoanSchema>;
export type CreateLoanPaymentDto = z.infer<typeof CreateLoanPaymentSchema>;
