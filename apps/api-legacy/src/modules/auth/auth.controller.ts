import { Request, Response } from 'express';
import { authService } from './auth.service.js';
import {
  signupSchema,
  loginSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  AuthResponse,
} from './auth.schema.js';
import {
  generateToken,
  setAuthCookie,
  clearAuthCookie,
} from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { AppError } from '../../utils/errors.js';

export class AuthController {
  // POST /api/v1/auth/signup
  signup = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    // Validate input
    const input = signupSchema.parse(req.body);

    // Create user
    const user = await authService.signup(input);

    // Generate token
    const token = generateToken({ userId: user.id, email: user.email });

    // Set cookie
    setAuthCookie(res, token);

    // Send response
    const response: AuthResponse = {
      user,
      message: 'Account created successfully',
    };

    res.status(201).json(response);
  });

  // POST /api/v1/auth/login
  login = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    // Validate input
    const input = loginSchema.parse(req.body);

    // Get client IP for security logging
    const ip = req.ip || req.socket.remoteAddress;

    // Authenticate user (with account lockout protection)
    const user = await authService.login(input, ip);

    // Generate token
    const token = generateToken({ userId: user.id, email: user.email });

    // Set cookie
    setAuthCookie(res, token);

    // Send response
    const response: AuthResponse = {
      user,
      message: 'Login successful',
    };

    res.status(200).json(response);
  });

  // POST /api/v1/auth/logout
  logout = asyncHandler(async (_req: Request, res: Response): Promise<void> => {
    // Clear cookie
    clearAuthCookie(res);

    res.status(200).json({ message: 'Logout successful' });
  });

  // GET /api/v1/auth/me
  me = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw AppError.unauthorized();
    }

    const user = await authService.getUserById(req.user.userId);

    res.status(200).json({ user });
  });

  // POST /api/v1/auth/change-password
  changePassword = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw AppError.unauthorized();
    }

    // Validate input
    const input = changePasswordSchema.parse(req.body);

    // Change password
    await authService.changePassword(req.user.userId, input);

    // Clear current cookie and generate new token
    const user = await authService.getUserById(req.user.userId);
    const token = generateToken({ userId: user.id, email: user.email });
    setAuthCookie(res, token);

    res.status(200).json({ message: 'Password changed successfully' });
  });

  // POST /api/v1/auth/forgot-password
  forgotPassword = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    // Validate input
    const input = forgotPasswordSchema.parse(req.body);

    // Request password reset
    const result = await authService.forgotPassword(input);

    res.status(200).json(result);
  });

  // GET /api/v1/auth/verify-reset-token/:token
  verifyResetToken = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const token = req.params.token as string;

    if (!token) {
      throw AppError.badRequest('Reset token is required');
    }

    const result = await authService.verifyResetToken(token);

    res.status(200).json(result);
  });

  // POST /api/v1/auth/reset-password
  resetPassword = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    // Validate input
    const input = resetPasswordSchema.parse(req.body);

    // Reset password
    await authService.resetPassword(input);

    res.status(200).json({ message: 'Password reset successfully. You can now log in with your new password.' });
  });
}

// Export singleton instance
export const authController = new AuthController();
