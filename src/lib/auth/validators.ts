/**
 * Input validation utilities for authentication
 * 
 * Validators for:
 * - Username (Indian-friendly format)
 * - Email (standard + disposable detection)
 * - Mobile (Indian +91 format)
 * - Password (strength requirements)
 */

import { z } from "zod";

// ============================================================================
// USERNAME VALIDATION
// ============================================================================

/**
 * Username requirements:
 * - 3-30 characters
 * - Letters (a-z, A-Z), numbers (0-9), dots (.), underscores (_)
 * - Cannot start or end with dot/underscore
 * - Cannot have consecutive dots/underscores
 * - No spaces
 */
export const USERNAME_REGEX = /^[a-zA-Z][a-zA-Z0-9._]{1,28}[a-zA-Z0-9]$/;

export const usernameSchema = z
  .string()
  .min(3, "Username must be at least 3 characters")
  .max(30, "Username must be at most 30 characters")
  .regex(
    /^[a-zA-Z]/,
    "Username must start with a letter"
  )
  .regex(
    /^[a-zA-Z0-9._]+$/,
    "Username can only contain letters, numbers, dots, and underscores"
  )
  .regex(
    /[a-zA-Z0-9]$/,
    "Username must end with a letter or number"
  )
  .refine(
    (val) => !val.includes("..") && !val.includes("__") && !val.includes("._") && !val.includes("_."),
    "Username cannot have consecutive special characters"
  )
  .transform((val) => val.toLowerCase());

// ============================================================================
// EMAIL VALIDATION
// ============================================================================

/**
 * Common disposable email domains (for optional blocking)
 */
const DISPOSABLE_EMAIL_DOMAINS = [
  "tempmail.com", "throwaway.email", "guerrillamail.com", "10minutemail.com",
  "mailinator.com", "maildrop.cc", "temp-mail.org", "fakeinbox.com",
  "trashmail.com", "yopmail.com", "sharklasers.com", "getnada.com",
];

export const emailSchema = z
  .string()
  .email("Invalid email address")
  .max(255, "Email must be at most 255 characters")
  .transform((val) => val.toLowerCase().trim());

/**
 * Check if email is from a disposable domain
 */
export function isDisposableEmail(email: string): boolean {
  const domain = email.split("@")[1]?.toLowerCase();
  return domain ? DISPOSABLE_EMAIL_DOMAINS.includes(domain) : false;
}

/**
 * Enhanced email validation with disposable check
 */
export const emailWithDisposableCheckSchema = emailSchema.refine(
  (val) => !isDisposableEmail(val),
  "Disposable email addresses are not allowed"
);

// ============================================================================
// MOBILE VALIDATION (Indian Format)
// ============================================================================

/**
 * Indian mobile number format:
 * - Must start with +91 or 91 or just 10 digits
 * - Valid prefixes: 6, 7, 8, 9
 * - Total 10 digits after country code
 */
export const INDIAN_MOBILE_REGEX = /^(\+91|91)?[6-9]\d{9}$/;

export const mobileSchema = z
  .string()
  .regex(INDIAN_MOBILE_REGEX, "Invalid Indian mobile number")
  .transform((val) => {
    // Normalize to +91XXXXXXXXXX format
    const digits = val.replace(/\D/g, "");
    if (digits.length === 10) {
      return `+91${digits}`;
    } else if (digits.length === 12 && digits.startsWith("91")) {
      return `+${digits}`;
    }
    return `+${digits}`;
  });

/**
 * Validate and normalize Indian mobile number
 */
export function normalizeIndianMobile(mobile: string): string | null {
  const result = mobileSchema.safeParse(mobile);
  return result.success ? result.data : null;
}

// ============================================================================
// PASSWORD VALIDATION
// ============================================================================

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter")
  .regex(/\d/, "Password must contain at least one number");

/**
 * Password with strength feedback
 */
export function validatePassword(password: string): {
  isValid: boolean;
  errors: string[];
  strength: number; // 0-100
} {
  const errors: string[] = [];
  let strength = 0;

  if (password.length < 8) {
    errors.push("Password must be at least 8 characters");
  } else {
    strength += 20;
  }

  if (password.length > 128) {
    errors.push("Password must be at most 128 characters");
  }

  if (!/[A-Z]/.test(password)) {
    errors.push("Password must contain at least one uppercase letter");
  } else {
    strength += 20;
  }

  if (!/[a-z]/.test(password)) {
    errors.push("Password must contain at least one lowercase letter");
  } else {
    strength += 20;
  }

  if (!/\d/.test(password)) {
    errors.push("Password must contain at least one number");
  } else {
    strength += 20;
  }

  // Bonus points
  if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    strength += 10;
  }
  if (password.length >= 12) {
    strength += 5;
  }
  if (password.length >= 16) {
    strength += 5;
  }

  return {
    isValid: errors.length === 0,
    errors,
    strength: Math.min(100, strength),
  };
}

// ============================================================================
// COMBINED SCHEMAS
// ============================================================================

/**
 * Signup form validation schema
 */
export const signupSchema = z.object({
  username: usernameSchema,
  email: emailSchema,
  mobile: mobileSchema,
  password: passwordSchema,
  name: z.string().min(1, "Name is required").max(100, "Name too long").optional(),
});

export type SignupInput = z.infer<typeof signupSchema>;

/**
 * Login form validation schema
 */
export const loginSchema = z.object({
  identifier: z.string().min(1, "Username or email is required"),
  password: z.string().min(1, "Password is required"),
});

export type LoginInput = z.infer<typeof loginSchema>;

/**
 * OTP verification schema
 */
export const otpVerifySchema = z.object({
  userId: z.string().cuid(),
  otp: z.string().length(6, "OTP must be 6 digits").regex(/^\d+$/, "OTP must be numeric"),
  purpose: z.enum(["SIGNUP", "RESET_PASSWORD", "SENSITIVE_ACTION", "TWO_FACTOR"]),
});

export type OTPVerifyInput = z.infer<typeof otpVerifySchema>;

/**
 * Password reset request schema
 */
export const passwordResetRequestSchema = z.object({
  email: emailSchema,
});

export type PasswordResetRequestInput = z.infer<typeof passwordResetRequestSchema>;

/**
 * Password reset confirm schema
 */
export const passwordResetConfirmSchema = z.object({
  userId: z.string().cuid(),
  otp: z.string().length(6).regex(/^\d+$/),
  newPassword: passwordSchema,
});

export type PasswordResetConfirmInput = z.infer<typeof passwordResetConfirmSchema>;

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Determine if identifier is email or username
 */
export function identifyLoginType(identifier: string): "email" | "username" {
  return identifier.includes("@") ? "email" : "username";
}

/**
 * Generic validation error formatter
 */
export function formatValidationErrors(error: z.ZodError): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  
  for (const issue of error.issues) {
    const path = issue.path.join(".");
    if (!errors[path]) {
      errors[path] = [];
    }
    errors[path].push(issue.message);
  }
  
  return errors;
}

/**
 * Check if a string looks like an email
 */
export function isEmailFormat(str: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str);
}

/**
 * Check if a string looks like a phone number
 */
export function isMobileFormat(str: string): boolean {
  return /^(\+91|91)?[6-9]\d{9}$/.test(str.replace(/\s/g, ""));
}
