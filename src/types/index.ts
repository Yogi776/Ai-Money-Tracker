// Note: NextAuth type extensions are in src/lib/auth.ts to avoid conflicts

// Dashboard types
export interface DashboardSummary {
  totalSpend: number;
  transactionCount: number;
  averageTransaction: number;
  recurringTotal: number;
  nonRecurringTotal: number;
  topCategories: CategorySpend[];
  paymentModeBreakdown: Record<string, number>;
  dailySpend: DailySpend[];
  merchantBreakdown: MerchantSpend[];
  comparisonToPrevious: {
    percentChange: number;
    previousTotal: number;
  };
}

export interface CategorySpend {
  categoryId: string;
  categoryName: string;
  total: number;
  count: number;
  percentage: number;
  color?: string;
}

export interface DailySpend {
  date: string;
  total: number;
  count: number;
}

export interface MerchantSpend {
  merchantName: string;
  total: number;
  count: number;
}

// Expense with relations
export interface ExpenseWithRelations {
  id: string;
  userId: string;
  amount: number;
  currency: string;
  date: Date;
  time?: Date | null;
  categoryId?: string | null;
  merchantId?: string | null;
  merchantName?: string | null;
  description?: string | null;
  notes?: string | null;
  paymentMode: string;
  tags: string[];
  location?: string | null;
  receiptUrl?: string | null;
  isRefund: boolean;
  refundOfId?: string | null;
  isSplit: boolean;
  splitGroupId?: string | null;
  lineageSource: string;
  scheduleId?: string | null;
  chatMessageId?: string | null;
  importBatchId?: string | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
  category?: {
    id: string;
    name: string;
    nameHindi?: string | null;
    icon?: string | null;
    color?: string | null;
  } | null;
  merchant?: {
    id: string;
    name: string;
  } | null;
}

// Schedule types
export interface ScheduleWithRelations {
  id: string;
  userId: string;
  name: string;
  description?: string | null;
  amount: number;
  isEstimate: boolean;
  minAmount?: number | null;
  maxAmount?: number | null;
  categoryId?: string | null;
  merchantName?: string | null;
  paymentMode: string;
  recurrenceType: string;
  dayOfMonth?: number | null;
  intervalDays?: number | null;
  startDate: Date;
  endDate?: Date | null;
  autoSkipIfManual: boolean;
  dedupeWindowDays: number;
  isActive: boolean;
  lastRunDate?: Date | null;
  nextRunDate?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  category?: {
    id: string;
    name: string;
    nameHindi?: string | null;
    icon?: string | null;
    color?: string | null;
  } | null;
}

// Chat types
export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  toolCalls?: ToolCall[];
  toolResults?: ToolResult[];
  hasDraft?: boolean;
  draftAccepted?: boolean | null;
  createdAt: Date;
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface ToolResult {
  toolCallId: string;
  result: unknown;
}

// Theme types
export type ThemeTemplate = "CLASSIC_INDIAN" | "FESTIVE" | "MINIMAL" | "DARK";

export interface ThemeConfig {
  id: ThemeTemplate;
  name: string;
  description: string;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
  };
}

export const THEME_CONFIGS: ThemeConfig[] = [
  {
    id: "CLASSIC_INDIAN",
    name: "Classic Indian",
    description: "Muted earthy tones inspired by traditional Indian aesthetics",
    colors: {
      primary: "#7c3aed",
      secondary: "#0d9488",
      accent: "#f59e0b",
      background: "#fafaf9",
    },
  },
  {
    id: "FESTIVE",
    name: "Festive",
    description: "Warm saffron and gold tones for a celebratory feel",
    colors: {
      primary: "#ea580c",
      secondary: "#dc2626",
      accent: "#fbbf24",
      background: "#fffbeb",
    },
  },
  {
    id: "MINIMAL",
    name: "Minimal",
    description: "Clean and modern design with subtle colors",
    colors: {
      primary: "#18181b",
      secondary: "#71717a",
      accent: "#3b82f6",
      background: "#ffffff",
    },
  },
  {
    id: "DARK",
    name: "Dark",
    description: "Easy on the eyes dark mode",
    colors: {
      primary: "#a78bfa",
      secondary: "#2dd4bf",
      accent: "#fbbf24",
      background: "#18181b",
    },
  },
];

// Indian categories
export const INDIAN_CATEGORIES = [
  { name: "Groceries", nameHindi: "किराना", icon: "ShoppingCart" },
  { name: "Vegetables", nameHindi: "सब्जियां", icon: "Carrot" },
  { name: "Milk & Dairy", nameHindi: "दूध", icon: "Milk" },
  { name: "Fuel", nameHindi: "पेट्रोल", icon: "Fuel" },
  { name: "Metro/Auto/Taxi", nameHindi: "यातायात", icon: "Car" },
  { name: "Electricity", nameHindi: "बिजली", icon: "Zap" },
  { name: "Water", nameHindi: "पानी", icon: "Droplet" },
  { name: "Gas Cylinder", nameHindi: "गैस", icon: "Flame" },
  { name: "Mobile Recharge", nameHindi: "मोबाइल", icon: "Smartphone" },
  { name: "Internet", nameHindi: "इंटरनेट", icon: "Wifi" },
  { name: "OTT/Subscriptions", nameHindi: "सब्सक्रिप्शन", icon: "Tv" },
  { name: "Dining Out", nameHindi: "बाहर खाना", icon: "UtensilsCrossed" },
  { name: "Swiggy/Zomato", nameHindi: "फूड डिलीवरी", icon: "Bike" },
  { name: "Medical", nameHindi: "चिकित्सा", icon: "Stethoscope" },
  { name: "Pharmacy", nameHindi: "दवाई", icon: "Pill" },
  { name: "Tuition/Education", nameHindi: "शिक्षा", icon: "GraduationCap" },
  { name: "School Fees", nameHindi: "स्कूल फीस", icon: "School" },
  { name: "Rent", nameHindi: "किराया", icon: "Home" },
  { name: "EMI", nameHindi: "ईएमआई", icon: "Landmark" },
  { name: "LIC Premium", nameHindi: "एलआईसी", icon: "Shield" },
  { name: "SIP/Mutual Funds", nameHindi: "निवेश", icon: "TrendingUp" },
  { name: "FD/RD", nameHindi: "एफडी/आरडी", icon: "PiggyBank" },
  { name: "Donation", nameHindi: "दान", icon: "Heart" },
  { name: "Festival", nameHindi: "त्योहार", icon: "Sparkles" },
  { name: "Travel", nameHindi: "यात्रा", icon: "Plane" },
  { name: "Clothing", nameHindi: "कपड़े", icon: "Shirt" },
  { name: "Maintenance", nameHindi: "मरम्मत", icon: "Wrench" },
  { name: "Society Charges", nameHindi: "सोसाइटी", icon: "Building2" },
  { name: "Insurance", nameHindi: "बीमा", icon: "ShieldCheck" },
  { name: "Credit Card Bill", nameHindi: "क्रेडिट कार्ड", icon: "CreditCard" },
];

// Payment modes
export const PAYMENT_MODES = [
  { value: "UPI", label: "UPI", icon: "Smartphone" },
  { value: "CASH", label: "Cash", icon: "Banknote" },
  { value: "DEBIT_CARD", label: "Debit Card", icon: "CreditCard" },
  { value: "CREDIT_CARD", label: "Credit Card", icon: "CreditCard" },
  { value: "NET_BANKING", label: "Net Banking", icon: "Landmark" },
  { value: "WALLET", label: "Wallet", icon: "Wallet" },
  { value: "BANK_TRANSFER", label: "Bank Transfer", icon: "ArrowLeftRight" },
  { value: "CHEQUE", label: "Cheque", icon: "FileText" },
];

// Indian merchants
export const INDIAN_MERCHANTS = [
  // Groceries
  "BigBasket",
  "Dmart",
  "Reliance Fresh",
  "More",
  "Spencer's",
  "Star Bazaar",
  "Nature's Basket",
  // Food delivery
  "Swiggy",
  "Zomato",
  "EatSure",
  "Box8",
  // Fuel
  "IndianOil",
  "HP",
  "Bharat Petroleum",
  "Shell",
  // Telecom
  "Airtel",
  "Jio",
  "Vi (Vodafone Idea)",
  "BSNL",
  // E-commerce
  "Amazon",
  "Flipkart",
  "Myntra",
  "Ajio",
  "Nykaa",
  "Meesho",
  // Transport
  "Uber",
  "Ola",
  "Rapido",
  "IRCTC",
  "MakeMyTrip",
  // Pharmacy
  "Apollo Pharmacy",
  "NetMeds",
  "PharmEasy",
  "1mg",
  // Utilities
  "BESCOM",
  "MSEB",
  "TSSPDCL",
  "BWSSB",
  // Entertainment
  "Netflix",
  "Amazon Prime",
  "Disney+ Hotstar",
  "Sony LIV",
  "Zee5",
  "JioCinema",
];
