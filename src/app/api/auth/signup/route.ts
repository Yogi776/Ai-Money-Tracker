import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { UserStatus, OTPChannel, OTPPurpose } from "@prisma/client";
import {
  hashPassword,
  signupSchema,
  formatValidationErrors,
  isDisposableEmail,
  createOTPToken,
} from "@/lib/auth/index";
import { sendOTPEmail } from "@/lib/email/send-otp";
import { checkRateLimit, RateLimits, getRateLimitHeaders } from "@/lib/rate-limit";

/**
 * POST /api/auth/signup
 * 
 * Create a new user account with username/email/mobile/password.
 * Sends OTP for email verification.
 */
export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const rateLimitResult = checkRateLimit(`signup:${ip}`, RateLimits.auth);
    
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: "Too many signup attempts. Please try again later." },
        { status: 429, headers: getRateLimitHeaders(rateLimitResult) }
      );
    }

    const body = await request.json();

    // Validate input
    const validationResult = signupSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: formatValidationErrors(validationResult.error) },
        { status: 400 }
      );
    }

    const { username, email, mobile, password, name } = validationResult.data;

    // Check for disposable email (optional - can be disabled)
    if (isDisposableEmail(email)) {
      return NextResponse.json(
        { error: "Disposable email addresses are not allowed" },
        { status: 400 }
      );
    }

    // Check for existing user - use generic error to prevent enumeration
    const existingUser = await db.user.findFirst({
      where: {
        OR: [
          { email },
          { username },
          { mobile },
        ],
      },
      select: { email: true, username: true, mobile: true },
    });

    if (existingUser) {
      // Don't reveal which field is taken
      return NextResponse.json(
        { error: "An account with these details already exists" },
        { status: 409 }
      );
    }

    // Hash password
    const passwordHash = await hashPassword(password);

    // Create user in PENDING_VERIFICATION status
    const user = await db.user.create({
      data: {
        email,
        username,
        mobile,
        passwordHash,
        name: name || username,
        status: UserStatus.PENDING_VERIFICATION,
      },
    });

    // Create default categories for the user
    await createDefaultCategories(user.id);

    // Generate and send OTP
    const otpResult = await createOTPToken(
      user.id,
      OTPChannel.EMAIL,
      OTPPurpose.SIGNUP,
      ip,
      request.headers.get("user-agent") || undefined
    );

    if ("error" in otpResult) {
      // User created but OTP failed - still allow login flow
      // SECURITY: Don't log OTP-related errors with details
      console.error("OTP creation failed for new signup");
      return NextResponse.json({
        success: true,
        userId: user.id,
        message: "Account created. Please request a new verification code.",
        requiresVerification: true,
      });
    }

    // Send OTP email
    const emailResult = await sendOTPEmail(email, otpResult.otp, "SIGNUP");
    
    if (!emailResult.success) {
      // SECURITY: Log failure without email or error details
      console.error("OTP email delivery failed for signup");
    }

    // Log governance event
    await db.governanceAuditLog.create({
      data: {
        userId: user.id,
        eventType: "SIGNUP",
        metadata: { email, username },
        ipAddress: ip,
        userAgent: request.headers.get("user-agent"),
        success: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        userId: user.id,
        message: "Account created. Please check your email for the verification code.",
        requiresVerification: true,
        expiresAt: otpResult.expiresAt,
      },
      { status: 201, headers: getRateLimitHeaders(rateLimitResult) }
    );
  } catch (error) {
    // SECURITY: Only log error type, not full details which may contain PII
    const errorType = error instanceof Error ? error.name : "Unknown";
    console.error(`Signup error: ${errorType}`);
    return NextResponse.json(
      { error: "Failed to create account. Please try again." },
      { status: 500 }
    );
  }
}

/**
 * Create default expense categories for a new user
 */
async function createDefaultCategories(userId: string) {
  const defaultCategories = [
    { name: "Groceries", nameHindi: "किराना", icon: "ShoppingCart", color: "#22c55e" },
    { name: "Vegetables", nameHindi: "सब्जियां", icon: "Carrot", color: "#84cc16" },
    { name: "Milk & Dairy", nameHindi: "दूध", icon: "Milk", color: "#f5f5f4" },
    { name: "Fuel", nameHindi: "पेट्रोल", icon: "Fuel", color: "#f97316" },
    { name: "Metro/Auto/Taxi", nameHindi: "यातायात", icon: "Car", color: "#3b82f6" },
    { name: "Electricity", nameHindi: "बिजली", icon: "Zap", color: "#eab308" },
    { name: "Water", nameHindi: "पानी", icon: "Droplet", color: "#06b6d4" },
    { name: "Gas Cylinder", nameHindi: "गैस", icon: "Flame", color: "#ef4444" },
    { name: "Mobile Recharge", nameHindi: "मोबाइल", icon: "Smartphone", color: "#8b5cf6" },
    { name: "Internet", nameHindi: "इंटरनेट", icon: "Wifi", color: "#6366f1" },
    { name: "OTT/Subscriptions", nameHindi: "सब्सक्रिप्शन", icon: "Tv", color: "#ec4899" },
    { name: "Dining Out", nameHindi: "बाहर खाना", icon: "UtensilsCrossed", color: "#f43f5e" },
    { name: "Swiggy/Zomato", nameHindi: "फूड डिलीवरी", icon: "Bike", color: "#fb923c" },
    { name: "Medical", nameHindi: "चिकित्सा", icon: "Stethoscope", color: "#14b8a6" },
    { name: "Pharmacy", nameHindi: "दवाई", icon: "Pill", color: "#10b981" },
    { name: "Tuition/Education", nameHindi: "शिक्षा", icon: "GraduationCap", color: "#0ea5e9" },
    { name: "School Fees", nameHindi: "स्कूल फीस", icon: "School", color: "#0284c7" },
    { name: "Rent", nameHindi: "किराया", icon: "Home", color: "#7c3aed" },
    { name: "EMI", nameHindi: "ईएमआई", icon: "Landmark", color: "#a855f7" },
    { name: "LIC Premium", nameHindi: "एलआईसी", icon: "Shield", color: "#d946ef" },
    { name: "SIP/Mutual Funds", nameHindi: "निवेश", icon: "TrendingUp", color: "#059669" },
    { name: "FD/RD", nameHindi: "एफडी/आरडी", icon: "PiggyBank", color: "#047857" },
    { name: "Donation", nameHindi: "दान", icon: "Heart", color: "#dc2626" },
    { name: "Festival", nameHindi: "त्योहार", icon: "Sparkles", color: "#fbbf24" },
    { name: "Travel", nameHindi: "यात्रा", icon: "Plane", color: "#38bdf8" },
    { name: "Clothing", nameHindi: "कपड़े", icon: "Shirt", color: "#c084fc" },
    { name: "Maintenance", nameHindi: "मरम्मत", icon: "Wrench", color: "#78716c" },
    { name: "Society Charges", nameHindi: "सोसाइटी", icon: "Building2", color: "#94a3b8" },
    { name: "Insurance", nameHindi: "बीमा", icon: "ShieldCheck", color: "#22d3ee" },
    { name: "Credit Card Bill", nameHindi: "क्रेडिट कार्ड", icon: "CreditCard", color: "#f472b6" },
    { name: "Cash Withdrawal", nameHindi: "नकद निकासी", icon: "Banknote", color: "#a3e635" },
    { name: "Uncategorized", nameHindi: "अन्य", icon: "HelpCircle", color: "#9ca3af" },
  ];

  await db.category.createMany({
    data: defaultCategories.map((cat, index) => ({
      ...cat,
      userId,
      isSystem: false,
      sortOrder: index,
    })),
    skipDuplicates: true,
  });
}
