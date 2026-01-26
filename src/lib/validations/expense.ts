import { z } from "zod";

export const PaymentModeEnum = z.enum([
  "UPI",
  "CASH",
  "DEBIT_CARD",
  "CREDIT_CARD",
  "NET_BANKING",
  "WALLET",
  "BANK_TRANSFER",
  "CHEQUE",
]);

const timeSchema = z.preprocess((value) => {
  if (value === null || value === undefined || value === "") return undefined;
  if (value instanceof Date) return value;
  if (typeof value !== "string") return value;

  const match = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim());
  if (!match) return value;

  const [, hours, minutes, seconds] = match;
  return new Date(`1970-01-01T${hours}:${minutes}:${seconds ?? "00"}Z`);
}, z.date().optional());

const dateSchema = z.preprocess((value) => {
  if (value instanceof Date) return value;
  if (typeof value === "string" || typeof value === "number") {
    return new Date(value);
  }
  return value;
}, z.date().refine((date) => !Number.isNaN(date.getTime()), "Invalid date"));

export const expenseCreateSchema = z.object({
  amount: z.number().positive("Amount must be positive"),
  date: dateSchema,
  time: timeSchema,
  categoryId: z.string().optional(),
  merchantId: z.string().optional(),
  merchantName: z.string().optional(),
  description: z.string().optional(),
  notes: z.string().optional(),
  paymentMode: PaymentModeEnum.default("UPI"),
  tags: z.array(z.string()).default([]),
  location: z.string().optional(),
  receiptUrl: z.string().url().optional(),
  isRefund: z.boolean().default(false),
  refundOfId: z.string().optional(),
});

export const expenseUpdateSchema = expenseCreateSchema.partial();

export const expenseQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  categoryId: z.string().optional(),
  merchantId: z.string().optional(),
  paymentMode: PaymentModeEnum.optional(),
  tags: z.string().optional(), // comma-separated
  search: z.string().optional(),
  minAmount: z.coerce.number().optional(),
  maxAmount: z.coerce.number().optional(),
  isRecurring: z.coerce.boolean().optional(),
  sortBy: z.enum(["date", "amount", "createdAt"]).default("date"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type ExpenseCreate = z.infer<typeof expenseCreateSchema>;
export type ExpenseUpdate = z.infer<typeof expenseUpdateSchema>;
export type ExpenseQuery = z.infer<typeof expenseQuerySchema>;
