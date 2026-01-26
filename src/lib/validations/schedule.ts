import { z } from "zod";
import { PaymentModeEnum } from "./expense";

export const RecurrenceTypeEnum = z.enum([
  "DAILY",
  "WEEKLY",
  "MONTHLY_DATE",
  "MONTHLY_LAST_DAY",
  "EVERY_N_DAYS",
  "QUARTERLY",
  "HALF_YEARLY",
  "YEARLY",
]);

const dateSchema = z.preprocess((value) => {
  if (value instanceof Date) return value;
  if (typeof value === "string" || typeof value === "number") {
    return new Date(value);
  }
  return value;
}, z.date().refine((date) => !Number.isNaN(date.getTime()), "Invalid date"));

const optionalDateSchema = z.preprocess((value) => {
  if (value === null || value === undefined || value === "") return undefined;
  return value;
}, dateSchema.optional());

// Base schema without refinement - used for partial() operations
const scheduleBaseSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  description: z.string().optional(),
  amount: z.number().positive("Amount must be positive"),
  isEstimate: z.boolean().default(false),
  minAmount: z.number().positive().optional(),
  maxAmount: z.number().positive().optional(),
  categoryId: z.string().optional(),
  merchantName: z.string().optional(),
  paymentMode: PaymentModeEnum.default("UPI"),
  recurrenceType: RecurrenceTypeEnum,
  dayOfMonth: z.number().int().min(1).max(31).optional(),
  intervalDays: z.number().int().positive().optional(),
  startDate: dateSchema,
  endDate: optionalDateSchema,
  autoSkipIfManual: z.boolean().default(true),
  dedupeWindowDays: z.number().int().min(0).max(15).default(3),
});

// Create schema with refinement for validation
export const scheduleCreateSchema = scheduleBaseSchema.refine(
  (data) => {
    // Validate dayOfMonth is provided for MONTHLY_DATE
    if (data.recurrenceType === "MONTHLY_DATE" && !data.dayOfMonth) {
      return false;
    }
    // Validate intervalDays is provided for EVERY_N_DAYS
    if (data.recurrenceType === "EVERY_N_DAYS" && !data.intervalDays) {
      return false;
    }
    return true;
  },
  {
    message: "Missing required field for recurrence type",
  }
).refine(
  (data) => !data.endDate || data.endDate >= data.startDate,
  {
    message: "End date cannot be before start date",
  }
);

// Update schema uses partial of base schema
export const scheduleUpdateSchema = scheduleBaseSchema.partial();

export type ScheduleCreate = z.infer<typeof scheduleCreateSchema>;
export type ScheduleUpdate = z.infer<typeof scheduleUpdateSchema>;
