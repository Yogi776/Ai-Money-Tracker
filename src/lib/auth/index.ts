/**
 * Auth module exports
 */

// Password utilities
export {
  hashPassword,
  verifyPassword,
  needsRehash,
  validatePasswordStrength,
  isCommonPassword,
  PASSWORD_REQUIREMENTS,
} from "./password";

// OTP utilities
export {
  generateOTP,
  generateSalt,
  hashOTP,
  verifyOTPHash,
  createOTPToken,
  verifyOTP,
  canRequestOTP,
  cleanupExpiredOTPs,
  OTP_CONFIG,
} from "./otp";

// Validators
export {
  usernameSchema,
  emailSchema,
  mobileSchema,
  passwordSchema,
  signupSchema,
  loginSchema,
  otpVerifySchema,
  passwordResetRequestSchema,
  passwordResetConfirmSchema,
  validatePassword,
  isDisposableEmail,
  normalizeIndianMobile,
  identifyLoginType,
  formatValidationErrors,
  isEmailFormat,
  isMobileFormat,
  USERNAME_REGEX,
  INDIAN_MOBILE_REGEX,
  type SignupInput,
  type LoginInput,
  type OTPVerifyInput,
  type PasswordResetRequestInput,
  type PasswordResetConfirmInput,
} from "./validators";

// Lockout utilities
export {
  checkLockoutStatus,
  recordFailedAttempt,
  resetFailedAttempts,
  unlockAccount,
  lockAccount,
  canUserLogin,
  cleanupOldAttempts,
  LOCKOUT_CONFIG,
  type LockoutStatus,
} from "./lockout";
