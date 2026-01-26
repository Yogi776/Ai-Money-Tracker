/**
 * Account lockout and security utilities
 * 
 * Implements:
 * - Progressive lockout after failed login attempts
 * - Account unlock after lockout period
 * - Failed attempt tracking
 */

import { db } from "@/lib/db";
import { UserStatus } from "@prisma/client";

// Lockout configuration
export const LOCKOUT_CONFIG = {
  maxFailedAttempts: 10,          // Lock after 10 failed attempts
  lockoutDurationMinutes: 15,     // Lock for 15 minutes
  attemptWindowMinutes: 60,       // Count attempts within 1 hour
  warningThreshold: 7,            // Warn user after 7 failed attempts
};

export interface LockoutStatus {
  isLocked: boolean;
  lockedUntil?: Date;
  failedAttempts: number;
  remainingAttempts: number;
  shouldWarn: boolean;
}

/**
 * Check if a user account is locked
 */
export async function checkLockoutStatus(userId: string): Promise<LockoutStatus> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      status: true,
      failedLoginCount: true,
      lockedUntil: true,
    },
  });

  if (!user) {
    return {
      isLocked: false,
      failedAttempts: 0,
      remainingAttempts: LOCKOUT_CONFIG.maxFailedAttempts,
      shouldWarn: false,
    };
  }

  const now = new Date();
  
  // Check if currently locked
  if (user.status === UserStatus.LOCKED && user.lockedUntil) {
    if (user.lockedUntil > now) {
      // Still locked
      return {
        isLocked: true,
        lockedUntil: user.lockedUntil,
        failedAttempts: user.failedLoginCount,
        remainingAttempts: 0,
        shouldWarn: false,
      };
    } else {
      // Lock has expired - unlock the account
      await unlockAccount(userId);
      return {
        isLocked: false,
        failedAttempts: 0,
        remainingAttempts: LOCKOUT_CONFIG.maxFailedAttempts,
        shouldWarn: false,
      };
    }
  }

  const remainingAttempts = Math.max(0, LOCKOUT_CONFIG.maxFailedAttempts - user.failedLoginCount);
  const shouldWarn = user.failedLoginCount >= LOCKOUT_CONFIG.warningThreshold;

  return {
    isLocked: false,
    failedAttempts: user.failedLoginCount,
    remainingAttempts,
    shouldWarn,
  };
}

/**
 * Record a failed login attempt
 * Returns whether the account is now locked
 */
export async function recordFailedAttempt(userId: string): Promise<{
  locked: boolean;
  lockedUntil?: Date;
  remainingAttempts: number;
}> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { failedLoginCount: true },
  });

  if (!user) {
    return { locked: false, remainingAttempts: LOCKOUT_CONFIG.maxFailedAttempts };
  }

  const newCount = user.failedLoginCount + 1;
  const shouldLock = newCount >= LOCKOUT_CONFIG.maxFailedAttempts;

  let lockedUntil: Date | undefined;
  if (shouldLock) {
    lockedUntil = new Date();
    lockedUntil.setMinutes(lockedUntil.getMinutes() + LOCKOUT_CONFIG.lockoutDurationMinutes);
  }

  await db.user.update({
    where: { id: userId },
    data: {
      failedLoginCount: newCount,
      status: shouldLock ? UserStatus.LOCKED : undefined,
      lockedUntil: lockedUntil,
    },
  });

  // Log governance event
  await db.governanceAuditLog.create({
    data: {
      userId,
      eventType: shouldLock ? "ACCOUNT_LOCKED" : "LOGIN_FAILURE",
      metadata: {
        failedAttempts: newCount,
        locked: shouldLock,
        lockedUntil: lockedUntil?.toISOString(),
      },
      success: false,
    },
  });

  return {
    locked: shouldLock,
    lockedUntil,
    remainingAttempts: Math.max(0, LOCKOUT_CONFIG.maxFailedAttempts - newCount),
  };
}

/**
 * Reset failed attempts on successful login
 */
export async function resetFailedAttempts(userId: string): Promise<void> {
  await db.user.update({
    where: { id: userId },
    data: {
      failedLoginCount: 0,
      lockedUntil: null,
    },
  });
}

/**
 * Manually unlock an account
 */
export async function unlockAccount(userId: string): Promise<void> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { status: true, emailVerifiedAt: true },
  });

  if (!user) return;

  // Determine the appropriate status after unlock
  const newStatus = user.emailVerifiedAt 
    ? UserStatus.ACTIVE 
    : UserStatus.PENDING_VERIFICATION;

  await db.user.update({
    where: { id: userId },
    data: {
      status: newStatus,
      failedLoginCount: 0,
      lockedUntil: null,
    },
  });

  await db.governanceAuditLog.create({
    data: {
      userId,
      eventType: "ACCOUNT_UNLOCKED",
      metadata: { newStatus },
      success: true,
    },
  });
}

/**
 * Lock an account manually (admin action or suspicious activity)
 */
export async function lockAccount(
  userId: string,
  reason: string,
  durationMinutes: number = LOCKOUT_CONFIG.lockoutDurationMinutes
): Promise<Date> {
  const lockedUntil = new Date();
  lockedUntil.setMinutes(lockedUntil.getMinutes() + durationMinutes);

  await db.user.update({
    where: { id: userId },
    data: {
      status: UserStatus.LOCKED,
      lockedUntil,
    },
  });

  await db.governanceAuditLog.create({
    data: {
      userId,
      eventType: "ACCOUNT_LOCKED",
      metadata: { reason, durationMinutes, lockedUntil: lockedUntil.toISOString() },
      success: true,
    },
  });

  return lockedUntil;
}

/**
 * Check if user status allows login
 */
export async function canUserLogin(userId: string): Promise<{
  canLogin: boolean;
  reason?: string;
  status: UserStatus;
}> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      status: true,
      lockedUntil: true,
      emailVerifiedAt: true,
    },
  });

  if (!user) {
    return { canLogin: false, reason: "User not found", status: UserStatus.DISABLED };
  }

  switch (user.status) {
    case UserStatus.ACTIVE:
      return { canLogin: true, status: user.status };
    
    case UserStatus.PENDING_VERIFICATION:
      // Allow login but with limited access
      return { canLogin: true, status: user.status };
    
    case UserStatus.LOCKED:
      if (user.lockedUntil && user.lockedUntil > new Date()) {
        const minutes = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
        return {
          canLogin: false,
          reason: `Account locked. Try again in ${minutes} minute(s).`,
          status: user.status,
        };
      }
      // Lock expired, auto-unlock
      await unlockAccount(userId);
      return { canLogin: true, status: UserStatus.ACTIVE };
    
    case UserStatus.DISABLED:
      return {
        canLogin: false,
        reason: "Account has been disabled. Please contact support.",
        status: user.status,
      };
    
    default:
      return { canLogin: false, reason: "Unknown account status", status: user.status };
  }
}

/**
 * Clean up old failed attempts (for periodic cleanup)
 */
export async function cleanupOldAttempts(): Promise<number> {
  const windowStart = new Date();
  windowStart.setMinutes(windowStart.getMinutes() - LOCKOUT_CONFIG.attemptWindowMinutes);

  // Reset failed login count for users who haven't had failures recently
  // and aren't currently locked
  const result = await db.user.updateMany({
    where: {
      failedLoginCount: { gt: 0 },
      status: { not: UserStatus.LOCKED },
      updatedAt: { lt: windowStart },
    },
    data: {
      failedLoginCount: 0,
    },
  });

  return result.count;
}
