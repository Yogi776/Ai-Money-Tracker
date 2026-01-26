import { NextAuthOptions, getServerSession, User } from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import GoogleProvider from "next-auth/providers/google";
import EmailProvider from "next-auth/providers/email";
import CredentialsProvider from "next-auth/providers/credentials";
import { db } from "./db";
import { UserStatus } from "@prisma/client";
import {
  verifyPassword,
  identifyLoginType,
  checkLockoutStatus,
  recordFailedAttempt,
  resetFailedAttempts,
  canUserLogin,
} from "./auth/index";

// Extended session user type
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      name?: string | null;
      image?: string | null;
      username?: string | null;
      status?: UserStatus;
      emailVerified?: boolean;
    };
  }
  
  interface User {
    username?: string | null;
    status?: UserStatus;
    emailVerified?: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    username?: string | null;
    status?: UserStatus;
    emailVerified?: boolean;
  }
}

// Build providers array conditionally
const providers: NextAuthOptions["providers"] = [];

// Add Google provider only if credentials are configured
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  providers.push(
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    })
  );
}

// Add Email provider if configured
if (process.env.EMAIL_SERVER_HOST) {
  providers.push(
    EmailProvider({
      server: {
        host: process.env.EMAIL_SERVER_HOST,
        port: Number(process.env.EMAIL_SERVER_PORT),
        auth: {
          user: process.env.EMAIL_SERVER_USER,
          pass: process.env.EMAIL_SERVER_PASSWORD,
        },
      },
      from: process.env.EMAIL_FROM,
    })
  );
}

// Username/Password credentials provider (always enabled)
providers.push(
  CredentialsProvider({
    id: "credentials",
    name: "Username or Email",
    credentials: {
      identifier: { label: "Username or Email", type: "text", placeholder: "your@email.com or username" },
      password: { label: "Password", type: "password" },
    },
    async authorize(credentials) {
      if (!credentials?.identifier || !credentials?.password) {
        throw new Error("Please provide username/email and password");
      }

      const { identifier, password } = credentials;
      const loginType = identifyLoginType(identifier);

      // Find user by email or username
      const user = await db.user.findFirst({
        where: loginType === "email" 
          ? { email: identifier.toLowerCase() }
          : { username: identifier.toLowerCase() },
        select: {
          id: true,
          email: true,
          username: true,
          name: true,
          image: true,
          passwordHash: true,
          status: true,
          emailVerifiedAt: true,
        },
      });

      if (!user) {
        throw new Error("Invalid credentials");
      }

      // Check if account can login
      const loginStatus = await canUserLogin(user.id);
      if (!loginStatus.canLogin) {
        throw new Error(loginStatus.reason || "Cannot login at this time");
      }

      // Check lockout status
      const lockoutStatus = await checkLockoutStatus(user.id);
      if (lockoutStatus.isLocked) {
        const minutes = lockoutStatus.lockedUntil 
          ? Math.ceil((lockoutStatus.lockedUntil.getTime() - Date.now()) / 60000)
          : 15;
        throw new Error(`Account locked. Try again in ${minutes} minute(s).`);
      }

      // Check if user has password
      if (!user.passwordHash) {
        throw new Error("Please sign in with Google or email link");
      }

      // Verify password
      const isValidPassword = await verifyPassword(user.passwordHash, password);

      if (!isValidPassword) {
        await recordFailedAttempt(user.id);
        throw new Error("Invalid credentials");
      }

      // Reset failed attempts on successful login
      await resetFailedAttempts(user.id);

      // Log successful login
      await db.governanceAuditLog.create({
        data: {
          userId: user.id,
          eventType: "LOGIN_SUCCESS",
          metadata: { loginType, provider: "credentials" },
          success: true,
        },
      });

      // Return user object
      return {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image,
        username: user.username,
        status: user.status,
        emailVerified: !!user.emailVerifiedAt,
      } as User;
    },
  })
);

// Add demo credentials provider only in development or when explicitly enabled
const isDemoEnabled = process.env.NODE_ENV === "development" || process.env.ENABLE_DEMO_AUTH === "true";

if (isDemoEnabled) {
  providers.push(
    CredentialsProvider({
      id: "demo",
      name: "Demo Account",
      credentials: {
        email: { label: "Email", type: "email" },
      },
      async authorize(credentials) {
        // Only allow specific demo email patterns in non-development
        if (process.env.NODE_ENV !== "development") {
          const allowedDemoEmails = (process.env.ALLOWED_DEMO_EMAILS || "").split(",").map(e => e.trim());
          if (!credentials?.email || !allowedDemoEmails.includes(credentials.email)) {
            return null;
          }
        }

        // For demo purposes, auto-create/login demo user
        if (credentials?.email) {
          // Validate email format
          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
          if (!emailRegex.test(credentials.email)) {
            return null;
          }

          let user = await db.user.findUnique({
            where: { email: credentials.email },
          });

          if (!user) {
            user = await db.user.create({
              data: {
                email: credentials.email,
                name: credentials.email.split("@")[0],
                status: UserStatus.ACTIVE,
                emailVerifiedAt: new Date(),
              },
            });
            // Create default categories for new user
            await createDefaultCategories(user.id);
          }

          // Return user object compatible with NextAuth
          return {
            id: user.id,
            email: user.email,
            name: user.name,
            status: user.status,
            emailVerified: !!user.emailVerifiedAt,
          } as User;
        }
        return null;
      },
    })
  );
}

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(db) as NextAuthOptions["adapter"],
  session: {
    strategy: "jwt",
    // Session expires after 24 hours of inactivity
    maxAge: 24 * 60 * 60, // 24 hours
    // Session is updated every 1 hour if user is active
    updateAge: 60 * 60, // 1 hour
  },
  cookies: {
    sessionToken: {
      name: process.env.NODE_ENV === "production" 
        ? "__Secure-next-auth.session-token" 
        : "next-auth.session-token",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
      },
    },
  },
  pages: {
    signIn: "/auth/signin",
    signOut: "/auth/signout",
    error: "/auth/error",
    verifyRequest: "/auth/verify-request",
  },
  providers,
  callbacks: {
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
        session.user.username = token.username;
        session.user.status = token.status;
        session.user.emailVerified = token.emailVerified;
      }
      return session;
    },
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.username = user.username;
        token.status = user.status;
        // Convert Date to boolean for token
        token.emailVerified = user.emailVerified ? true : false;
      }
      
      // Handle session updates (e.g., after email verification)
      if (trigger === "update" && session) {
        if (session.status) token.status = session.status;
        if (session.emailVerified !== undefined) token.emailVerified = session.emailVerified;
      }
      
      return token;
    },
    async signIn({ user, account }) {
      // For OAuth providers, mark email as verified
      if (account?.provider === "google") {
        const existingUser = await db.user.findUnique({
          where: { email: user.email! },
        });
        
        if (existingUser && !existingUser.emailVerifiedAt) {
          await db.user.update({
            where: { id: existingUser.id },
            data: {
              emailVerifiedAt: new Date(),
              status: UserStatus.ACTIVE,
            },
          });
        }
      }
      return true;
    },
  },
  events: {
    async createUser({ user }) {
      // Create default categories for new users
      await createDefaultCategories(user.id);
      
      // Set user as active if created via OAuth (email already verified)
      await db.user.update({
        where: { id: user.id },
        data: {
          status: UserStatus.ACTIVE,
          emailVerifiedAt: new Date(),
        },
      });
      
      // Log signup event
      await db.governanceAuditLog.create({
        data: {
          userId: user.id,
          eventType: "SIGNUP",
          metadata: { method: "oauth" },
          success: true,
        },
      });
    },
  },
};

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

export async function getCurrentUser() {
  const session = await getServerSession(authOptions);
  return session?.user;
}

export async function requireAuth() {
  const user = await getCurrentUser();
  if (!user?.id) {
    throw new Error("Unauthorized");
  }
  return user;
}

/**
 * Get full user details from database
 */
export async function getUserDetails(userId: string) {
  return db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      username: true,
      name: true,
      image: true,
      mobile: true,
      status: true,
      emailVerifiedAt: true,
      mobileVerifiedAt: true,
      currency: true,
      themeTemplate: true,
      useFiscalYear: true,
      locale: true,
      createdAt: true,
    },
  });
}

/**
 * Check if user has completed verification
 */
export async function isUserVerified(userId: string): Promise<boolean> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { status: true, emailVerifiedAt: true },
  });
  
  return user?.status === UserStatus.ACTIVE && !!user.emailVerifiedAt;
}

/**
 * Get user's current subscription and plan
 */
export async function getUserSubscription(userId: string) {
  const subscription = await db.subscription.findFirst({
    where: {
      userId,
      status: { in: ["ACTIVE", "TRIALING", "PAST_DUE"] },
    },
    include: {
      plan: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });
  
  return subscription;
}

/**
 * Get user's current plan features
 */
export async function getUserPlanFeatures(userId: string) {
  const subscription = await getUserSubscription(userId);
  
  if (!subscription) {
    // Return free plan features
    return {
      planType: "FREE" as const,
      maxExpensesPerMonth: 50,
      maxSchedules: 3,
      aiMessagesPerMonth: 5,
      exportCsv: false,
      exportPdf: false,
      advancedAnalytics: false,
      budgetAlerts: false,
      templates: ["basic"],
      multiUser: false,
      prioritySupport: false,
    };
  }
  
  return {
    planType: subscription.plan.type,
    ...subscription.plan.features as Record<string, unknown>,
  };
}
