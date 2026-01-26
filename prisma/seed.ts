import { 
  PrismaClient, 
  PaymentMode, 
  RecurrenceType, 
  LineageSource,
  UserStatus,
  PlanType,
  BillingInterval,
  SubscriptionStatus,
} from "@prisma/client";
import {
  addDays,
  addMonths,
  setDate,
  format,
  isWeekend,
  getMonth,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  subDays,
} from "date-fns";

const prisma = new PrismaClient();

// ============================================================================
// CONSTANTS
// ============================================================================

const INDIAN_CATEGORIES = [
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

const INDIAN_MERCHANTS = {
  groceries: ["BigBasket", "Dmart", "Reliance Fresh", "More", "Spencer's", "Star Bazaar"],
  vegetables: ["Local Sabzi Mandi", "Fresh Express", "Nature's Basket"],
  milk: ["Amul Parlour", "Mother Dairy", "Local Dairy"],
  fuel: ["IndianOil", "HP", "Bharat Petroleum", "Shell"],
  transport: ["Uber", "Ola", "Rapido", "Metro", "Local Auto"],
  electricity: ["BESCOM", "MSEB", "TSSPDCL"],
  mobile: ["Airtel", "Jio", "Vi"],
  internet: ["Airtel Broadband", "JioFiber", "ACT Fibernet"],
  ott: ["Netflix", "Amazon Prime", "Disney+ Hotstar", "Sony LIV", "Zee5", "JioCinema"],
  dining: ["McDonald's", "Domino's", "Pizza Hut", "KFC", "Starbucks", "CCD", "Local Restaurant"],
  delivery: ["Swiggy", "Zomato", "EatSure", "Box8"],
  pharmacy: ["Apollo Pharmacy", "NetMeds", "PharmEasy", "1mg"],
  ecommerce: ["Amazon", "Flipkart", "Myntra", "Ajio", "Nykaa", "Meesho"],
  travel: ["IRCTC", "MakeMyTrip", "Yatra", "Goibibo"],
};

// Payment mode weights (UPI is most common in India)
const PAYMENT_MODE_WEIGHTS: { mode: PaymentMode; weight: number }[] = [
  { mode: "UPI", weight: 50 },
  { mode: "CASH", weight: 20 },
  { mode: "DEBIT_CARD", weight: 10 },
  { mode: "CREDIT_CARD", weight: 15 },
  { mode: "NET_BANKING", weight: 3 },
  { mode: "WALLET", weight: 2 },
];

// ============================================================================
// HELPERS
// ============================================================================

function random(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomFloat(min: number, max: number, decimals: number = 0): number {
  const value = Math.random() * (max - min) + min;
  return Number(value.toFixed(decimals));
}

function randomItem<T>(array: T[]): T {
  return array[Math.floor(Math.random() * array.length)];
}

function weightedRandom<T>(items: { item: T; weight: number }[]): T {
  const totalWeight = items.reduce((sum, i) => sum + i.weight, 0);
  let random = Math.random() * totalWeight;
  for (const { item, weight } of items) {
    if (random < weight) return item;
    random -= weight;
  }
  return items[0].item;
}

function getRandomPaymentMode(): PaymentMode {
  return weightedRandom(PAYMENT_MODE_WEIGHTS.map((p) => ({ item: p.mode, weight: p.weight })));
}

function isSummerMonth(month: number): boolean {
  return month >= 3 && month <= 6; // April to July (0-indexed: 3-6)
}

function isDiwaliSeason(date: Date): boolean {
  const month = getMonth(date);
  const day = date.getDate();
  // Diwali is usually in Oct-Nov
  return (month === 9 && day >= 15) || (month === 10 && day <= 15);
}

function isWeddingSeason(date: Date): boolean {
  const month = getMonth(date);
  // Wedding season: Nov-Feb
  return month === 10 || month === 11 || month === 0 || month === 1;
}

// ============================================================================
// EXPENSE GENERATORS
// ============================================================================

interface ExpenseInput {
  userId: string;
  categoryId: string;
  amount: number;
  date: Date;
  merchantName?: string;
  description?: string;
  paymentMode?: PaymentMode;
  tags?: string[];
  lineageSource?: LineageSource;
  scheduleId?: string;
  isRefund?: boolean;
  refundOfId?: string;
}

function createExpense(input: ExpenseInput) {
  return {
    userId: input.userId,
    categoryId: input.categoryId,
    amount: input.amount,
    date: input.date,
    merchantName: input.merchantName,
    description: input.description,
    paymentMode: input.paymentMode || getRandomPaymentMode(),
    tags: input.tags || [],
    lineageSource: input.lineageSource || "MANUAL",
    scheduleId: input.scheduleId,
    isRefund: input.isRefund || false,
    refundOfId: input.refundOfId,
  };
}

function generateDailySmallSpends(
  userId: string,
  date: Date,
  categories: Map<string, string>
): ExpenseInput[] {
  const expenses: ExpenseInput[] = [];

  // Chai/Coffee (1-3 times per day)
  const coffeeCount = random(1, isWeekend(date) ? 2 : 3);
  for (let i = 0; i < coffeeCount; i++) {
    if (Math.random() < 0.7) { // 70% chance per occurrence
      expenses.push(
        createExpense({
          userId,
          categoryId: categories.get("Dining Out")!,
          amount: random(10, 50),
          date,
          merchantName: randomItem(["Tea Stall", "CCD", "Starbucks", "Local Cafe"]),
          description: "Chai/Coffee",
          tags: ["daily", "beverage"],
        })
      );
    }
  }

  // Snacks (0-2 times per day)
  const snackCount = random(0, 2);
  for (let i = 0; i < snackCount; i++) {
    if (Math.random() < 0.5) {
      expenses.push(
        createExpense({
          userId,
          categoryId: categories.get("Dining Out")!,
          amount: random(20, 120),
          date,
          merchantName: randomItem(["Haldiram's", "Local Canteen", "Street Food", "Bikanervala"]),
          description: "Snacks",
          tags: ["daily", "snacks"],
        })
      );
    }
  }

  // Transport (most weekdays)
  if (!isWeekend(date) && Math.random() < 0.85) {
    const isMetro = Math.random() < 0.4;
    expenses.push(
      createExpense({
        userId,
        categoryId: categories.get("Metro/Auto/Taxi")!,
        amount: isMetro ? random(30, 80) : random(50, 250),
        date,
        merchantName: isMetro ? "Metro" : randomItem(INDIAN_MERCHANTS.transport),
        description: isMetro ? "Metro fare" : "Auto/Taxi fare",
        tags: ["commute"],
      })
    );
  }

  return expenses;
}

function generateWeeklyGroceries(
  userId: string,
  date: Date,
  categories: Map<string, string>
): ExpenseInput[] {
  const expenses: ExpenseInput[] = [];

  // Main grocery shopping
  expenses.push(
    createExpense({
      userId,
      categoryId: categories.get("Groceries")!,
      amount: random(800, 3500),
      date,
      merchantName: randomItem(INDIAN_MERCHANTS.groceries),
      description: "Weekly groceries",
      tags: ["weekly", "essentials"],
      paymentMode: Math.random() < 0.6 ? "UPI" : "CREDIT_CARD",
    })
  );

  // Vegetables (separate trip)
  if (Math.random() < 0.8) {
    expenses.push(
      createExpense({
        userId,
        categoryId: categories.get("Vegetables")!,
        amount: random(200, 800),
        date: addDays(date, random(1, 3)),
        merchantName: randomItem(INDIAN_MERCHANTS.vegetables),
        description: "Fresh vegetables",
        tags: ["weekly", "fresh"],
      })
    );
  }

  // Milk (daily or every 2 days)
  const milkDays = random(3, 5);
  for (let i = 0; i < milkDays; i++) {
    expenses.push(
      createExpense({
        userId,
        categoryId: categories.get("Milk & Dairy")!,
        amount: random(50, 150),
        date: addDays(date, i),
        merchantName: randomItem(INDIAN_MERCHANTS.milk),
        description: "Milk & dairy",
        tags: ["daily", "dairy"],
        paymentMode: Math.random() < 0.5 ? "CASH" : "UPI",
      })
    );
  }

  return expenses;
}

function generateMonthlyBills(
  userId: string,
  monthStart: Date,
  categories: Map<string, string>,
  schedules: Map<string, string>
): ExpenseInput[] {
  const expenses: ExpenseInput[] = [];
  const month = getMonth(monthStart);

  // Electricity (varies by season)
  const baseElectricity = isSummerMonth(month) ? random(2500, 4500) : random(800, 2000);
  expenses.push(
    createExpense({
      userId,
      categoryId: categories.get("Electricity")!,
      amount: baseElectricity,
      date: setDate(monthStart, random(5, 15)),
      merchantName: randomItem(INDIAN_MERCHANTS.electricity),
      description: "Electricity bill",
      tags: ["utility", "monthly"],
      paymentMode: "NET_BANKING",
      lineageSource: "SCHEDULE",
      scheduleId: schedules.get("Electricity"),
    })
  );

  // Water bill (bi-monthly or monthly depending on city)
  if (month % 2 === 0 || Math.random() < 0.5) {
    expenses.push(
      createExpense({
        userId,
        categoryId: categories.get("Water")!,
        amount: random(200, 600),
        date: setDate(monthStart, random(10, 20)),
        merchantName: "Water Board",
        description: "Water bill",
        tags: ["utility", "monthly"],
        paymentMode: "UPI",
      })
    );
  }

  // Gas cylinder (every 1-2 months)
  if (Math.random() < 0.6) {
    expenses.push(
      createExpense({
        userId,
        categoryId: categories.get("Gas Cylinder")!,
        amount: random(900, 1100),
        date: setDate(monthStart, random(1, 28)),
        merchantName: "IndianOil Gas",
        description: "LPG cylinder refill",
        tags: ["utility"],
        paymentMode: "UPI",
      })
    );
  }

  // Mobile recharge (monthly)
  expenses.push(
    createExpense({
      userId,
      categoryId: categories.get("Mobile Recharge")!,
      amount: random(199, 999),
      date: setDate(monthStart, random(1, 5)),
      merchantName: randomItem(INDIAN_MERCHANTS.mobile),
      description: "Mobile recharge",
      tags: ["monthly", "telecom"],
      paymentMode: "UPI",
      lineageSource: "SCHEDULE",
      scheduleId: schedules.get("Mobile"),
    })
  );

  // Internet bill
  expenses.push(
    createExpense({
      userId,
      categoryId: categories.get("Internet")!,
      amount: random(499, 1499),
      date: setDate(monthStart, random(1, 10)),
      merchantName: randomItem(INDIAN_MERCHANTS.internet),
      description: "Internet bill",
      tags: ["monthly", "utility"],
      paymentMode: "UPI",
      lineageSource: "SCHEDULE",
      scheduleId: schedules.get("Internet"),
    })
  );

  // OTT subscriptions
  const ottSubs = random(1, 3);
  for (let i = 0; i < ottSubs; i++) {
    expenses.push(
      createExpense({
        userId,
        categoryId: categories.get("OTT/Subscriptions")!,
        amount: random(99, 499),
        date: setDate(monthStart, random(1, 15)),
        merchantName: randomItem(INDIAN_MERCHANTS.ott),
        description: "OTT subscription",
        tags: ["subscription", "entertainment"],
        paymentMode: "CREDIT_CARD",
      })
    );
  }

  // Society maintenance
  expenses.push(
    createExpense({
      userId,
      categoryId: categories.get("Society Charges")!,
      amount: random(2000, 5000),
      date: setDate(monthStart, random(1, 10)),
      merchantName: "Society Office",
      description: "Society maintenance charges",
      tags: ["monthly", "housing"],
      paymentMode: "BANK_TRANSFER",
    })
  );

  return expenses;
}

function generateRecurringExpenses(
  userId: string,
  monthStart: Date,
  categories: Map<string, string>,
  schedules: Map<string, string>
): ExpenseInput[] {
  const expenses: ExpenseInput[] = [];

  // Rent (5th of month)
  expenses.push(
    createExpense({
      userId,
      categoryId: categories.get("Rent")!,
      amount: random(18000, 35000),
      date: setDate(monthStart, 5),
      merchantName: "Landlord",
      description: "Monthly rent",
      tags: ["fixed", "housing"],
      paymentMode: "BANK_TRANSFER",
      lineageSource: "SCHEDULE",
      scheduleId: schedules.get("Rent"),
    })
  );

  // Home Loan EMI (3rd of month)
  expenses.push(
    createExpense({
      userId,
      categoryId: categories.get("EMI")!,
      amount: random(15000, 25000),
      date: setDate(monthStart, 3),
      merchantName: "HDFC Bank",
      description: "Home loan EMI",
      tags: ["fixed", "loan"],
      paymentMode: "NET_BANKING",
      lineageSource: "SCHEDULE",
      scheduleId: schedules.get("HomeLoanEMI"),
    })
  );

  // SIP (monthly investment)
  expenses.push(
    createExpense({
      userId,
      categoryId: categories.get("SIP/Mutual Funds")!,
      amount: random(5000, 15000),
      date: setDate(monthStart, random(1, 7)),
      merchantName: "Zerodha",
      description: "SIP investment",
      tags: ["investment", "monthly"],
      paymentMode: "NET_BANKING",
      lineageSource: "SCHEDULE",
      scheduleId: schedules.get("SIP"),
    })
  );

  // LIC Premium (quarterly - every 3 months)
  const month = getMonth(monthStart);
  if (month % 3 === 0) {
    expenses.push(
      createExpense({
        userId,
        categoryId: categories.get("LIC Premium")!,
        amount: random(5000, 12000),
        date: setDate(monthStart, 15),
        merchantName: "LIC India",
        description: "LIC premium payment",
        tags: ["insurance", "quarterly"],
        paymentMode: "NET_BANKING",
        lineageSource: "SCHEDULE",
        scheduleId: schedules.get("LIC"),
      })
    );
  }

  return expenses;
}

function generateFoodDelivery(
  userId: string,
  date: Date,
  categories: Map<string, string>
): ExpenseInput[] {
  const expenses: ExpenseInput[] = [];

  // 2-5 food deliveries per week
  const deliveryCount = random(2, 5);
  for (let i = 0; i < deliveryCount; i++) {
    const deliveryDate = addDays(date, random(0, 6));
    const isWeekendOrder = isWeekend(deliveryDate);
    
    expenses.push(
      createExpense({
        userId,
        categoryId: categories.get("Swiggy/Zomato")!,
        amount: isWeekendOrder ? random(400, 1200) : random(150, 500),
        date: deliveryDate,
        merchantName: randomItem(INDIAN_MERCHANTS.delivery),
        description: isWeekendOrder ? "Weekend food order" : "Food delivery",
        tags: ["food", "delivery"],
        paymentMode: Math.random() < 0.7 ? "UPI" : "CREDIT_CARD",
      })
    );
  }

  return expenses;
}

function generateFuelExpenses(
  userId: string,
  monthStart: Date,
  categories: Map<string, string>
): ExpenseInput[] {
  const expenses: ExpenseInput[] = [];

  // 2-4 fuel fills per month
  const fuelCount = random(2, 4);
  for (let i = 0; i < fuelCount; i++) {
    expenses.push(
      createExpense({
        userId,
        categoryId: categories.get("Fuel")!,
        amount: random(1500, 4000),
        date: setDate(monthStart, random(1, 28)),
        merchantName: randomItem(INDIAN_MERCHANTS.fuel),
        description: "Petrol",
        tags: ["vehicle", "fuel"],
        paymentMode: Math.random() < 0.5 ? "CREDIT_CARD" : "UPI",
      })
    );
  }

  return expenses;
}

function generateMedicalExpenses(
  userId: string,
  date: Date,
  categories: Map<string, string>
): ExpenseInput[] {
  const expenses: ExpenseInput[] = [];

  // Random medical events (20% chance per month)
  if (Math.random() < 0.2) {
    const isMajor = Math.random() < 0.2;
    expenses.push(
      createExpense({
        userId,
        categoryId: categories.get("Medical")!,
        amount: isMajor ? random(3000, 10000) : random(500, 2000),
        date,
        merchantName: isMajor ? "Apollo Hospital" : "Local Clinic",
        description: isMajor ? "Medical consultation" : "Doctor visit",
        tags: ["health", isMajor ? "major" : "routine"],
        paymentMode: "CREDIT_CARD",
      })
    );
  }

  // Pharmacy (30% chance per month)
  if (Math.random() < 0.3) {
    expenses.push(
      createExpense({
        userId,
        categoryId: categories.get("Pharmacy")!,
        amount: random(200, 1500),
        date: addDays(date, random(0, 5)),
        merchantName: randomItem(INDIAN_MERCHANTS.pharmacy),
        description: "Medicines",
        tags: ["health", "pharmacy"],
        paymentMode: "UPI",
      })
    );
  }

  return expenses;
}

function generateShoppingExpenses(
  userId: string,
  date: Date,
  categories: Map<string, string>
): ExpenseInput[] {
  const expenses: ExpenseInput[] = [];

  // Online shopping (2-4 times per month)
  const shopCount = random(2, 4);
  for (let i = 0; i < shopCount; i++) {
    const isBigPurchase = Math.random() < 0.2;
    expenses.push(
      createExpense({
        userId,
        categoryId: categories.get("Clothing")!,
        amount: isBigPurchase ? random(2000, 8000) : random(300, 1500),
        date: addDays(date, random(0, 25)),
        merchantName: randomItem(INDIAN_MERCHANTS.ecommerce),
        description: "Online shopping",
        tags: ["shopping", "online"],
        paymentMode: "CREDIT_CARD",
      })
    );
  }

  return expenses;
}

function generateFestivalExpenses(
  userId: string,
  date: Date,
  categories: Map<string, string>
): ExpenseInput[] {
  const expenses: ExpenseInput[] = [];

  if (isDiwaliSeason(date)) {
    // Diwali shopping spree
    const diwaliExpenses = [
      { desc: "Diwali decorations", min: 500, max: 3000 },
      { desc: "Diwali sweets & gifts", min: 2000, max: 8000 },
      { desc: "Diwali crackers", min: 1000, max: 5000 },
      { desc: "Diwali puja items", min: 500, max: 2000 },
      { desc: "New clothes for Diwali", min: 3000, max: 15000 },
    ];

    for (const exp of diwaliExpenses) {
      if (Math.random() < 0.8) {
        expenses.push(
          createExpense({
            userId,
            categoryId: categories.get("Festival")!,
            amount: random(exp.min, exp.max),
            date: addDays(date, random(-10, 5)),
            merchantName: randomItem([...INDIAN_MERCHANTS.ecommerce, "Local Market"]),
            description: exp.desc,
            tags: ["diwali", "festival"],
            paymentMode: Math.random() < 0.6 ? "CREDIT_CARD" : "UPI",
          })
        );
      }
    }
  }

  // Raksha Bandhan (August)
  if (getMonth(date) === 7 && date.getDate() >= 10 && date.getDate() <= 20) {
    expenses.push(
      createExpense({
        userId,
        categoryId: categories.get("Festival")!,
        amount: random(500, 3000),
        date,
        merchantName: "Gift Shop",
        description: "Raksha Bandhan gifts",
        tags: ["rakhi", "festival"],
        paymentMode: "UPI",
      })
    );
  }

  return expenses;
}

function generateTravelExpenses(
  userId: string,
  monthStart: Date,
  categories: Map<string, string>
): ExpenseInput[] {
  const expenses: ExpenseInput[] = [];

  // 1-2 trips per year
  const month = getMonth(monthStart);
  const isTravelMonth = (month === 4 || month === 10); // May or November

  if (isTravelMonth && Math.random() < 0.7) {
    const isLongTrip = Math.random() < 0.4;
    const tripCost = isLongTrip ? random(30000, 60000) : random(8000, 25000);

    expenses.push(
      createExpense({
        userId,
        categoryId: categories.get("Travel")!,
        amount: tripCost * 0.4, // Train/flight
        date: setDate(monthStart, random(1, 15)),
        merchantName: randomItem(INDIAN_MERCHANTS.travel),
        description: isLongTrip ? "Flight tickets" : "Train tickets",
        tags: ["travel", "vacation"],
        paymentMode: "CREDIT_CARD",
      })
    );

    expenses.push(
      createExpense({
        userId,
        categoryId: categories.get("Travel")!,
        amount: tripCost * 0.4, // Hotel
        date: setDate(monthStart, random(1, 15)),
        merchantName: Math.random() > 0.5 ? "OYO" : "Taj Hotels",
        description: "Hotel booking",
        tags: ["travel", "accommodation"],
        paymentMode: "CREDIT_CARD",
      })
    );

    expenses.push(
      createExpense({
        userId,
        categoryId: categories.get("Travel")!,
        amount: tripCost * 0.2, // Misc
        date: setDate(monthStart, random(16, 25)),
        merchantName: "Travel expenses",
        description: "Travel miscellaneous",
        tags: ["travel", "misc"],
        paymentMode: "CASH",
      })
    );
  }

  return expenses;
}

function generateWeddingExpenses(
  userId: string,
  date: Date,
  categories: Map<string, string>
): ExpenseInput[] {
  const expenses: ExpenseInput[] = [];

  if (isWeddingSeason(date) && Math.random() < 0.15) {
    // Wedding attendance expenses
    expenses.push(
      createExpense({
        userId,
        categoryId: categories.get("Festival")!,
        amount: random(5000, 25000),
        date,
        merchantName: "Wedding gift",
        description: "Wedding gift/shagun",
        tags: ["wedding", "gift"],
        paymentMode: "CASH",
      })
    );

    // Wedding outfit
    if (Math.random() < 0.5) {
      expenses.push(
        createExpense({
          userId,
          categoryId: categories.get("Clothing")!,
          amount: random(3000, 15000),
          date: addDays(date, random(-10, -1)),
          merchantName: randomItem(INDIAN_MERCHANTS.ecommerce),
          description: "Wedding outfit",
          tags: ["wedding", "clothing"],
          paymentMode: "CREDIT_CARD",
        })
      );
    }
  }

  return expenses;
}

function generateEdgeCases(
  userId: string,
  allExpenses: ExpenseInput[],
  categories: Map<string, string>
): ExpenseInput[] {
  const additionalExpenses: ExpenseInput[] = [];

  // 1. Duplicate transactions (same amount, date, merchant) - rare
  if (allExpenses.length > 0 && Math.random() < 0.02) {
    const duplicate = { ...allExpenses[random(0, allExpenses.length - 1)] };
    duplicate.description = duplicate.description + " (duplicate)";
    additionalExpenses.push(duplicate);
  }

  // 2. Refund/negative expense
  if (allExpenses.length > 0 && Math.random() < 0.05) {
    const originalExpense = allExpenses.find(e => e.amount > 1000 && !e.isRefund);
    if (originalExpense) {
      additionalExpenses.push(
        createExpense({
          userId,
          categoryId: originalExpense.categoryId,
          amount: -originalExpense.amount * (Math.random() < 0.5 ? 1 : 0.5),
          date: addDays(originalExpense.date, random(3, 15)),
          merchantName: originalExpense.merchantName,
          description: `Refund: ${originalExpense.description}`,
          tags: ["refund"],
          isRefund: true,
        })
      );
    }
  }

  // 3. Very large one-time expense (gadget, wedding, etc.)
  if (Math.random() < 0.02) {
    const largeExpenses = [
      { desc: "New smartphone", amount: random(15000, 80000), cat: "Uncategorized" },
      { desc: "Laptop purchase", amount: random(40000, 150000), cat: "Uncategorized" },
      { desc: "Wedding expense", amount: random(50000, 150000), cat: "Festival" },
      { desc: "Home appliance", amount: random(10000, 50000), cat: "Maintenance" },
    ];
    const largeExp = randomItem(largeExpenses);
    additionalExpenses.push(
      createExpense({
        userId,
        categoryId: categories.get(largeExp.cat)!,
        amount: largeExp.amount,
        date: new Date(2024, random(0, 23), random(1, 28)),
        merchantName: randomItem(INDIAN_MERCHANTS.ecommerce),
        description: largeExp.desc,
        tags: ["large-purchase"],
        paymentMode: "CREDIT_CARD",
      })
    );
  }

  // 4. Cash withdrawal (not expense, but recorded)
  if (Math.random() < 0.1) {
    additionalExpenses.push(
      createExpense({
        userId,
        categoryId: categories.get("Cash Withdrawal")!,
        amount: random(2000, 10000),
        date: new Date(2024, random(0, 23), random(1, 28)),
        merchantName: "ATM",
        description: "ATM cash withdrawal",
        tags: ["cash", "atm"],
        paymentMode: "DEBIT_CARD",
      })
    );
  }

  // 5. Uncategorized expense
  if (Math.random() < 0.05) {
    additionalExpenses.push(
      createExpense({
        userId,
        categoryId: categories.get("Uncategorized")!,
        amount: random(100, 2000),
        date: new Date(2024, random(0, 23), random(1, 28)),
        description: "Miscellaneous expense",
        tags: [],
      })
    );
  }

  return additionalExpenses;
}

// ============================================================================
// MAIN SEED FUNCTION
// ============================================================================

async function main() {
  console.log("🌱 Starting seed...");

  // Clean up existing data
  console.log("🧹 Cleaning up existing data...");
  await prisma.expense.deleteMany();
  await prisma.recurringSchedule.deleteMany();
  await prisma.budget.deleteMany();
  await prisma.chatMessage.deleteMany();
  await prisma.chatSession.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.monthlyRollup.deleteMany();
  await prisma.category.deleteMany();
  await prisma.merchant.deleteMany();

  // Create test user (or get existing)
  console.log("👤 Creating test user...");
  let user = await prisma.user.findFirst({
    where: { email: "demo@aimoneytracker.com" },
  });

  if (!user) {
    user = await prisma.user.create({
      data: {
        email: "demo@aimoneytracker.com",
        name: "Demo User",
        emailVerified: new Date(),
      },
    });
  }

  // Create categories
  console.log("📁 Creating categories...");
  const categoryMap = new Map<string, string>();
  for (const cat of INDIAN_CATEGORIES) {
    const created = await prisma.category.create({
      data: {
        userId: user.id,
        name: cat.name,
        nameHindi: cat.nameHindi,
        icon: cat.icon,
        color: cat.color,
        isSystem: false,
      },
    });
    categoryMap.set(cat.name, created.id);
  }

  // Create recurring schedules
  console.log("📅 Creating recurring schedules...");
  const scheduleMap = new Map<string, string>();

  const scheduleData = [
    {
      key: "Rent",
      name: "Monthly Rent",
      amount: 25000,
      categoryName: "Rent",
      recurrenceType: "MONTHLY_DATE" as RecurrenceType,
      dayOfMonth: 5,
    },
    {
      key: "HomeLoanEMI",
      name: "Home Loan EMI",
      amount: 22000,
      categoryName: "EMI",
      recurrenceType: "MONTHLY_DATE" as RecurrenceType,
      dayOfMonth: 3,
      merchantName: "HDFC Bank",
    },
    {
      key: "LIC",
      name: "LIC Premium",
      amount: 8000,
      categoryName: "LIC Premium",
      recurrenceType: "QUARTERLY" as RecurrenceType,
      merchantName: "LIC India",
    },
    {
      key: "Internet",
      name: "Internet Bill",
      amount: 999,
      categoryName: "Internet",
      recurrenceType: "MONTHLY_DATE" as RecurrenceType,
      dayOfMonth: 7,
      merchantName: "Airtel Broadband",
    },
    {
      key: "Mobile",
      name: "Mobile Recharge",
      amount: 599,
      categoryName: "Mobile Recharge",
      recurrenceType: "EVERY_N_DAYS" as RecurrenceType,
      intervalDays: 28,
      merchantName: "Jio",
    },
    {
      key: "SIP",
      name: "Monthly SIP",
      amount: 10000,
      categoryName: "SIP/Mutual Funds",
      recurrenceType: "MONTHLY_DATE" as RecurrenceType,
      dayOfMonth: 5,
      merchantName: "Zerodha",
    },
    {
      key: "Electricity",
      name: "Electricity Bill",
      amount: 2000,
      categoryName: "Electricity",
      recurrenceType: "MONTHLY_DATE" as RecurrenceType,
      dayOfMonth: 10,
      isEstimate: true,
      merchantName: "BESCOM",
    },
  ];

  for (const sched of scheduleData) {
    const created = await prisma.recurringSchedule.create({
      data: {
        userId: user.id,
        name: sched.name,
        amount: sched.amount,
        categoryId: categoryMap.get(sched.categoryName),
        merchantName: sched.merchantName,
        recurrenceType: sched.recurrenceType,
        dayOfMonth: sched.dayOfMonth,
        intervalDays: sched.intervalDays,
        startDate: new Date("2024-01-01"),
        isActive: true,
        isEstimate: sched.isEstimate || false,
        paymentMode: "NET_BANKING",
      },
    });
    scheduleMap.set(sched.key, created.id);
  }

  // Generate 2+ years of expenses (Jan 2024 - Jan 2026)
  console.log("💰 Generating 2+ years of expenses...");
  const allExpenses: ExpenseInput[] = [];

  const startDate = new Date("2024-01-01");
  const endDate = new Date("2026-01-31"); // Extended to include Jan 2026

  let currentDate = startDate;
  while (currentDate <= endDate) {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });

    console.log(`  📆 Generating expenses for ${format(monthStart, "MMMM yyyy")}...`);

    // Generate monthly recurring expenses
    allExpenses.push(...generateRecurringExpenses(user.id, monthStart, categoryMap, scheduleMap));
    allExpenses.push(...generateMonthlyBills(user.id, monthStart, categoryMap, scheduleMap));
    allExpenses.push(...generateFuelExpenses(user.id, monthStart, categoryMap));
    allExpenses.push(...generateMedicalExpenses(user.id, setDate(monthStart, random(1, 28)), categoryMap));
    allExpenses.push(...generateShoppingExpenses(user.id, monthStart, categoryMap));
    allExpenses.push(...generateTravelExpenses(user.id, monthStart, categoryMap));

    // Generate weekly expenses
    for (let week = 0; week < 4; week++) {
      const weekStart = addDays(monthStart, week * 7);
      allExpenses.push(...generateWeeklyGroceries(user.id, weekStart, categoryMap));
      allExpenses.push(...generateFoodDelivery(user.id, weekStart, categoryMap));
    }

    // Generate daily expenses
    for (const day of daysInMonth) {
      allExpenses.push(...generateDailySmallSpends(user.id, day, categoryMap));
      allExpenses.push(...generateFestivalExpenses(user.id, day, categoryMap));
      allExpenses.push(...generateWeddingExpenses(user.id, day, categoryMap));
    }

    currentDate = addMonths(currentDate, 1);
  }

  // Add edge cases
  console.log("🔧 Adding edge case expenses...");
  allExpenses.push(...generateEdgeCases(user.id, allExpenses, categoryMap));

  // Insert all expenses
  console.log(`📊 Inserting ${allExpenses.length} expenses...`);
  
  // Batch insert for performance
  const batchSize = 500;
  for (let i = 0; i < allExpenses.length; i += batchSize) {
    const batch = allExpenses.slice(i, i + batchSize);
    await prisma.expense.createMany({
      data: batch.map((exp) => ({
        userId: exp.userId,
        categoryId: exp.categoryId,
        amount: exp.amount,
        date: exp.date,
        merchantName: exp.merchantName,
        description: exp.description,
        paymentMode: exp.paymentMode,
        tags: exp.tags,
        lineageSource: exp.lineageSource,
        scheduleId: exp.scheduleId,
        isRefund: exp.isRefund,
      })),
    });
    console.log(`  ✓ Inserted ${Math.min(i + batchSize, allExpenses.length)} / ${allExpenses.length}`);
  }

  // Create some budgets
  console.log("📈 Creating budgets...");
  const currentYear = new Date().getFullYear();
  for (let month = 1; month <= 12; month++) {
    await prisma.budget.create({
      data: {
        userId: user.id,
        year: currentYear,
        month,
        totalBudget: random(80000, 120000),
        alertAt80: true,
        alertAt100: true,
      },
    });
  }

  // Summary
  const expenseCount = await prisma.expense.count({ where: { userId: user.id } });
  const scheduleCount = await prisma.recurringSchedule.count({ where: { userId: user.id } });
  const categoryCount = await prisma.category.count({ where: { userId: user.id } });

  console.log("\n✅ Demo user seed completed!");
  console.log(`   👤 User: ${user.email}`);
  console.log(`   📁 Categories: ${categoryCount}`);
  console.log(`   📅 Schedules: ${scheduleCount}`);
  console.log(`   💰 Expenses: ${expenseCount}`);

  // ========================================================================
  // PLANS & SUBSCRIPTIONS SEED
  // ========================================================================
  await seedPlansAndTestUsers();

  console.log(`\n🔑 Login with: demo@aimoneytracker.com (magic link or demo mode)`);
}

/**
 * Seed subscription plans and test users with different states
 */
async function seedPlansAndTestUsers() {
  console.log("\n💳 Creating subscription plans...");

  // Clean up existing plan data
  await prisma.payment.deleteMany();
  await prisma.subscription.deleteMany();
  await prisma.featureUsage.deleteMany();
  await prisma.governanceAuditLog.deleteMany();
  await prisma.plan.deleteMany();

  // Create plans
  const plans = await Promise.all([
    prisma.plan.create({
      data: {
        name: "FREE",
        displayName: "Free",
        description: "Perfect for getting started with expense tracking",
        type: PlanType.FREE,
        priceMonthly: 0,
        priceQuarterly: 0,
        priceYearly: 0,
        features: {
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
        },
        isActive: true,
        sortOrder: 0,
      },
    }),
    prisma.plan.create({
      data: {
        name: "BASIC",
        displayName: "Basic",
        description: "Everything you need for personal expense tracking",
        type: PlanType.BASIC,
        priceMonthly: 9900,
        priceQuarterly: 26700,
        priceYearly: 95000,
        features: {
          maxExpensesPerMonth: -1,
          maxSchedules: 10,
          aiMessagesPerMonth: 50,
          exportCsv: true,
          exportPdf: false,
          advancedAnalytics: false,
          budgetAlerts: true,
          templates: ["basic", "indian"],
          multiUser: false,
          prioritySupport: false,
        },
        isActive: true,
        sortOrder: 1,
      },
    }),
    prisma.plan.create({
      data: {
        name: "PRO",
        displayName: "Pro",
        description: "Advanced features for power users",
        type: PlanType.PRO,
        priceMonthly: 19900,
        priceQuarterly: 53700,
        priceYearly: 191000,
        features: {
          maxExpensesPerMonth: -1,
          maxSchedules: -1,
          aiMessagesPerMonth: 300,
          exportCsv: true,
          exportPdf: true,
          advancedAnalytics: true,
          budgetAlerts: true,
          templates: ["basic", "indian", "professional"],
          multiUser: false,
          prioritySupport: true,
        },
        isActive: true,
        sortOrder: 2,
      },
    }),
    prisma.plan.create({
      data: {
        name: "FAMILY",
        displayName: "Family",
        description: "Share expense tracking with your family",
        type: PlanType.FAMILY,
        priceMonthly: 29900,
        priceQuarterly: 80700,
        priceYearly: 287000,
        features: {
          maxExpensesPerMonth: -1,
          maxSchedules: -1,
          aiMessagesPerMonth: 500,
          exportCsv: true,
          exportPdf: true,
          advancedAnalytics: true,
          budgetAlerts: true,
          templates: ["basic", "indian", "professional", "family"],
          multiUser: true,
          prioritySupport: true,
        },
        isActive: true,
        sortOrder: 3,
      },
    }),
  ]);

  const [freePlan, basicPlan, proPlan] = plans;
  console.log(`   ✓ Created ${plans.length} plans`);

  // Create test users with different states
  console.log("\n👥 Creating test users with different subscription states...");

  const testUsers = [
    {
      email: "free@test.aimoneytracker.com",
      username: "freeuser",
      name: "Free User",
      status: UserStatus.ACTIVE,
      planType: PlanType.FREE,
      subscriptionStatus: null,
    },
    {
      email: "basic@test.aimoneytracker.com",
      username: "basicuser",
      name: "Basic User",
      status: UserStatus.ACTIVE,
      planType: PlanType.BASIC,
      subscriptionStatus: SubscriptionStatus.ACTIVE,
    },
    {
      email: "pro@test.aimoneytracker.com",
      username: "prouser",
      name: "Pro User",
      status: UserStatus.ACTIVE,
      planType: PlanType.PRO,
      subscriptionStatus: SubscriptionStatus.ACTIVE,
    },
    {
      email: "trial@test.aimoneytracker.com",
      username: "trialuser",
      name: "Trial User",
      status: UserStatus.ACTIVE,
      planType: PlanType.BASIC,
      subscriptionStatus: SubscriptionStatus.TRIALING,
    },
    {
      email: "expired@test.aimoneytracker.com",
      username: "expireduser",
      name: "Expired User",
      status: UserStatus.ACTIVE,
      planType: PlanType.BASIC,
      subscriptionStatus: SubscriptionStatus.EXPIRED,
    },
    {
      email: "pastdue@test.aimoneytracker.com",
      username: "pastdueuser",
      name: "Past Due User",
      status: UserStatus.ACTIVE,
      planType: PlanType.PRO,
      subscriptionStatus: SubscriptionStatus.PAST_DUE,
    },
    {
      email: "locked@test.aimoneytracker.com",
      username: "lockeduser",
      name: "Locked User",
      status: UserStatus.LOCKED,
      planType: PlanType.FREE,
      subscriptionStatus: null,
      lockedUntil: addDays(new Date(), 1),
      failedLoginCount: 10,
    },
    {
      email: "pending@test.aimoneytracker.com",
      username: "pendinguser",
      name: "Pending Verification User",
      status: UserStatus.PENDING_VERIFICATION,
      planType: PlanType.FREE,
      subscriptionStatus: null,
      emailVerifiedAt: null,
    },
  ];

  for (const testUserData of testUsers) {
    // Delete existing test user if exists
    await prisma.user.deleteMany({
      where: { 
        OR: [
          { email: testUserData.email },
          { username: testUserData.username },
        ]
      },
    });

    // Create test user
    const testUser = await prisma.user.create({
      data: {
        email: testUserData.email,
        username: testUserData.username,
        name: testUserData.name,
        status: testUserData.status,
        emailVerifiedAt: testUserData.emailVerifiedAt === null ? null : new Date(),
        lockedUntil: testUserData.lockedUntil,
        failedLoginCount: testUserData.failedLoginCount || 0,
        // No password hash - these are test users for OAuth or demo
      },
    });

    // Create subscription if user has one
    if (testUserData.subscriptionStatus) {
      const plan = testUserData.planType === PlanType.BASIC 
        ? basicPlan 
        : testUserData.planType === PlanType.PRO 
          ? proPlan 
          : freePlan;

      const now = new Date();
      let currentPeriodEnd: Date;
      let trialEndsAt: Date | null = null;
      let endedAt: Date | null = null;
      let gracePeriodEndsAt: Date | null = null;

      switch (testUserData.subscriptionStatus) {
        case SubscriptionStatus.ACTIVE:
          currentPeriodEnd = addDays(now, 30);
          break;
        case SubscriptionStatus.TRIALING:
          currentPeriodEnd = addDays(now, 7);
          trialEndsAt = addDays(now, 7);
          break;
        case SubscriptionStatus.EXPIRED:
          currentPeriodEnd = subDays(now, 5);
          endedAt = subDays(now, 5);
          break;
        case SubscriptionStatus.PAST_DUE:
          currentPeriodEnd = subDays(now, 2);
          gracePeriodEndsAt = addDays(now, 5);
          break;
        default:
          currentPeriodEnd = addDays(now, 30);
      }

      await prisma.subscription.create({
        data: {
          userId: testUser.id,
          planId: plan.id,
          status: testUserData.subscriptionStatus,
          billingInterval: BillingInterval.MONTHLY,
          currentPeriodStart: subDays(now, 30),
          currentPeriodEnd,
          trialEndsAt,
          endedAt,
          gracePeriodEndsAt,
          gateway: "RAZORPAY",
        },
      });
    }

    // Create feature usage for this month
    const monthKey = format(new Date(), "yyyy-MM");
    await prisma.featureUsage.create({
      data: {
        userId: testUser.id,
        monthKey,
        aiMessagesUsed: random(0, 20),
        expensesCreated: random(0, 100),
        schedulesActive: random(0, 5),
        exportsCount: random(0, 3),
      },
    });

    console.log(`   ✓ Created test user: ${testUserData.email} (${testUserData.status}, ${testUserData.planType})`);
  }

  // Create governance audit logs for demo
  console.log("\n📝 Creating sample governance audit logs...");
  const demoUser = await prisma.user.findFirst({
    where: { email: "demo@aimoneytracker.com" },
  });

  if (demoUser) {
    const auditEvents = [
      { eventType: "SIGNUP", metadata: { method: "oauth" } },
      { eventType: "LOGIN_SUCCESS", metadata: { loginType: "demo" } },
      { eventType: "PAYMENT_SUCCESS", metadata: { amount: 9900, planType: "BASIC" } },
    ] as const;

    for (const event of auditEvents) {
      await prisma.governanceAuditLog.create({
        data: {
          userId: demoUser.id,
          eventType: event.eventType,
          metadata: event.metadata,
          success: true,
          createdAt: subDays(new Date(), random(1, 30)),
        },
      });
    }
    console.log(`   ✓ Created ${auditEvents.length} audit log entries`);
  }

  console.log("\n✅ Plans and test users seeded successfully!");
  console.log("\n📋 Test Users Summary:");
  console.log("   free@test.aimoneytracker.com - Free tier, active");
  console.log("   basic@test.aimoneytracker.com - Basic plan, active subscription");
  console.log("   pro@test.aimoneytracker.com - Pro plan, active subscription");
  console.log("   trial@test.aimoneytracker.com - Basic plan, in trial");
  console.log("   expired@test.aimoneytracker.com - Basic plan, expired");
  console.log("   pastdue@test.aimoneytracker.com - Pro plan, past due");
  console.log("   locked@test.aimoneytracker.com - Locked account");
  console.log("   pending@test.aimoneytracker.com - Pending email verification");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
