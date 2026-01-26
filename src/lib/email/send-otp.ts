/**
 * Email OTP sending service
 * 
 * Uses Nodemailer for sending OTP emails.
 * Implements adapter pattern for future SMS support.
 */

import nodemailer from "nodemailer";

// Email configuration
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_SERVER_HOST,
  port: Number(process.env.EMAIL_SERVER_PORT) || 587,
  secure: process.env.EMAIL_SERVER_PORT === "465",
  auth: {
    user: process.env.EMAIL_SERVER_USER,
    pass: process.env.EMAIL_SERVER_PASSWORD,
  },
});

const FROM_EMAIL = process.env.OTP_EMAIL_FROM || process.env.EMAIL_FROM || "noreply@aimoneytracker.com";
const APP_NAME = "AI Money Tracker";

/**
 * OTP Channel adapter interface (for future SMS support)
 */
export interface OTPSender {
  send(to: string, otp: string, purpose: string): Promise<{ success: boolean; error?: string }>;
}

/**
 * Email OTP templates
 */
const OTP_TEMPLATES = {
  SIGNUP: {
    subject: `${APP_NAME} - Verify your email`,
    template: (otp: string) => `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1a1a1a;">Welcome to ${APP_NAME}!</h2>
        <p>Thank you for signing up. Please verify your email address using the OTP below:</p>
        <div style="background: #f3f4f6; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0;">
          <span style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #4f46e5;">${otp}</span>
        </div>
        <p style="color: #666;">This OTP is valid for <strong>5 minutes</strong>.</p>
        <p style="color: #666;">If you didn't create an account, please ignore this email.</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
        <p style="color: #999; font-size: 12px;">This is an automated email from ${APP_NAME}. Please do not reply.</p>
      </div>
    `,
  },
  RESET_PASSWORD: {
    subject: `${APP_NAME} - Reset your password`,
    template: (otp: string) => `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1a1a1a;">Password Reset Request</h2>
        <p>We received a request to reset your password. Use the OTP below to proceed:</p>
        <div style="background: #fef2f2; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0;">
          <span style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #dc2626;">${otp}</span>
        </div>
        <p style="color: #666;">This OTP is valid for <strong>5 minutes</strong>.</p>
        <p style="color: #dc2626;"><strong>If you didn't request this, please ignore this email and your password will remain unchanged.</strong></p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
        <p style="color: #999; font-size: 12px;">This is an automated email from ${APP_NAME}. Please do not reply.</p>
      </div>
    `,
  },
  SENSITIVE_ACTION: {
    subject: `${APP_NAME} - Verify your action`,
    template: (otp: string) => `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1a1a1a;">Action Verification Required</h2>
        <p>You requested to perform a sensitive action on your account. Please verify using the OTP below:</p>
        <div style="background: #fff7ed; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0;">
          <span style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #ea580c;">${otp}</span>
        </div>
        <p style="color: #666;">This OTP is valid for <strong>5 minutes</strong>.</p>
        <p style="color: #ea580c;">If you didn't request this action, please secure your account immediately.</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
        <p style="color: #999; font-size: 12px;">This is an automated email from ${APP_NAME}. Please do not reply.</p>
      </div>
    `,
  },
  TWO_FACTOR: {
    subject: `${APP_NAME} - Login verification`,
    template: (otp: string) => `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1a1a1a;">Login Verification</h2>
        <p>A login attempt was made to your account. Enter the OTP below to complete sign in:</p>
        <div style="background: #ecfdf5; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0;">
          <span style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #059669;">${otp}</span>
        </div>
        <p style="color: #666;">This OTP is valid for <strong>5 minutes</strong>.</p>
        <p style="color: #666;">If this wasn't you, please change your password immediately.</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
        <p style="color: #999; font-size: 12px;">This is an automated email from ${APP_NAME}. Please do not reply.</p>
      </div>
    `,
  },
};

type OTPPurpose = keyof typeof OTP_TEMPLATES;

/**
 * Send OTP via email
 */
export async function sendOTPEmail(
  to: string,
  otp: string,
  purpose: OTPPurpose
): Promise<{ success: boolean; error?: string }> {
  const template = OTP_TEMPLATES[purpose];
  
  if (!template) {
    return { success: false, error: "Invalid OTP purpose" };
  }

  try {
    await transporter.sendMail({
      from: FROM_EMAIL,
      to,
      subject: template.subject,
      html: template.template(otp),
    });

    return { success: true };
  } catch (error) {
    // SECURITY: Only log error type, not full details which may contain sensitive info
    const errorType = error instanceof Error ? error.name : "Unknown";
    console.error(`Failed to send OTP email: ${errorType}`);
    return {
      success: false,
      error: "Failed to send verification email. Please try again.",
    };
  }
}

/**
 * SMS OTP sender (placeholder - implement with provider like MSG91, Twilio)
 */
export async function sendOTPSMS(
  mobile: string,
  _otp: string,
  _purpose: OTPPurpose
): Promise<{ success: boolean; error?: string }> {
  // TODO: Implement SMS provider integration (MSG91, Twilio, etc.)
  // SECURITY: Never log OTP values
  
  // For now, return success in development (simulate SMS sent)
  if (process.env.NODE_ENV === "development") {
    // In dev, OTP is visible in database for testing - do not log it
    const maskedMobile = mobile.slice(0, 3) + "****" + mobile.slice(-3);
    console.log(`[DEV] SMS OTP sent to ${maskedMobile} (check OTPToken table)`);
    return { success: true };
  }
  
  return {
    success: false,
    error: "SMS OTP is not yet configured. Please use email verification.",
  };
}

/**
 * Verify email configuration
 */
export async function verifyEmailConfig(): Promise<boolean> {
  try {
    await transporter.verify();
    return true;
  } catch {
    return false;
  }
}
