import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { prisma } from '../../config/database.js';
import { AppError } from '../../utils/errors.js';
import {
  SignupInput,
  LoginInput,
  UserResponse,
  ChangePasswordInput,
  ForgotPasswordInput,
  ResetPasswordInput,
} from './auth.schema.js';
import { logger } from '../../utils/logger.js';
import { securityService } from '../../services/security.service.js';

const BCRYPT_ROUNDS = 12;
const RESET_TOKEN_BYTES = 32;
const RESET_TOKEN_EXPIRY_MS = 15 * 60 * 1000; // 15 minutes

// Default categories to seed for new users
const DEFAULT_CATEGORIES = [
  { name: 'Food & Dining', type: 'expense' as const },
  { name: 'Transport', type: 'expense' as const },
  { name: 'Shopping', type: 'expense' as const },
  { name: 'Bills & Utilities', type: 'expense' as const },
  { name: 'Entertainment', type: 'expense' as const },
  { name: 'Healthcare', type: 'expense' as const },
  { name: 'Education', type: 'expense' as const },
  { name: 'Personal Care', type: 'expense' as const },
  { name: 'Other Expense', type: 'expense' as const },
  { name: 'Salary', type: 'income' as const },
  { name: 'Freelance', type: 'income' as const },
  { name: 'Investment Returns', type: 'income' as const },
  { name: 'Other Income', type: 'income' as const },
];

export class AuthService {
  // Create a new user
  async signup(input: SignupInput): Promise<UserResponse> {
    const { email, password } = input;

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw AppError.conflict('Email already registered');
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    // Create user with default categories in a transaction
    const user = await prisma.$transaction(async (tx) => {
      // Create user
      const newUser = await tx.user.create({
        data: {
          email,
          passwordHash,
        },
      });

      // Create default categories for the user
      await tx.category.createMany({
        data: DEFAULT_CATEGORIES.map((cat) => ({
          userId: newUser.id,
          name: cat.name,
          type: cat.type,
          isSystemDefault: true,
        })),
      });

      // Create default free-tier plan
      await tx.userPlan.create({
        data: {
          userId: newUser.id,
          tier: 'free',
          startsAt: new Date(),
        },
      });

      // Create onboarding progress
      await tx.onboardingProgress.create({
        data: {
          userId: newUser.id,
          completedSteps: [],
          currentDay: 1,
        },
      });

      return newUser;
    });

    logger.info({ userId: user.id, email: user.email }, 'User created');

    return this.toUserResponse(user);
  }

  // Authenticate user
  async login(input: LoginInput, ip?: string): Promise<UserResponse> {
    const { email, password } = input;

    // Check if account is locked
    const lockStatus = await securityService.isAccountLocked(email);
    if (lockStatus.locked) {
      const remainingMinutes = Math.ceil((lockStatus.remainingMs || 0) / 60000);
      throw AppError.forbidden(
        `Account temporarily locked due to too many failed attempts. Try again in ${remainingMinutes} minute(s).`
      );
    }

    // Find user by email
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      // Record failed attempt even for non-existent users to prevent enumeration
      await securityService.recordFailedAttempt(email, ip);
      throw AppError.unauthorized('Invalid email or password');
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.passwordHash);

    if (!isValidPassword) {
      const result = await securityService.recordFailedAttempt(email, ip);
      if (result.locked) {
        throw AppError.forbidden(
          'Account temporarily locked due to too many failed attempts. Try again in 15 minutes.'
        );
      }
      throw AppError.unauthorized('Invalid email or password');
    }

    // Clear failed attempts on successful login
    await securityService.recordSuccessfulLogin(email, ip);

    logger.info({ userId: user.id, email: user.email }, 'User logged in');

    return this.toUserResponse(user);
  }

  // Get user by ID
  async getUserById(userId: string): Promise<UserResponse> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw AppError.notFound('User');
    }

    return this.toUserResponse(user);
  }

  // Check if email exists
  async emailExists(email: string): Promise<boolean> {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    return !!user;
  }

  // Change password for authenticated user
  async changePassword(userId: string, input: ChangePasswordInput): Promise<void> {
    const { currentPassword, newPassword } = input;

    // Get user with current password hash
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw AppError.notFound('User');
    }

    // Verify current password
    const isValidPassword = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isValidPassword) {
      throw AppError.unauthorized('Current password is incorrect');
    }

    // Hash new password
    const newPasswordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

    // Update password
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newPasswordHash },
    });

    // Log security event
    securityService.logSecurityEvent('password_changed', {
      email: user.email,
      userId,
    });

    logger.info({ userId, email: user.email }, 'Password changed');
  }

  // Request password reset (forgot password)
  async forgotPassword(input: ForgotPasswordInput): Promise<{ message: string }> {
    const { email } = input;

    // Find user - but don't reveal if email exists
    const user = await prisma.user.findUnique({
      where: { email },
    });

    // Always return success to prevent email enumeration
    const genericMessage = 'If an account exists with this email, a password reset link has been sent.';

    if (!user) {
      // Log but don't reveal to user
      logger.info({ email }, 'Password reset requested for non-existent email');
      return { message: genericMessage };
    }

    // Generate secure token
    const rawToken = crypto.randomBytes(RESET_TOKEN_BYTES).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + RESET_TOKEN_EXPIRY_MS);

    // Delete any existing tokens for this user
    await prisma.passwordResetToken.deleteMany({
      where: { userId: user.id },
    });

    // Create new reset token
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        token: hashedToken,
        expiresAt,
      },
    });

    // Log security event
    securityService.logSecurityEvent('password_reset_requested', {
      email: user.email,
      userId: user.id,
    });

    // In development, log the reset link
    const resetUrl = `http://localhost:3000/reset-password?token=${rawToken}`;
    logger.info(
      { email, resetUrl },
      'Password reset link generated (development only - would be sent via email in production)'
    );

    // TODO: In production, send email with reset link
    // await emailService.sendPasswordResetEmail(user.email, resetUrl);

    return { message: genericMessage };
  }

  // Verify reset token is valid
  async verifyResetToken(token: string): Promise<{ valid: boolean; email?: string }> {
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const resetToken = await prisma.passwordResetToken.findUnique({
      where: { token: hashedToken },
      include: { user: { select: { email: true } } },
    });

    if (!resetToken) {
      return { valid: false };
    }

    // Check if expired
    if (resetToken.expiresAt < new Date()) {
      return { valid: false };
    }

    // Check if already used
    if (resetToken.usedAt) {
      return { valid: false };
    }

    return { valid: true, email: resetToken.user.email };
  }

  // Reset password with token
  async resetPassword(input: ResetPasswordInput): Promise<void> {
    const { token, newPassword } = input;
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    // Find and validate token
    const resetToken = await prisma.passwordResetToken.findUnique({
      where: { token: hashedToken },
      include: { user: true },
    });

    if (!resetToken) {
      throw AppError.badRequest('Invalid or expired reset token');
    }

    if (resetToken.expiresAt < new Date()) {
      throw AppError.badRequest('Reset token has expired');
    }

    if (resetToken.usedAt) {
      throw AppError.badRequest('Reset token has already been used');
    }

    // Hash new password
    const newPasswordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

    // Update password and mark token as used
    await prisma.$transaction([
      prisma.user.update({
        where: { id: resetToken.userId },
        data: { passwordHash: newPasswordHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: resetToken.id },
        data: { usedAt: new Date() },
      }),
    ]);

    // Log security event
    securityService.logSecurityEvent('password_reset_completed', {
      email: resetToken.user.email,
      userId: resetToken.userId,
    });

    logger.info({ userId: resetToken.userId, email: resetToken.user.email }, 'Password reset completed');
  }

  // Convert user to response (remove sensitive data)
  private toUserResponse(user: {
    id: string;
    email: string;
    createdAt: Date;
    updatedAt: Date;
  }): UserResponse {
    return {
      id: user.id,
      email: user.email,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}

// Export singleton instance
export const authService = new AuthService();
