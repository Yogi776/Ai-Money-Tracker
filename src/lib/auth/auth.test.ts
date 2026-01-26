/**
 * Unit tests for Authentication utilities
 */

import { describe, it, expect } from "vitest";
import {
  hashPassword,
  verifyPassword,
  validatePasswordStrength,
  isCommonPassword,
} from "./password";
import {
  generateOTP,
  generateSalt,
  hashOTP,
  verifyOTPHash,
} from "./otp";
import {
  usernameSchema,
  emailSchema,
  mobileSchema,
  passwordSchema,
  signupSchema,
  loginSchema,
  validatePassword,
  normalizeIndianMobile,
  isDisposableEmail,
  identifyLoginType,
} from "./validators";

// ============================================================================
// PASSWORD TESTS
// ============================================================================

describe("Password Hashing", () => {
  it("should hash a password", async () => {
    const password = "SecurePassword123!";
    const hash = await hashPassword(password);
    
    expect(hash).toBeDefined();
    expect(hash).not.toBe(password);
    expect(hash.startsWith("$2a$") || hash.startsWith("$2b$")).toBe(true);
  });

  it("should verify correct password", async () => {
    const password = "SecurePassword123!";
    const hash = await hashPassword(password);
    
    const isValid = await verifyPassword(hash, password);
    expect(isValid).toBe(true);
  });

  it("should reject incorrect password", async () => {
    const password = "SecurePassword123!";
    const hash = await hashPassword(password);
    
    const isValid = await verifyPassword(hash, "WrongPassword");
    expect(isValid).toBe(false);
  });

  it("should validate password strength", () => {
    const weakResult = validatePasswordStrength("weak");
    expect(weakResult.isValid).toBe(false);
    expect(weakResult.errors.length).toBeGreaterThan(0);
    expect(weakResult.strength).toBe("weak");

    const strongResult = validatePasswordStrength("SecurePassword123!");
    expect(strongResult.isValid).toBe(true);
    expect(strongResult.errors.length).toBe(0);
    expect(strongResult.strength).toBe("strong");
  });

  it("should detect common passwords", () => {
    expect(isCommonPassword("password")).toBe(true);
    expect(isCommonPassword("123456")).toBe(true);
    expect(isCommonPassword("UniqueP@ssw0rd!")).toBe(false);
  });
});

// ============================================================================
// OTP TESTS
// ============================================================================

describe("OTP Generation", () => {
  it("should generate 6-digit OTP", () => {
    const otp = generateOTP();
    
    expect(otp).toBeDefined();
    expect(otp.length).toBe(6);
    expect(/^\d{6}$/.test(otp)).toBe(true);
  });

  it("should generate unique OTPs", () => {
    const otps = new Set<string>();
    for (let i = 0; i < 100; i++) {
      otps.add(generateOTP());
    }
    // Should have at least 90% unique values
    expect(otps.size).toBeGreaterThan(90);
  });

  it("should generate random salt", () => {
    const salt1 = generateSalt();
    const salt2 = generateSalt();
    
    expect(salt1).toBeDefined();
    expect(salt2).toBeDefined();
    expect(salt1).not.toBe(salt2);
    expect(salt1.length).toBe(32); // 16 bytes hex = 32 chars
  });

  it("should hash OTP correctly", () => {
    const otp = "123456";
    const salt = generateSalt();
    const hash = hashOTP(otp, salt);
    
    expect(hash).toBeDefined();
    expect(hash.length).toBe(64); // SHA-256 = 64 hex chars
  });

  it("should verify OTP hash correctly", () => {
    const otp = "123456";
    const salt = generateSalt();
    const hash = hashOTP(otp, salt);
    
    expect(verifyOTPHash(otp, salt, hash)).toBe(true);
    expect(verifyOTPHash("654321", salt, hash)).toBe(false);
    expect(verifyOTPHash(otp, "different-salt", hash)).toBe(false);
  });
});

// ============================================================================
// VALIDATOR TESTS
// ============================================================================

describe("Username Validation", () => {
  it("should accept valid usernames", () => {
    const validUsernames = [
      "john",
      "john.doe",
      "john_doe",
      "john123",
      "johndoe99",
    ];

    for (const username of validUsernames) {
      const result = usernameSchema.safeParse(username);
      expect(result.success).toBe(true);
    }
  });

  it("should reject invalid usernames", () => {
    const invalidUsernames = [
      "jo",              // Too short
      ".john",           // Starts with dot
      "john.",           // Ends with dot
      "_john",           // Starts with underscore
      "john__doe",       // Consecutive underscores
      "john..doe",       // Consecutive dots
      "123john",         // Starts with number
      "john@doe",        // Invalid character
    ];

    for (const username of invalidUsernames) {
      const result = usernameSchema.safeParse(username);
      expect(result.success).toBe(false);
    }
  });

  it("should normalize username to lowercase", () => {
    const result = usernameSchema.safeParse("JohnDoe");
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toBe("johndoe");
    }
  });
});

describe("Email Validation", () => {
  it("should accept valid emails", () => {
    const validEmails = [
      "test@example.com",
      "user.name@domain.co.in",
      "user+tag@gmail.com",
    ];

    for (const email of validEmails) {
      const result = emailSchema.safeParse(email);
      expect(result.success).toBe(true);
    }
  });

  it("should reject invalid emails", () => {
    const invalidEmails = [
      "not-an-email",
      "@missing-local.com",
      "missing-at.com",
      "spaces in@email.com",
    ];

    for (const email of invalidEmails) {
      const result = emailSchema.safeParse(email);
      expect(result.success).toBe(false);
    }
  });

  it("should detect disposable emails", () => {
    expect(isDisposableEmail("test@tempmail.com")).toBe(true);
    expect(isDisposableEmail("test@mailinator.com")).toBe(true);
    expect(isDisposableEmail("test@gmail.com")).toBe(false);
    expect(isDisposableEmail("test@company.co.in")).toBe(false);
  });
});

describe("Mobile Validation (Indian)", () => {
  it("should accept valid Indian mobile numbers", () => {
    const validMobiles = [
      "9876543210",
      "+919876543210",
      "919876543210",
      "7654321098",
      "8765432109",
      "6543210987",
    ];

    for (const mobile of validMobiles) {
      const result = mobileSchema.safeParse(mobile);
      expect(result.success).toBe(true);
    }
  });

  it("should reject invalid mobile numbers", () => {
    const invalidMobiles = [
      "1234567890",     // Doesn't start with 6-9
      "98765",          // Too short
      "98765432101234", // Too long
      "+1234567890",    // Not Indian
    ];

    for (const mobile of invalidMobiles) {
      const result = mobileSchema.safeParse(mobile);
      expect(result.success).toBe(false);
    }
  });

  it("should normalize mobile to +91 format", () => {
    const normalized = normalizeIndianMobile("9876543210");
    expect(normalized).toBe("+919876543210");

    const normalized2 = normalizeIndianMobile("919876543210");
    expect(normalized2).toBe("+919876543210");
  });
});

describe("Password Validation", () => {
  it("should accept valid passwords", () => {
    const validPasswords = [
      "SecureP4ss",
      "MyPassword123",
      "Test1234",
    ];

    for (const password of validPasswords) {
      const result = passwordSchema.safeParse(password);
      expect(result.success).toBe(true);
    }
  });

  it("should reject invalid passwords", () => {
    const invalidPasswords = [
      "short1A",        // Too short
      "nouppercase1",   // No uppercase
      "NOLOWERCASE1",   // No lowercase
      "NoNumbers",      // No number
    ];

    for (const password of invalidPasswords) {
      const result = passwordSchema.safeParse(password);
      expect(result.success).toBe(false);
    }
  });

  it("should calculate password strength", () => {
    const weak = validatePassword("weak");
    expect(weak.strength).toBeLessThan(50);

    const medium = validatePassword("Medium1");
    expect(medium.strength).toBeGreaterThan(40);

    const strong = validatePassword("SecureP@ssw0rd123");
    expect(strong.strength).toBeGreaterThan(90);
  });
});

describe("Signup Schema", () => {
  it("should validate complete signup data", () => {
    const validData = {
      username: "johndoe",
      email: "john@example.com",
      mobile: "9876543210",
      password: "SecurePass123",
      name: "John Doe",
    };

    const result = signupSchema.safeParse(validData);
    expect(result.success).toBe(true);
  });

  it("should reject incomplete signup data", () => {
    const invalidData = {
      email: "john@example.com",
      // Missing username, mobile, password
    };

    const result = signupSchema.safeParse(invalidData);
    expect(result.success).toBe(false);
  });
});

describe("Login Schema", () => {
  it("should validate login with email", () => {
    const result = loginSchema.safeParse({
      identifier: "john@example.com",
      password: "password123",
    });
    expect(result.success).toBe(true);
  });

  it("should validate login with username", () => {
    const result = loginSchema.safeParse({
      identifier: "johndoe",
      password: "password123",
    });
    expect(result.success).toBe(true);
  });

  it("should identify login type correctly", () => {
    expect(identifyLoginType("john@example.com")).toBe("email");
    expect(identifyLoginType("johndoe")).toBe("username");
    expect(identifyLoginType("john.doe")).toBe("username");
  });
});
