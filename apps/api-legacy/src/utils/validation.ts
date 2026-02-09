import { z } from 'zod';

// Common validation schemas

// UUID validation
export const uuidSchema = z.string().uuid('Invalid UUID format');

// Email validation
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Invalid email format')
  .min(5, 'Email too short')
  .max(255, 'Email too long');

// Password validation (strong)
export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password too long')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number')
  .regex(/[^a-zA-Z0-9]/, 'Password must contain at least one special character');

// Amount validation (positive decimal)
export const amountSchema = z
  .number()
  .positive('Amount must be positive')
  .multipleOf(0.01, 'Amount can have at most 2 decimal places')
  .max(999999999999.99, 'Amount too large');

// String amount that converts to number
export const amountStringSchema = z
  .string()
  .transform((v) => parseFloat(v))
  .pipe(amountSchema);

// Date validation
export const dateSchema = z.coerce.date();

// Pagination validation
export const paginationSchema = z.object({
  page: z
    .string()
    .optional()
    .transform((v) => (v ? parseInt(v, 10) : 1))
    .pipe(z.number().int().positive().default(1)),
  limit: z
    .string()
    .optional()
    .transform((v) => (v ? parseInt(v, 10) : 20))
    .pipe(z.number().int().positive().max(100).default(20)),
});

// Date range validation
export const dateRangeSchema = z
  .object({
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional(),
  })
  .refine(
    (data) => {
      if (data.from && data.to) {
        return new Date(data.from) <= new Date(data.to);
      }
      return true;
    },
    { message: 'from date must be before or equal to to date' }
  );

// Transaction type enum
export const transactionTypeSchema = z.enum(['expense', 'income']);

// Frequency type enum
export const frequencyTypeSchema = z.enum(['daily', 'weekly', 'monthly', 'quarterly', 'yearly']);

// Tags validation
export const tagsSchema = z
  .array(z.string().min(1).max(50))
  .max(10, 'Maximum 10 tags allowed')
  .default([]);

// Currency code validation
export const currencySchema = z
  .string()
  .length(3)
  .toUpperCase()
  .default('INR');

// Helper to create optional string that transforms empty to undefined
export const optionalString = z
  .string()
  .optional()
  .transform((v) => (v === '' ? undefined : v));

// Validate and parse helper
export function validateAndParse<T>(schema: z.ZodSchema<T>, data: unknown): T {
  return schema.parse(data);
}

// Safe parse helper that returns result
export function safeValidate<T>(
  schema: z.ZodSchema<T>,
  data: unknown
): { success: true; data: T } | { success: false; error: z.ZodError } {
  const result = schema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return { success: false, error: result.error };
}
