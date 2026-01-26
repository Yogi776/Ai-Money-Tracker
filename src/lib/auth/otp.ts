/**
 * OTP (One-Time Password) generation and validation utilities
 * 
 * Security features:
 * - 6-digit numeric OTP
 * - SHA-256 hashed storage (never store plain OTP)
 * - 5-minute expiry
 * - Max 5 verification attempts
 * - Rate limiting for OTP requests
 */

import { createHash, randomBytes, randomInt } from "crypto";
import { db } from "@/lib/db";
import { OTPChannel, OTPPurpose } from "@prisma/client";

// OTP Configuration
export const OTP_CONFIG = {
  length: 6,                    // 6-digit OTP
  expiryMinutes: 5,             // 5 minutes expiry
  maxAttempts: 5,               // Max verification attempts
  cooldownSeconds: 60,          // Resend cooldown
  maxRequestsPerWindow: 3,      // Max OTP requests per window
  requestWindowMinutes: 15,     // Rate limit window
};

/**
 * Generate a cryptographically secure 6-digit OTP
 */
export function generateOTP(): string {
  // Generate a random 6-digit number (100000 - 999999)
  const otp = randomInt(100000, 1000000);
  return otp.toString().padStart(OTP_CONFIG.length, "0");
}

/**
 * Generate a random salt for OTP hashing
 */
export function generateSalt(): string {
  return randomBytes(16).toString("hex");
}

/**
 * Hash an OTP with salt using SHA-256
 */
export function hashOTP(otp: string, salt: string): string {
  return createHash("sha256")
    .update(otp + salt)
    .digest("hex");
}

/**
 * Verify an OTP against its hash
 */
export function verifyOTPHash(otp: string, salt: string, hash: string): boolean {
  const computedHash = hashOTP(otp, salt);
  // Constant-time comparison to prevent timing attacks
  if (computedHash.length !== hash.length) return false;
  let result = 0;
  for (let i = 0; i < computedHash.length; i++) {
    result |= computedHash.charCodeAt(i) ^ hash.charCodeAt(i);
  }
  return result === 0;
}

/**
 * Create a new OTP token for a user
 */
export async function createOTPToken(
  userId: string,
  channel: OTPChannel,
  purpose: OTPPurpose,
  requestIp?: string,
  userAgent?: string
): Promise<{ otp: string; expiresAt: Date } | { error: string }> {
  // Invalidate any existing OTP tokens for this user and purpose
  await db.oTPToken.updateMany({
    where: {
      userId,
      purpose,
      consumedAt: null,
      expiresAt: { gt: new Date() },
    },
    data: {
      expiresAt: new Date(), // Expire immediately
    },
  });

  // Check rate limit - max OTP requests per window
  const windowStart = new Date();
  windowStart.setMinutes(windowStart.getMinutes() - OTP_CONFIG.requestWindowMinutes);

  const recentRequests = await db.oTPToken.count({
    where: {
      userId,
      purpose,
      createdAt: { gte: windowStart },
    },
  });

  if (recentRequests >= OTP_CONFIG.maxRequestsPerWindow) {
    return {
      error: `Too many OTP requests. Please wait ${OTP_CONFIG.requestWindowMinutes} minutes.`,
    };
  }

  // Check cooldown from last request
  const lastToken = await db.oTPToken.findFirst({
    where: { userId, purpose },
    orderBy: { createdAt: "desc" },
  });

  if (lastToken) {
    const cooldownEnd = new Date(lastToken.createdAt);
    cooldownEnd.setSeconds(cooldownEnd.getSeconds() + OTP_CONFIG.cooldownSeconds);
    
    if (new Date() < cooldownEnd) {
      const waitSeconds = Math.ceil((cooldownEnd.getTime() - Date.now()) / 1000);
      return {
        error: `Please wait ${waitSeconds} seconds before requesting another OTP.`,
      };
    }
  }

  // Generate OTP and hash
  const otp = generateOTP();
  const salt = generateSalt();
  const otpHash = hashOTP(otp, salt);
  
  // Calculate expiry
  const expiresAt = new Date();
  expiresAt.setMinutes(expiresAt.getMinutes() + OTP_CONFIG.expiryMinutes);

  // Store hashed OTP
  await db.oTPToken.create({
    data: {
      userId,
      channel,
      purpose,
      otpHash,
      salt,
      expiresAt,
      requestIp,
      userAgent,
    },
  });

  return { otp, expiresAt };
}

/**
 * Verify an OTP token
 */
export async function verifyOTP(
  userId: string,
  otp: string,
  purpose: OTPPurpose
): Promise<{ success: boolean; error?: string }> {
  // Find the latest unexpired, unconsumed OTP for this user and purpose
  const token = await db.oTPToken.findFirst({
    where: {
      userId,
      purpose,
      consumedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!token) {
    return { success: false, error: "OTP expired or not found. Please request a new one." };
  }

  // Check attempt limit
  if (token.attempts >= OTP_CONFIG.maxAttempts) {
    // Mark as consumed to prevent further attempts
    await db.oTPToken.update({
      where: { id: token.id },
      data: { consumedAt: new Date() },
    });
    return { 
      success: false, 
      error: "Maximum verification attempts exceeded. Please request a new OTP." 
    };
  }

  // Increment attempt count
  await db.oTPToken.update({
    where: { id: token.id },
    data: { attempts: token.attempts + 1 },
  });

  // Verify OTP
  const isValid = verifyOTPHash(otp, token.salt, token.otpHash);

  if (!isValid) {
    const remainingAttempts = OTP_CONFIG.maxAttempts - token.attempts - 1;
    return { 
      success: false, 
      error: remainingAttempts > 0 
        ? `Invalid OTP. ${remainingAttempts} attempts remaining.`
        : "Invalid OTP. Please request a new one."
    };
  }

  // Mark OTP as consumed
  await db.oTPToken.update({
    where: { id: token.id },
    data: { consumedAt: new Date() },
  });

  return { success: true };
}

/**
 * Check if user can request a new OTP (not rate limited)
 */
export async function canRequestOTP(
  userId: string,
  purpose: OTPPurpose
): Promise<{ canRequest: boolean; waitSeconds?: number; error?: string }> {
  // Check cooldown
  const lastToken = await db.oTPToken.findFirst({
    where: { userId, purpose },
    orderBy: { createdAt: "desc" },
  });

  if (lastToken) {
    const cooldownEnd = new Date(lastToken.createdAt);
    cooldownEnd.setSeconds(cooldownEnd.getSeconds() + OTP_CONFIG.cooldownSeconds);
    
    if (new Date() < cooldownEnd) {
      const waitSeconds = Math.ceil((cooldownEnd.getTime() - Date.now()) / 1000);
      return { canRequest: false, waitSeconds };
    }
  }

  // Check rate limit
  const windowStart = new Date();
  windowStart.setMinutes(windowStart.getMinutes() - OTP_CONFIG.requestWindowMinutes);

  const recentRequests = await db.oTPToken.count({
    where: {
      userId,
      purpose,
      createdAt: { gte: windowStart },
    },
  });

  if (recentRequests >= OTP_CONFIG.maxRequestsPerWindow) {
    return {
      canRequest: false,
      error: `Maximum OTP requests reached. Try again in ${OTP_CONFIG.requestWindowMinutes} minutes.`,
    };
  }

  return { canRequest: true };
}

/**
 * Clean up expired OTP tokens (call periodically)
 */
export async function cleanupExpiredOTPs(): Promise<number> {
  const result = await db.oTPToken.deleteMany({
    where: {
      OR: [
        { expiresAt: { lt: new Date() } },
        { consumedAt: { not: null } },
      ],
      createdAt: {
        lt: new Date(Date.now() - 24 * 60 * 60 * 1000), // Older than 24 hours
      },
    },
  });
  return result.count;
}
