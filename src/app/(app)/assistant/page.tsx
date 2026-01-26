"use client";

import { useState, useRef, useEffect, useMemo, useCallback, memo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { formatINR } from "@/lib/utils";
import {
  Bot,
  Send,
  Loader2,
  User,
  Sparkles,
  TrendingUp,
  AlertTriangle,
  PiggyBank,
  Receipt,
  Repeat,
  BarChart3,
  ArrowRight,
  Lightbulb,
  MessageSquare,
  Clock,
  Target,
  ShoppingCart,
  HelpCircle,
  ChevronRight,
  Zap,
  RefreshCw,
  CheckCircle2,
  Info,
  ArrowUpRight,
  Calendar,
  FileText,
  Table2,
  History,
  Trash2,
  Settings2,
  ChevronDown,
  Brain,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

// ============================================================================
// TYPES
// ============================================================================

interface ToolResult {
  data?: Record<string, unknown>;
  explanation?: string;
}

interface ToolCall {
  name: string;
  result: ToolResult;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolCalls?: ToolCall[];
  hasDraft?: boolean;
  createdAt: Date;
}

interface ChatSession {
  id: string;
  title: string;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

interface AIModel {
  id: string;
  name: string;
  description: string;
}

// Available AI Models
const AI_MODELS: AIModel[] = [
  {
    id: "gpt-4-turbo-preview",
    name: "GPT-4 Turbo",
    description: "Most capable, best for complex analysis",
  },
  {
    id: "gpt-4o",
    name: "GPT-4o",
    description: "Fast and intelligent",
  },
  {
    id: "gpt-4o-mini",
    name: "GPT-4o Mini",
    description: "Fastest, good for simple queries",
  },
  {
    id: "gpt-3.5-turbo",
    name: "GPT-3.5 Turbo",
    description: "Cost-effective",
  },
];

// ============================================================================
// CONSTANTS (outside component to prevent re-creation)
// ============================================================================

const CHART_COLORS = [
  "#8b5cf6", "#06b6d4", "#22c55e", "#f97316", 
  "#ec4899", "#eab308", "#3b82f6", "#ef4444"
] as const;

const QUESTION_CATEGORIES = [
  {
    title: "Spending Analysis",
    icon: BarChart3,
    color: "text-purple-500",
    bgColor: "bg-purple-500/10",
    questions: [
      "How much did I spend this month?",
      "What are my top spending categories?",
      "Compare my spending with last month",
    ],
  },
  {
    title: "Recurring & Bills",
    icon: Repeat,
    color: "text-blue-500",
    bgColor: "bg-blue-500/10",
    questions: [
      "What are my upcoming recurring expenses?",
      "How much do I pay in EMIs every month?",
      "List all my subscriptions",
    ],
  },
  {
    title: "Insights & Anomalies",
    icon: AlertTriangle,
    color: "text-amber-500",
    bgColor: "bg-amber-500/10",
    questions: [
      "Show any unusual spending patterns",
      "Where am I overspending?",
      "Find my largest transactions this month",
    ],
  },
  {
    title: "Budgeting & Planning",
    icon: PiggyBank,
    color: "text-green-500",
    bgColor: "bg-green-500/10",
    questions: [
      "Suggest a budget for next month",
      "How can I reduce my expenses?",
      "Predict my spending for next month",
    ],
  },
] as const;

const FOLLOW_UP_QUESTIONS: Readonly<Record<string, readonly string[]>> = {
  getSpendSummary: [
    "Break this down by category",
    "How does this compare to last month?",
    "What are my biggest expenses?",
    "Show my daily spending pattern",
  ],
  getTopCategories: [
    "Why is {category} so high?",
    "Show me all {category} transactions",
    "How can I reduce {category} spending?",
    "Compare categories with last month",
  ],
  getRecurringUpcoming: [
    "What's the total of all recurring expenses?",
    "When is my next EMI due?",
    "Show me subscription details",
    "How much do I pay in bills yearly?",
  ],
  detectAnomalies: [
    "Show details of unusual transactions",
    "How can I avoid this in future?",
    "Compare with similar past expenses",
    "Set an alert for high spending",
  ],
  predictNextMonth: [
    "How can I reduce this prediction?",
    "What fixed costs can't I change?",
    "Suggest areas to cut back",
    "Create a budget based on this",
  ],
  createBudgetDraft: [
    "Adjust the budget amounts",
    "Compare with my actual spending",
    "Set alerts when I exceed budget",
    "Make this budget recurring",
  ],
  createExpenseDraft: [
    "Change the category",
    "Add a note to this expense",
    "Mark as recurring",
    "Cancel this draft",
  ],
  // New tool follow-ups
  getBudgetVsActual: [
    "Which categories are over budget?",
    "How can I stay within budget?",
    "Suggest a better budget allocation",
    "Show spending trends by category",
  ],
  getBudgetAlerts: [
    "How much can I still spend?",
    "What should I cut back on?",
    "Set stricter budget limits",
    "Compare with last month's budget",
  ],
  suggestBudget: [
    "Apply this budget",
    "Adjust the amounts",
    "Increase savings target",
    "Show spending history used",
  ],
  compareSpending: [
    "What changed the most?",
    "Show category comparison",
    "Why did spending increase?",
    "Compare with another month",
  ],
  getSpendingTrends: [
    "Which month had highest spending?",
    "Show category trends",
    "Predict next month",
    "What's driving the trend?",
  ],
  getPaymentModeAnalysis: [
    "Show UPI transactions",
    "Credit card spending details",
    "Which payment method is cheapest?",
    "Compare payment modes over time",
  ],
  getMerchantAnalysis: [
    "Show transactions at top merchant",
    "Reduce spending at frequent shops",
    "Find subscription merchants",
    "Compare merchant spending trends",
  ],
  searchExpenses: [
    "Search for more expenses",
    "Show details of first result",
    "Export these expenses",
    "Categorize these expenses",
  ],
  getFiscalYearAnalysis: [
    "Compare with previous fiscal year",
    "Show quarterly breakdown",
    "Tax-deductible expenses",
    "Investment summary for FY",
  ],
  getEMISummary: [
    "When will my EMIs end?",
    "Total EMI paid this year",
    "Can I prepay any EMI?",
    "Compare EMI vs rental cost",
  ],
  getInvestmentSummary: [
    "Increase SIP amounts",
    "Compare with expenses",
    "Suggest investment allocation",
    "Show investment trends",
  ],
  detectRecurringPatterns: [
    "Create recurring schedule for these",
    "Show pattern details",
    "Which patterns should I automate?",
    "Compare with existing schedules",
  ],
  findDuplicates: [
    "Show duplicate details",
    "Delete duplicate expenses",
    "Why are these duplicates?",
    "Prevent future duplicates",
  ],
  suggestCategories: [
    "Apply all suggestions",
    "Show uncategorized expenses",
    "Create new category",
    "Manually categorize expenses",
  ],
  getSavingsInsights: [
    "Create a savings plan",
    "Show detailed recommendations",
    "Set savings goal",
    "Compare with last month's savings",
  ],
  getSpendingStreak: [
    "How to improve my streak?",
    "Adjust daily limit",
    "Show streak history",
    "Set spending challenges",
  ],
  getRefundSummary: [
    "Show pending refunds",
    "Track refund from specific merchant",
    "Net spending after refunds",
    "Compare refunds over time",
  ],
} as const;

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

function getSmartFollowUps(messages: Message[]): string[] {
  if (messages.length === 0) return [];
  
  // Find last assistant message without reversing array
  let lastAssistantMessage: Message | undefined;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === "assistant") {
      lastAssistantMessage = messages[i];
      break;
    }
  }
  
  if (!lastAssistantMessage?.toolCalls?.length) return [];

  const lastToolCall = lastAssistantMessage.toolCalls[lastAssistantMessage.toolCalls.length - 1];
  const toolName = lastToolCall.name;
  const baseQuestions = FOLLOW_UP_QUESTIONS[toolName];
  
  if (!baseQuestions) return [];
  
  const data = lastToolCall.result.data as Record<string, unknown> | undefined;
  if (!data) return baseQuestions.slice(0, 4) as string[];

  // Personalize questions based on tool data
  if (toolName === "getTopCategories" && data.categories) {
    const categories = data.categories as Array<{ name: string }>;
    const topCategory = categories[0]?.name || "Food";
    return baseQuestions
      .slice(0, 4)
      .map((q) => q.replace("{category}", topCategory));
  }

  return baseQuestions.slice(0, 4) as string[];
}

// Regex patterns compiled once
const BOLD_RUPEE_REGEX = /\*\*([^*]+)\*\*|₹[\d,]+(?:\.\d{2})?/g;
const NUMBERED_BOLD_REGEX = /^(\d+)\.\s+\*\*([^*]+)\*\*:?\s*(.*)/;
const SIMPLE_NUMBERED_REGEX = /^(\d+)\.\s+(.+)/;
const BULLET_REGEX = /^[\s-•]+/;

function renderInlineFormatting(text: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match;
  
  // Reset regex state
  BOLD_RUPEE_REGEX.lastIndex = 0;
  
  while ((match = BOLD_RUPEE_REGEX.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    
    if (match[0].startsWith("**")) {
      parts.push(
        <strong key={match.index} className="font-semibold text-foreground">
          {match[1]}
        </strong>
      );
    } else {
      parts.push(
        <span key={match.index} className="font-semibold text-primary">
          {match[0]}
        </span>
      );
    }
    
    lastIndex = match.index + match[0].length;
  }
  
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  
  return parts.length > 0 ? parts : text;
}

// ============================================================================
// MEMOIZED SUB-COMPONENTS
// ============================================================================

const FormattedText = memo(function FormattedText({ text }: { text: string }) {
  const lines = useMemo(() => text.split("\n"), [text]);
  
  return (
    <div className="space-y-2 text-sm">
      {lines.map((line, idx) => {
        if (!line.trim()) return <div key={idx} className="h-2" />;
        
        if (line.startsWith("### ")) {
          return (
            <h4 key={idx} className="font-semibold text-base mt-3 mb-1 flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              {line.slice(4)}
            </h4>
          );
        }
        
        if (line.startsWith("## ")) {
          return (
            <h3 key={idx} className="font-bold text-base mt-3 mb-1">
              {line.slice(3)}
            </h3>
          );
        }

        const numberedMatch = line.match(NUMBERED_BOLD_REGEX);
        if (numberedMatch) {
          const [, num, title, desc] = numberedMatch;
          return (
            <div key={idx} className="flex gap-3 py-1">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary text-xs flex items-center justify-center font-medium">
                {num}
              </span>
              <div className="flex-1">
                <span className="font-semibold text-foreground">{title}</span>
                {desc && <span className="text-muted-foreground">: {desc}</span>}
              </div>
            </div>
          );
        }

        const simpleNumbered = line.match(SIMPLE_NUMBERED_REGEX);
        if (simpleNumbered) {
          const [, num, content] = simpleNumbered;
          return (
            <div key={idx} className="flex gap-3 py-0.5">
              <span className="flex-shrink-0 w-5 h-5 rounded-full bg-muted text-muted-foreground text-xs flex items-center justify-center">
                {num}
              </span>
              <span className="flex-1">{renderInlineFormatting(content)}</span>
            </div>
          );
        }

        if (line.trim().startsWith("- ") || line.trim().startsWith("• ")) {
          const content = line.replace(BULLET_REGEX, "");
          return (
            <div key={idx} className="flex gap-2 py-0.5 pl-1">
              <span className="text-primary mt-1.5">•</span>
              <span className="flex-1">{renderInlineFormatting(content)}</span>
            </div>
          );
        }

        return <p key={idx}>{renderInlineFormatting(line)}</p>;
      })}
    </div>
  );
});

const ToolResultDisplay = memo(function ToolResultDisplay({ toolCall }: { toolCall: ToolCall }) {
  const { name, result } = toolCall;
  const data = result.data as Record<string, unknown> | undefined;

  if (!data) {
    return result.explanation ? (
      <div className="mt-2 p-3 bg-muted/50 rounded-lg text-xs">
        <Info className="h-3.5 w-3.5 inline mr-1.5 text-muted-foreground" />
        {result.explanation}
      </div>
    ) : null;
  }

  const components: Record<string, React.ComponentType<{ data: Record<string, unknown> }>> = {
    // Existing tools
    getSpendSummary: SpendSummaryResult,
    getTopCategories: TopCategoriesResult,
    getRecurringUpcoming: RecurringResult,
    detectAnomalies: AnomaliesResult,
    predictNextMonth: PredictionResult,
    createBudgetDraft: BudgetDraftResult,
    createExpenseDraft: ExpenseDraftResult,
    // New Budget Intelligence tools
    getBudgetVsActual: BudgetVsActualResult,
    getBudgetAlerts: BudgetAlertsResult,
    suggestBudget: SuggestBudgetResult,
    // New Analytics tools
    compareSpending: CompareSpendingResult,
    getSpendingTrends: SpendingTrendsResult,
    getPaymentModeAnalysis: PaymentModeResult,
    getMerchantAnalysis: MerchantAnalysisResult,
    // New Search tools
    searchExpenses: SearchExpensesResult,
    getExpenseDetails: ExpenseDetailsResult,
    // New India-specific tools
    getFiscalYearAnalysis: FiscalYearResult,
    getEMISummary: EMISummaryResult,
    getInvestmentSummary: InvestmentSummaryResult,
    // New Automation tools
    detectRecurringPatterns: RecurringPatternsResult,
    findDuplicates: DuplicatesResult,
    suggestCategories: SuggestCategoriesResult,
    // New Savings tools
    getSavingsInsights: SavingsInsightsResult,
    getSpendingStreak: SpendingStreakResult,
    // New Refund tool
    getRefundSummary: RefundSummaryResult,
  };

  const Component = components[name];
  return Component ? <Component data={data} /> : null;
});

// ============================================================================
// RESULT CARD COMPONENTS (Memoized)
// ============================================================================

const SpendSummaryResult = memo(function SpendSummaryResult({ data }: { data: Record<string, unknown> }) {
  const stats = useMemo(() => ({
    totalSpend: Number(data.totalSpend || 0),
    transactionCount: Number(data.transactionCount || 0),
    avgTransaction: Number(data.averageTransaction || 0),
    recurring: Number(data.recurring || 0),
    nonRecurring: Number(data.nonRecurring || 0),
    topCategories: (data.topCategories || []) as Array<{ name: string; total: number; percentage: number }>,
  }), [data]);

  return (
    <Card className="mt-3 overflow-hidden border-primary/20 bg-gradient-to-br from-primary/5 to-purple-500/5">
      <CardContent className="p-0">
        <div className="grid grid-cols-3 divide-x divide-border border-b">
          <StatCell value={formatINR(stats.totalSpend)} label="Total Spent" primary />
          <StatCell value={stats.transactionCount.toString()} label="Transactions" />
          <StatCell value={formatINR(stats.avgTransaction)} label="Average" />
        </div>

        <div className="p-3 border-b">
          <span className="text-xs font-medium">Spending Breakdown</span>
          <div className="grid grid-cols-2 gap-2 mt-2">
            <BreakdownItem icon={Repeat} color="purple" label="Fixed" value={formatINR(stats.recurring)} />
            <BreakdownItem icon={ShoppingCart} color="orange" label="Variable" value={formatINR(stats.nonRecurring)} />
          </div>
        </div>

        {stats.topCategories.length > 0 && (
          <div className="p-3">
            <div className="flex items-center gap-2 mb-2">
              <Table2 className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-xs font-medium">Top Categories</span>
            </div>
            <div className="space-y-1.5">
              {stats.topCategories.slice(0, 5).map((cat, i) => (
                <CategoryRow key={cat.name} category={cat} colorIndex={i} />
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
});

const TopCategoriesResult = memo(function TopCategoriesResult({ data }: { data: Record<string, unknown> }) {
  const { categories, grandTotal, chartData } = useMemo(() => {
    const cats = (data.categories || []) as Array<{ name: string; total: number; percentage: number; count: number }>;
    const total = Number(data.grandTotal || 0);
    const chart = cats.slice(0, 6).map((cat, i) => ({
      ...cat,
      color: CHART_COLORS[i % CHART_COLORS.length],
    }));
    return { categories: cats, grandTotal: total, chartData: chart };
  }, [data]);

  return (
    <Card className="mt-3 overflow-hidden border-cyan-500/20 bg-gradient-to-br from-cyan-500/5 to-blue-500/5">
      <CardContent className="p-0">
        <div className="p-3 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-cyan-500" />
            <span className="font-medium text-sm">Category Analysis</span>
          </div>
          <Badge className="bg-cyan-500/10 text-cyan-600 hover:bg-cyan-500/20">
            {formatINR(grandTotal)} Total
          </Badge>
        </div>

        <div className="flex">
          <div className="w-1/2 p-3">
            <div className="h-[140px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={30}
                    outerRadius={55}
                    paddingAngle={2}
                    dataKey="total"
                  >
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => formatINR(value)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
          
          <div className="w-1/2 p-3 border-l">
            <div className="space-y-1.5">
              {chartData.map((cat) => (
                <div key={cat.name} className="flex items-center gap-1.5 text-[11px]">
                  <div className="w-2.5 h-2.5 rounded" style={{ backgroundColor: cat.color }} />
                  <span className="flex-1 truncate">{cat.name}</span>
                  <span className="font-medium tabular-nums">{cat.percentage}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="border-t">
          <table className="w-full text-xs">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left p-2 font-medium">Category</th>
                <th className="text-right p-2 font-medium">Amount</th>
                <th className="text-right p-2 font-medium">Count</th>
                <th className="text-right p-2 font-medium">Share</th>
              </tr>
            </thead>
            <tbody>
              {categories.slice(0, 6).map((cat, i) => (
                <tr key={cat.name} className="border-t border-border/50">
                  <td className="p-2 flex items-center gap-2">
                    <div 
                      className="w-2 h-2 rounded" 
                      style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} 
                    />
                    {cat.name}
                  </td>
                  <td className="p-2 text-right font-medium">{formatINR(cat.total)}</td>
                  <td className="p-2 text-right text-muted-foreground">{cat.count}</td>
                  <td className="p-2 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <div className="w-12 h-1.5 bg-muted rounded-full overflow-hidden">
                        <div 
                          className="h-full rounded-full" 
                          style={{ 
                            width: `${cat.percentage}%`, 
                            backgroundColor: CHART_COLORS[i % CHART_COLORS.length] 
                          }} 
                        />
                      </div>
                      <span className="w-8 text-right">{cat.percentage}%</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
});

const RecurringResult = memo(function RecurringResult({ data }: { data: Record<string, unknown> }) {
  const { upcoming, totalUpcoming, count } = useMemo(() => ({
    upcoming: (data.upcoming || []) as Array<{
      name: string;
      amount: number;
      nextDate: string;
      category: string;
    }>,
    totalUpcoming: Number(data.totalUpcoming || 0),
    count: Number(data.count || 0),
  }), [data]);

  return (
    <Card className="mt-3 overflow-hidden border-green-500/20 bg-gradient-to-br from-green-500/5 to-emerald-500/5">
      <CardContent className="p-0">
        <div className="p-3 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-green-500" />
            <span className="font-medium text-sm">Upcoming Bills</span>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-[10px]">{count} bills</Badge>
            <Badge className="bg-green-500/10 text-green-600 hover:bg-green-500/20">
              {formatINR(totalUpcoming)}
            </Badge>
          </div>
        </div>

        <table className="w-full text-xs">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left p-2 font-medium">Bill</th>
              <th className="text-left p-2 font-medium">Category</th>
              <th className="text-right p-2 font-medium">Due Date</th>
              <th className="text-right p-2 font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {upcoming.slice(0, 5).map((item, i) => (
              <tr key={i} className="border-t border-border/50">
                <td className="p-2">
                  <div className="flex items-center gap-2">
                    <Receipt className="h-3.5 w-3.5 text-green-500" />
                    <span className="font-medium">{item.name}</span>
                  </div>
                </td>
                <td className="p-2 text-muted-foreground">{item.category}</td>
                <td className="p-2 text-right">
                  {item.nextDate 
                    ? new Date(item.nextDate).toLocaleDateString("en-IN", { month: "short", day: "numeric" }) 
                    : "-"}
                </td>
                <td className="p-2 text-right font-semibold text-green-600">{formatINR(item.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
});

const AnomaliesResult = memo(function AnomaliesResult({ data }: { data: Record<string, unknown> }) {
  const anomalies = useMemo(() => 
    (data.anomalies || []) as Array<{
      description: string;
      amount: number;
      category: string;
      date: string;
      reason: string;
      averageForCategory: number;
    }>, 
  [data]);
  
  const hasAnomalies = anomalies.length > 0;

  return (
    <Card className={`mt-3 overflow-hidden ${
      hasAnomalies 
        ? 'border-amber-500/20 bg-gradient-to-br from-amber-500/5 to-orange-500/5' 
        : 'border-green-500/20 bg-gradient-to-br from-green-500/5 to-emerald-500/5'
    }`}>
      <CardContent className="p-0">
        <div className="p-3 border-b flex items-center gap-2">
          {hasAnomalies ? (
            <>
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              <span className="font-medium text-sm">Unusual Spending Detected</span>
              <Badge className="ml-auto bg-amber-500/10 text-amber-600">{anomalies.length} found</Badge>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-4 w-4 text-green-500" />
              <span className="font-medium text-sm">No Unusual Spending</span>
              <Badge className="ml-auto bg-green-500/10 text-green-600">All Good</Badge>
            </>
          )}
        </div>

        {hasAnomalies ? (
          <div className="divide-y divide-border/50">
            {anomalies.slice(0, 3).map((item, i) => (
              <div key={i} className="p-3">
                <div className="flex items-start justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <ArrowUpRight className="h-4 w-4 text-amber-500" />
                    <span className="font-medium text-sm">{item.description}</span>
                  </div>
                  <span className="font-bold text-amber-600">{formatINR(item.amount)}</span>
                </div>
                <p className="text-xs text-muted-foreground ml-6">{item.reason}</p>
                <div className="flex items-center gap-3 mt-2 ml-6 text-[10px]">
                  <span className="text-muted-foreground">{item.category}</span>
                  <span className="text-muted-foreground">•</span>
                  <span className="text-muted-foreground">
                    {item.date ? new Date(item.date).toLocaleDateString("en-IN") : ""}
                  </span>
                  {item.averageForCategory > 0 && (
                    <>
                      <span className="text-muted-foreground">•</span>
                      <span className="text-muted-foreground">Avg: {formatINR(item.averageForCategory)}</span>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 text-center">
            <CheckCircle2 className="h-8 w-8 text-green-500 mx-auto mb-2" />
            <p className="text-sm font-medium text-green-600">Your spending looks healthy!</p>
            <p className="text-xs text-muted-foreground mt-1">No unusual patterns detected.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
});

const PredictionResult = memo(function PredictionResult({ data }: { data: Record<string, unknown> }) {
  const { predictedTotal, knownRecurring, confidence, chartData } = useMemo(() => {
    const predicted = Number(data.predictedTotal || 0);
    const recurring = Number(data.knownRecurring || 0);
    const conf = Number(data.confidence || 70);
    const breakdown = (data.breakdown || []) as Array<{ category: string; predicted: number; historical: number }>;
    
    const chart = breakdown.slice(0, 5).map((item) => ({
      name: item.category.slice(0, 8),
      predicted: item.predicted,
      historical: item.historical,
    }));
    
    return { predictedTotal: predicted, knownRecurring: recurring, confidence: conf, chartData: chart };
  }, [data]);

  return (
    <Card className="mt-3 overflow-hidden border-purple-500/20 bg-gradient-to-br from-purple-500/5 to-pink-500/5">
      <CardContent className="p-0">
        <div className="p-3 border-b">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-purple-500" />
              <span className="font-medium text-sm">Next Month Forecast</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Progress value={confidence} className="w-12 h-1.5" />
              <span className="text-[10px] text-muted-foreground">{confidence}%</span>
            </div>
          </div>
          <div className="flex items-end gap-1">
            <span className="text-2xl font-bold text-purple-600">{formatINR(predictedTotal)}</span>
            <span className="text-xs text-muted-foreground mb-1">predicted</span>
          </div>
        </div>

        <div className="p-3 border-b">
          <div className="grid grid-cols-2 gap-2">
            <div className="p-2 rounded-lg bg-purple-500/10">
              <p className="text-[10px] text-muted-foreground">Fixed Expenses</p>
              <p className="font-semibold text-sm">{formatINR(knownRecurring)}</p>
            </div>
            <div className="p-2 rounded-lg bg-pink-500/10">
              <p className="text-[10px] text-muted-foreground">Variable (Est.)</p>
              <p className="font-semibold text-sm">{formatINR(predictedTotal - knownRecurring)}</p>
            </div>
          </div>
        </div>

        {chartData.length > 0 && (
          <div className="p-3">
            <p className="text-xs font-medium mb-2">Category Forecast</p>
            <div className="h-[100px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical">
                  <XAxis type="number" tickFormatter={(v) => `₹${(v/1000).toFixed(0)}k`} fontSize={10} />
                  <YAxis type="category" dataKey="name" width={50} fontSize={10} />
                  <Tooltip formatter={(value: number) => formatINR(value)} />
                  <Bar dataKey="predicted" fill="#8b5cf6" radius={[0, 4, 4, 0]} name="Predicted" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
});

const BudgetDraftResult = memo(function BudgetDraftResult({ data }: { data: Record<string, unknown> }) {
  const { totalBudget, categories } = useMemo(() => ({
    totalBudget: Number(data.totalBudget || 0),
    categories: (data.categories || []) as Array<{ name: string; amount: number; percentage: number }>,
  }), [data]);

  return (
    <Card className="mt-3 overflow-hidden border-blue-500/20 bg-gradient-to-br from-blue-500/5 to-cyan-500/5">
      <CardContent className="p-0">
        <div className="p-3 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PiggyBank className="h-4 w-4 text-blue-500" />
            <span className="font-medium text-sm">Budget Plan</span>
          </div>
          <Badge className="bg-blue-500/10 text-blue-600">Draft</Badge>
        </div>

        <div className="p-3 border-b text-center bg-blue-500/5">
          <p className="text-2xl font-bold text-blue-600">{formatINR(totalBudget)}</p>
          <p className="text-xs text-muted-foreground">Monthly Budget</p>
        </div>

        <div className="p-3 space-y-2">
          {categories.slice(0, 5).map((cat) => (
            <div key={cat.name} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span>{cat.name}</span>
                <span className="font-medium">{formatINR(cat.amount)}</span>
              </div>
              <Progress value={cat.percentage} className="h-1.5" />
            </div>
          ))}
        </div>

        <div className="p-3 border-t">
          <Button size="sm" className="w-full">Apply This Budget</Button>
        </div>
      </CardContent>
    </Card>
  );
});

const ExpenseDraftResult = memo(function ExpenseDraftResult({ data }: { data: Record<string, unknown> }) {
  return (
    <Card className="mt-3 overflow-hidden border-orange-500/20 bg-gradient-to-br from-orange-500/5 to-red-500/5">
      <CardContent className="p-0">
        <div className="p-3 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-orange-500" />
            <span className="font-medium text-sm">New Expense</span>
          </div>
          <Badge className="bg-orange-500/10 text-orange-600">Draft</Badge>
        </div>

        <div className="p-3 space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Amount</span>
            <span className="font-bold text-orange-600">{formatINR(Number(data.amount || 0))}</span>
          </div>
          <Separator />
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Category</span>
            <span>{String(data.category || "Uncategorized")}</span>
          </div>
          {data.description != null && String(data.description) !== '' && (
            <>
              <Separator />
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Description</span>
                <span className="truncate max-w-[150px]">{String(data.description)}</span>
              </div>
            </>
          )}
          {data.date != null && String(data.date) !== '' && (
            <>
              <Separator />
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Date</span>
                <span>{String(data.date)}</span>
              </div>
            </>
          )}
        </div>

        <div className="p-3 border-t">
          <Button size="sm" className="w-full">Confirm & Add</Button>
        </div>
      </CardContent>
    </Card>
  );
});

// ============================================================================
// NEW RESULT COMPONENTS - BUDGET INTELLIGENCE
// ============================================================================

const BudgetVsActualResult = memo(function BudgetVsActualResult({ data }: { data: Record<string, unknown> }) {
  const analysis = (data.categoryAnalysis || []) as Array<{
    category: string;
    budget: number;
    actual: number;
    remaining: number;
    percentUsed: number;
    status: string;
  }>;
  const totalBudget = Number(data.totalBudget || 0);
  const totalActual = Number(data.totalActual || 0);
  const totalPercentUsed = Number(data.totalPercentUsed || 0);
  const daysRemaining = Number(data.daysRemaining || 0);

  return (
    <Card className="mt-3 overflow-hidden border-blue-500/20 bg-gradient-to-br from-blue-500/5 to-indigo-500/5">
      <CardContent className="p-0">
        <div className="p-3 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-blue-500" />
            <span className="font-medium text-sm">Budget vs Actual</span>
          </div>
          <Badge variant="outline" className="text-[10px]">{daysRemaining} days left</Badge>
        </div>

        <div className="p-3 border-b">
          <div className="flex justify-between items-end mb-2">
            <div>
              <p className="text-xs text-muted-foreground">Total Spent</p>
              <p className="text-xl font-bold">{formatINR(totalActual)}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">of {formatINR(totalBudget)}</p>
              <p className={`text-sm font-semibold ${totalPercentUsed > 100 ? 'text-red-500' : totalPercentUsed > 80 ? 'text-amber-500' : 'text-green-500'}`}>
                {totalPercentUsed}% used
              </p>
            </div>
          </div>
          <Progress value={Math.min(totalPercentUsed, 100)} className="h-2" />
        </div>

        <div className="divide-y divide-border/50 max-h-[200px] overflow-y-auto">
          {analysis.slice(0, 6).map((item, i) => (
            <div key={i} className="p-2 px-3">
              <div className="flex justify-between items-center mb-1">
                <span className="text-xs font-medium">{item.category}</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs">{formatINR(item.actual)} / {formatINR(item.budget)}</span>
                  <Badge className={`text-[10px] px-1.5 ${
                    item.status === 'exceeded' ? 'bg-red-500/10 text-red-600' :
                    item.status === 'warning' ? 'bg-amber-500/10 text-amber-600' :
                    'bg-green-500/10 text-green-600'
                  }`}>
                    {item.percentUsed}%
                  </Badge>
                </div>
              </div>
              <Progress value={Math.min(item.percentUsed, 100)} className="h-1" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
});

const BudgetAlertsResult = memo(function BudgetAlertsResult({ data }: { data: Record<string, unknown> }) {
  const alerts = (data.alerts || []) as Array<{
    type: string;
    category: string;
    budget: number;
    actual: number;
    percentUsed: number;
    message: string;
  }>;
  const exceededCount = Number(data.exceededCount || 0);
  const warningCount = Number(data.warningCount || 0);

  return (
    <Card className={`mt-3 overflow-hidden ${
      exceededCount > 0 ? 'border-red-500/20 bg-gradient-to-br from-red-500/5 to-orange-500/5' :
      warningCount > 0 ? 'border-amber-500/20 bg-gradient-to-br from-amber-500/5 to-yellow-500/5' :
      'border-green-500/20 bg-gradient-to-br from-green-500/5 to-emerald-500/5'
    }`}>
      <CardContent className="p-0">
        <div className="p-3 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className={`h-4 w-4 ${exceededCount > 0 ? 'text-red-500' : warningCount > 0 ? 'text-amber-500' : 'text-green-500'}`} />
            <span className="font-medium text-sm">Budget Alerts</span>
          </div>
          {alerts.length > 0 ? (
            <Badge className={exceededCount > 0 ? 'bg-red-500/10 text-red-600' : 'bg-amber-500/10 text-amber-600'}>
              {alerts.length} alerts
            </Badge>
          ) : (
            <Badge className="bg-green-500/10 text-green-600">All Good</Badge>
          )}
        </div>

        {alerts.length > 0 ? (
          <div className="divide-y divide-border/50">
            {alerts.slice(0, 5).map((alert, i) => (
              <div key={i} className="p-3">
                <div className="flex items-center gap-2 mb-1">
                  {alert.type === 'exceeded' ? (
                    <AlertTriangle className="h-3.5 w-3.5 text-red-500" />
                  ) : (
                    <Info className="h-3.5 w-3.5 text-amber-500" />
                  )}
                  <span className="font-medium text-sm">{alert.category}</span>
                  <Badge className={`ml-auto text-[10px] ${
                    alert.type === 'exceeded' ? 'bg-red-500/10 text-red-600' : 'bg-amber-500/10 text-amber-600'
                  }`}>
                    {alert.percentUsed}%
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground ml-5">{alert.message}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 text-center">
            <CheckCircle2 className="h-8 w-8 text-green-500 mx-auto mb-2" />
            <p className="text-sm font-medium text-green-600">All budgets on track!</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
});

const SuggestBudgetResult = memo(function SuggestBudgetResult({ data }: { data: Record<string, unknown> }) {
  const totalSuggested = Number(data.totalSuggestedBudget || 0);
  const basedOnMonths = Number(data.basedOnMonths || 0);
  const categoryBudgets = (data.categoryBudgets || []) as Array<{
    category: string;
    averageSpend: number;
    suggestedBudget: number;
    reasoning: string;
  }>;

  return (
    <Card className="mt-3 overflow-hidden border-emerald-500/20 bg-gradient-to-br from-emerald-500/5 to-green-500/5">
      <CardContent className="p-0">
        <div className="p-3 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-emerald-500" />
            <span className="font-medium text-sm">Suggested Budget</span>
          </div>
          <Badge variant="outline" className="text-[10px]">Based on {basedOnMonths} months</Badge>
        </div>

        <div className="p-3 border-b text-center bg-emerald-500/5">
          <p className="text-2xl font-bold text-emerald-600">{formatINR(totalSuggested)}</p>
          <p className="text-xs text-muted-foreground">Recommended Monthly Budget</p>
        </div>

        <div className="divide-y divide-border/50 max-h-[180px] overflow-y-auto">
          {categoryBudgets.slice(0, 8).map((item, i) => (
            <div key={i} className="p-2 px-3 flex justify-between items-center">
              <div>
                <p className="text-xs font-medium">{item.category}</p>
                <p className="text-[10px] text-muted-foreground">Avg: {formatINR(item.averageSpend)}</p>
              </div>
              <span className="font-semibold text-sm text-emerald-600">{formatINR(item.suggestedBudget)}</span>
            </div>
          ))}
        </div>

        <div className="p-3 border-t">
          <Button size="sm" className="w-full bg-emerald-600 hover:bg-emerald-700">Apply This Budget</Button>
        </div>
      </CardContent>
    </Card>
  );
});

// ============================================================================
// NEW RESULT COMPONENTS - ANALYTICS
// ============================================================================

const CompareSpendingResult = memo(function CompareSpendingResult({ data }: { data: Record<string, unknown> }) {
  const period1 = data.period1 as { label: string; total: number } | undefined;
  const period2 = data.period2 as { label: string; total: number } | undefined;
  const percentChange = Number(data.percentChange || 0);
  const trend = String(data.trend || 'unchanged');
  const categoryComparison = (data.categoryComparison || []) as Array<{
    category: string;
    period1Amount: number;
    period2Amount: number;
    difference: number;
    percentChange: number;
    trend: string;
  }>;

  return (
    <Card className="mt-3 overflow-hidden border-indigo-500/20 bg-gradient-to-br from-indigo-500/5 to-violet-500/5">
      <CardContent className="p-0">
        <div className="p-3 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-indigo-500" />
            <span className="font-medium text-sm">Spending Comparison</span>
          </div>
          <Badge className={`${
            trend === 'increased' ? 'bg-red-500/10 text-red-600' :
            trend === 'decreased' ? 'bg-green-500/10 text-green-600' :
            'bg-gray-500/10 text-gray-600'
          }`}>
            {percentChange >= 0 ? '+' : ''}{percentChange}%
          </Badge>
        </div>

        <div className="grid grid-cols-2 divide-x border-b">
          <div className="p-3 text-center">
            <p className="text-xs text-muted-foreground">{period1?.label}</p>
            <p className="text-lg font-bold">{formatINR(period1?.total || 0)}</p>
          </div>
          <div className="p-3 text-center">
            <p className="text-xs text-muted-foreground">{period2?.label}</p>
            <p className="text-lg font-bold">{formatINR(period2?.total || 0)}</p>
          </div>
        </div>

        <div className="p-3">
          <p className="text-xs font-medium mb-2">Category Changes</p>
          <div className="space-y-1.5 max-h-[120px] overflow-y-auto">
            {categoryComparison.slice(0, 5).map((cat, i) => (
              <div key={i} className="flex items-center justify-between text-xs">
                <span className="truncate flex-1">{cat.category}</span>
                <span className={`font-medium ${
                  cat.trend === 'increased' ? 'text-red-500' :
                  cat.trend === 'decreased' ? 'text-green-500' : ''
                }`}>
                  {cat.percentChange >= 0 ? '+' : ''}{cat.percentChange}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
});

const SpendingTrendsResult = memo(function SpendingTrendsResult({ data }: { data: Record<string, unknown> }) {
  const months = (data.months || []) as Array<{ label: string; total: number }>;
  const trend = String(data.trend || 'stable');
  const avgMonthlySpend = Number(data.averageMonthlySpend || 0);
  const highest = data.highestMonth as { month: string; amount: number } | undefined;
  const lowest = data.lowestMonth as { month: string; amount: number } | undefined;

  const chartData = months.map(m => ({ name: m.label.slice(0, 3), total: m.total }));

  return (
    <Card className="mt-3 overflow-hidden border-violet-500/20 bg-gradient-to-br from-violet-500/5 to-purple-500/5">
      <CardContent className="p-0">
        <div className="p-3 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-violet-500" />
            <span className="font-medium text-sm">Spending Trends</span>
          </div>
          <Badge className={`${
            trend === 'increasing' ? 'bg-red-500/10 text-red-600' :
            trend === 'decreasing' ? 'bg-green-500/10 text-green-600' :
            'bg-gray-500/10 text-gray-600'
          }`}>
            {trend}
          </Badge>
        </div>

        {chartData.length > 0 && (
          <div className="p-3 h-[120px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="name" fontSize={10} />
                <YAxis tickFormatter={(v) => `₹${(v/1000).toFixed(0)}k`} fontSize={10} />
                <Tooltip formatter={(value: number) => formatINR(value)} />
                <Bar dataKey="total" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        <div className="grid grid-cols-3 divide-x border-t text-center">
          <div className="p-2">
            <p className="text-[10px] text-muted-foreground">Average</p>
            <p className="font-semibold text-sm">{formatINR(avgMonthlySpend)}</p>
          </div>
          <div className="p-2">
            <p className="text-[10px] text-muted-foreground">Highest</p>
            <p className="font-semibold text-sm text-red-500">
              {highest ? formatINR(highest.amount) : "-"}
            </p>
          </div>
          <div className="p-2">
            <p className="text-[10px] text-muted-foreground">Lowest</p>
            <p className="font-semibold text-sm text-green-500">
              {lowest ? formatINR(lowest.amount) : "-"}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
});

const PaymentModeResult = memo(function PaymentModeResult({ data }: { data: Record<string, unknown> }) {
  const modes = (data.modes || []) as Array<{
    mode: string;
    total: number;
    count: number;
    percentage: number;
    avgTransaction: number;
  }>;
  const grandTotal = Number(data.grandTotal || 0);
  const preferredMode = String(data.preferredMode || '');

  const chartData = modes.slice(0, 5).map((m, i) => ({
    ...m,
    color: CHART_COLORS[i % CHART_COLORS.length],
  }));

  return (
    <Card className="mt-3 overflow-hidden border-teal-500/20 bg-gradient-to-br from-teal-500/5 to-cyan-500/5">
      <CardContent className="p-0">
        <div className="p-3 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-teal-500" />
            <span className="font-medium text-sm">Payment Methods</span>
          </div>
          <Badge className="bg-teal-500/10 text-teal-600">{formatINR(grandTotal)}</Badge>
        </div>

        <div className="flex">
          <div className="w-1/2 p-3 h-[120px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={chartData} cx="50%" cy="50%" innerRadius={25} outerRadius={45} dataKey="total">
                  {chartData.map((entry, index) => (
                    <Cell key={index} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: number) => formatINR(value)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="w-1/2 p-3 border-l">
            <div className="space-y-1.5">
              {chartData.map((mode) => (
                <div key={mode.mode} className="flex items-center gap-1.5 text-[11px]">
                  <div className="w-2.5 h-2.5 rounded" style={{ backgroundColor: mode.color }} />
                  <span className="flex-1 truncate">{mode.mode}</span>
                  <span className="font-medium">{mode.percentage}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="p-2 border-t bg-teal-500/5 text-center">
          <p className="text-xs text-muted-foreground">Preferred: <span className="font-medium text-teal-600">{preferredMode}</span></p>
        </div>
      </CardContent>
    </Card>
  );
});

const MerchantAnalysisResult = memo(function MerchantAnalysisResult({ data }: { data: Record<string, unknown> }) {
  const merchants = (data.merchants || []) as Array<{
    name: string;
    total: number;
    count: number;
    percentage: number;
    avgTransaction: number;
    category: string;
  }>;
  const grandTotal = Number(data.grandTotal || 0);

  return (
    <Card className="mt-3 overflow-hidden border-pink-500/20 bg-gradient-to-br from-pink-500/5 to-rose-500/5">
      <CardContent className="p-0">
        <div className="p-3 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingCart className="h-4 w-4 text-pink-500" />
            <span className="font-medium text-sm">Top Merchants</span>
          </div>
          <Badge className="bg-pink-500/10 text-pink-600">{merchants.length} merchants</Badge>
        </div>

        <table className="w-full text-xs">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left p-2 font-medium">Merchant</th>
              <th className="text-right p-2 font-medium">Amount</th>
              <th className="text-right p-2 font-medium">Visits</th>
            </tr>
          </thead>
          <tbody>
            {merchants.slice(0, 6).map((m, i) => (
              <tr key={i} className="border-t border-border/50">
                <td className="p-2">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                    <span className="font-medium truncate max-w-[100px]">{m.name}</span>
                  </div>
                </td>
                <td className="p-2 text-right font-semibold">{formatINR(m.total)}</td>
                <td className="p-2 text-right text-muted-foreground">{m.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
});

// ============================================================================
// NEW RESULT COMPONENTS - SEARCH
// ============================================================================

const SearchExpensesResult = memo(function SearchExpensesResult({ data }: { data: Record<string, unknown> }) {
  const expenses = (data.expenses || []) as Array<{
    id: string;
    amount: number;
    date: string;
    category: string;
    merchant: string;
    description: string;
  }>;
  const total = Number(data.total || 0);
  const count = Number(data.count || 0);

  return (
    <Card className="mt-3 overflow-hidden border-sky-500/20 bg-gradient-to-br from-sky-500/5 to-blue-500/5">
      <CardContent className="p-0">
        <div className="p-3 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-sky-500" />
            <span className="font-medium text-sm">Search Results</span>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-[10px]">{count} found</Badge>
            <Badge className="bg-sky-500/10 text-sky-600">{formatINR(total)}</Badge>
          </div>
        </div>

        <table className="w-full text-xs">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left p-2 font-medium">Date</th>
              <th className="text-left p-2 font-medium">Description</th>
              <th className="text-right p-2 font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {expenses.slice(0, 6).map((exp, i) => (
              <tr key={i} className="border-t border-border/50">
                <td className="p-2 text-muted-foreground">{exp.date}</td>
                <td className="p-2">
                  <p className="font-medium truncate max-w-[150px]">{exp.merchant || exp.description || exp.category}</p>
                </td>
                <td className="p-2 text-right font-semibold">{formatINR(exp.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {count > 6 && (
          <div className="p-2 border-t text-center">
            <span className="text-xs text-muted-foreground">+ {count - 6} more results</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
});

const ExpenseDetailsResult = memo(function ExpenseDetailsResult({ data }: { data: Record<string, unknown> }) {
  return (
    <Card className="mt-3 overflow-hidden border-slate-500/20 bg-gradient-to-br from-slate-500/5 to-gray-500/5">
      <CardContent className="p-0">
        <div className="p-3 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-slate-500" />
            <span className="font-medium text-sm">Expense Details</span>
          </div>
          <span className="text-lg font-bold">{formatINR(Number(data.amount || 0))}</span>
        </div>

        <div className="p-3 space-y-2 text-sm">
          {([
            ['Date', data.date],
            ['Category', data.category],
            ['Merchant', data.merchant],
            ['Description', data.description],
            ['Payment', data.paymentMode],
            ['Net Amount', data.netAmount !== data.amount ? formatINR(Number(data.netAmount || 0)) : null],
          ] as [string, unknown][]).map(([label, value]) => value != null && String(value) !== '' && (
            <div key={label} className="flex justify-between">
              <span className="text-muted-foreground">{label}</span>
              <span className="font-medium">{String(value)}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
});

// ============================================================================
// NEW RESULT COMPONENTS - INDIA SPECIFIC
// ============================================================================

const FiscalYearResult = memo(function FiscalYearResult({ data }: { data: Record<string, unknown> }) {
  const fiscalYear = String(data.fiscalYear || '');
  const totalSpend = Number(data.totalSpend || 0);
  const quarters = (data.quarterBreakdown || []) as Array<{
    quarter: string;
    label: string;
    total: number;
    percentage: number;
  }>;
  const topCategories = (data.topCategories || []) as Array<{ name: string; amount: number; percentage: number }>;

  return (
    <Card className="mt-3 overflow-hidden border-orange-500/20 bg-gradient-to-br from-orange-500/5 to-amber-500/5">
      <CardContent className="p-0">
        <div className="p-3 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-orange-500" />
            <span className="font-medium text-sm">{fiscalYear} Analysis</span>
          </div>
          <Badge className="bg-orange-500/10 text-orange-600">{formatINR(totalSpend)}</Badge>
        </div>

        <div className="grid grid-cols-4 divide-x border-b">
          {quarters.map((q) => (
            <div key={q.quarter} className="p-2 text-center">
              <p className="text-[10px] text-muted-foreground">{q.quarter}</p>
              <p className="font-semibold text-sm">{formatINR(q.total)}</p>
              <p className="text-[10px] text-muted-foreground">{q.percentage}%</p>
            </div>
          ))}
        </div>

        <div className="p-3">
          <p className="text-xs font-medium mb-2">Top Categories</p>
          <div className="space-y-1">
            {topCategories.slice(0, 4).map((cat, i) => (
              <div key={i} className="flex items-center justify-between text-xs">
                <span>{cat.name}</span>
                <span className="font-medium">{formatINR(cat.amount)}</span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
});

const EMISummaryResult = memo(function EMISummaryResult({ data }: { data: Record<string, unknown> }) {
  const emis = (data.emis || []) as Array<{
    name: string;
    monthlyAmount: number;
    endDate: string;
    totalPaid: number;
    paidCount: number;
  }>;
  const totalMonthlyEMI = Number(data.totalMonthlyEMI || 0);
  const totalPaidAllTime = Number(data.totalPaidAllTime || 0);

  return (
    <Card className="mt-3 overflow-hidden border-red-500/20 bg-gradient-to-br from-red-500/5 to-rose-500/5">
      <CardContent className="p-0">
        <div className="p-3 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Repeat className="h-4 w-4 text-red-500" />
            <span className="font-medium text-sm">EMI Summary</span>
          </div>
          <Badge className="bg-red-500/10 text-red-600">{emis.length} EMIs</Badge>
        </div>

        <div className="grid grid-cols-2 divide-x border-b">
          <div className="p-3 text-center">
            <p className="text-xs text-muted-foreground">Monthly Outflow</p>
            <p className="text-xl font-bold text-red-600">{formatINR(totalMonthlyEMI)}</p>
          </div>
          <div className="p-3 text-center">
            <p className="text-xs text-muted-foreground">Total Paid</p>
            <p className="text-xl font-bold">{formatINR(totalPaidAllTime)}</p>
          </div>
        </div>

        <div className="divide-y divide-border/50">
          {emis.slice(0, 4).map((emi, i) => (
            <div key={i} className="p-2 px-3 flex justify-between items-center">
              <div>
                <p className="text-xs font-medium">{emi.name}</p>
                <p className="text-[10px] text-muted-foreground">Ends: {emi.endDate}</p>
              </div>
              <span className="font-semibold text-sm">{formatINR(emi.monthlyAmount)}/mo</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
});

const InvestmentSummaryResult = memo(function InvestmentSummaryResult({ data }: { data: Record<string, unknown> }) {
  const totalInvested = Number(data.totalInvested || 0);
  const monthlySIP = Number(data.monthlySIPAmount || 0);
  const activeSIPCount = Number(data.activeSIPCount || 0);
  const breakdown = (data.breakdown || []) as Array<{ type: string; amount: number; percentage: number }>;

  return (
    <Card className="mt-3 overflow-hidden border-emerald-500/20 bg-gradient-to-br from-emerald-500/5 to-teal-500/5">
      <CardContent className="p-0">
        <div className="p-3 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-emerald-500" />
            <span className="font-medium text-sm">Investment Summary</span>
          </div>
          <Badge className="bg-emerald-500/10 text-emerald-600">{activeSIPCount} SIPs</Badge>
        </div>

        <div className="grid grid-cols-2 divide-x border-b">
          <div className="p-3 text-center">
            <p className="text-xs text-muted-foreground">Total Invested</p>
            <p className="text-xl font-bold text-emerald-600">{formatINR(totalInvested)}</p>
          </div>
          <div className="p-3 text-center">
            <p className="text-xs text-muted-foreground">Monthly SIP</p>
            <p className="text-xl font-bold">{formatINR(monthlySIP)}</p>
          </div>
        </div>

        {breakdown.length > 0 && (
          <div className="p-3">
            <p className="text-xs font-medium mb-2">Breakdown</p>
            <div className="space-y-1">
              {breakdown.slice(0, 4).map((item, i) => (
                <div key={i} className="flex items-center justify-between text-xs">
                  <span>{item.type}</span>
                  <span className="font-medium">{formatINR(item.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
});

// ============================================================================
// NEW RESULT COMPONENTS - AUTOMATION
// ============================================================================

const RecurringPatternsResult = memo(function RecurringPatternsResult({ data }: { data: Record<string, unknown> }) {
  const patterns = (data.patterns || []) as Array<{
    merchant: string;
    category: string;
    averageAmount: number;
    frequency: string;
    occurrences: number;
    confidence: number;
  }>;
  const totalDetected = Number(data.totalDetected || 0);

  return (
    <Card className="mt-3 overflow-hidden border-violet-500/20 bg-gradient-to-br from-violet-500/5 to-purple-500/5">
      <CardContent className="p-0">
        <div className="p-3 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Repeat className="h-4 w-4 text-violet-500" />
            <span className="font-medium text-sm">Recurring Patterns</span>
          </div>
          <Badge className="bg-violet-500/10 text-violet-600">{totalDetected} found</Badge>
        </div>

        {patterns.length > 0 ? (
          <div className="divide-y divide-border/50">
            {patterns.slice(0, 5).map((p, i) => (
              <div key={i} className="p-3">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-medium text-sm">{p.merchant}</span>
                  <Badge variant="outline" className="text-[10px]">{p.confidence}% match</Badge>
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span>~{formatINR(p.averageAmount)}</span>
                  <span>•</span>
                  <span>{p.frequency}</span>
                  <span>•</span>
                  <span>{p.occurrences} times</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 text-center">
            <Info className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No patterns detected</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
});

const DuplicatesResult = memo(function DuplicatesResult({ data }: { data: Record<string, unknown> }) {
  const duplicateGroups = (data.duplicateGroups || []) as Array<{
    reason: string;
    confidence: number;
    count: number;
    totalAmount: number;
    expenses: Array<{ amount: number; date: string; merchant: string }>;
  }>;
  const totalGroups = Number(data.totalGroups || 0);

  return (
    <Card className={`mt-3 overflow-hidden ${
      totalGroups > 0 
        ? 'border-amber-500/20 bg-gradient-to-br from-amber-500/5 to-yellow-500/5'
        : 'border-green-500/20 bg-gradient-to-br from-green-500/5 to-emerald-500/5'
    }`}>
      <CardContent className="p-0">
        <div className="p-3 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className={`h-4 w-4 ${totalGroups > 0 ? 'text-amber-500' : 'text-green-500'}`} />
            <span className="font-medium text-sm">Duplicate Check</span>
          </div>
          <Badge className={totalGroups > 0 ? 'bg-amber-500/10 text-amber-600' : 'bg-green-500/10 text-green-600'}>
            {totalGroups > 0 ? `${totalGroups} potential` : 'None found'}
          </Badge>
        </div>

        {totalGroups > 0 ? (
          <div className="divide-y divide-border/50">
            {duplicateGroups.slice(0, 3).map((group, i) => (
              <div key={i} className="p-3">
                <p className="text-xs text-muted-foreground mb-2">{group.reason}</p>
                <div className="flex items-center gap-2 text-xs">
                  <Badge variant="outline">{group.count} items</Badge>
                  <span className="font-medium">{formatINR(group.totalAmount)}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 text-center">
            <CheckCircle2 className="h-8 w-8 text-green-500 mx-auto mb-2" />
            <p className="text-sm font-medium text-green-600">No duplicates found!</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
});

const SuggestCategoriesResult = memo(function SuggestCategoriesResult({ data }: { data: Record<string, unknown> }) {
  const suggestions = (data.suggestions || []) as Array<{
    expenseId: string;
    amount: number;
    date: string;
    merchant: string;
    suggestedCategory: string;
    confidence: number;
  }>;
  const suggestionsFound = Number(data.suggestionsFound || 0);
  const totalUncategorized = Number(data.totalUncategorized || 0);

  return (
    <Card className="mt-3 overflow-hidden border-cyan-500/20 bg-gradient-to-br from-cyan-500/5 to-teal-500/5">
      <CardContent className="p-0">
        <div className="p-3 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-cyan-500" />
            <span className="font-medium text-sm">Category Suggestions</span>
          </div>
          <Badge className="bg-cyan-500/10 text-cyan-600">{suggestionsFound}/{totalUncategorized}</Badge>
        </div>

        {suggestions.filter(s => s.suggestedCategory).length > 0 ? (
          <div className="divide-y divide-border/50">
            {suggestions.filter(s => s.suggestedCategory).slice(0, 5).map((s, i) => (
              <div key={i} className="p-2 px-3 flex justify-between items-center">
                <div>
                  <p className="text-xs font-medium">{s.merchant || 'Unknown'}</p>
                  <p className="text-[10px] text-muted-foreground">{formatINR(s.amount)} • {s.date}</p>
                </div>
                <Badge variant="outline" className="text-[10px]">
                  → {s.suggestedCategory}
                </Badge>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 text-center">
            <CheckCircle2 className="h-8 w-8 text-green-500 mx-auto mb-2" />
            <p className="text-sm font-medium text-green-600">All expenses categorized!</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
});

// ============================================================================
// NEW RESULT COMPONENTS - SAVINGS
// ============================================================================

const SavingsInsightsResult = memo(function SavingsInsightsResult({ data }: { data: Record<string, unknown> }) {
  const avgMonthlySpend = Number(data.avgMonthlySpend || 0);
  const potentialMonthlySavings = Number(data.potentialMonthlySavings || 0);
  const potentialYearlySavings = Number(data.potentialYearlySavings || 0);
  const recommendations = (data.recommendations || []) as Array<{
    category: string;
    currentMonthly: number;
    suggestedMonthly: number;
    potentialSaving: number;
    tip: string;
  }>;

  return (
    <Card className="mt-3 overflow-hidden border-green-500/20 bg-gradient-to-br from-green-500/5 to-emerald-500/5">
      <CardContent className="p-0">
        <div className="p-3 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PiggyBank className="h-4 w-4 text-green-500" />
            <span className="font-medium text-sm">Savings Insights</span>
          </div>
        </div>

        <div className="grid grid-cols-2 divide-x border-b">
          <div className="p-3 text-center">
            <p className="text-xs text-muted-foreground">Potential Monthly</p>
            <p className="text-xl font-bold text-green-600">{formatINR(potentialMonthlySavings)}</p>
          </div>
          <div className="p-3 text-center">
            <p className="text-xs text-muted-foreground">Potential Yearly</p>
            <p className="text-xl font-bold text-green-600">{formatINR(potentialYearlySavings)}</p>
          </div>
        </div>

        {recommendations.length > 0 && (
          <div className="p-3">
            <p className="text-xs font-medium mb-2">Recommendations</p>
            <div className="space-y-2">
              {recommendations.slice(0, 3).map((r, i) => (
                <div key={i} className="p-2 rounded-lg bg-green-500/5">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-xs font-medium">{r.category}</span>
                    <span className="text-xs text-green-600 font-medium">Save {formatINR(r.potentialSaving)}</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground">{r.tip}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
});

const SpendingStreakResult = memo(function SpendingStreakResult({ data }: { data: Record<string, unknown> }) {
  const currentStreak = Number(data.currentStreak || 0);
  const longestStreak = Number(data.longestStreak || 0);
  const successRate = Number(data.successRate || 0);
  const dailyLimit = Number(data.dailyLimit || 0);
  const status = String(data.status || 'needs improvement');

  return (
    <Card className={`mt-3 overflow-hidden ${
      status === 'excellent' ? 'border-green-500/20 bg-gradient-to-br from-green-500/5 to-emerald-500/5' :
      status === 'good' ? 'border-blue-500/20 bg-gradient-to-br from-blue-500/5 to-cyan-500/5' :
      'border-amber-500/20 bg-gradient-to-br from-amber-500/5 to-yellow-500/5'
    }`}>
      <CardContent className="p-0">
        <div className="p-3 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className={`h-4 w-4 ${
              status === 'excellent' ? 'text-green-500' :
              status === 'good' ? 'text-blue-500' : 'text-amber-500'
            }`} />
            <span className="font-medium text-sm">Spending Streak</span>
          </div>
          <Badge className={`${
            status === 'excellent' ? 'bg-green-500/10 text-green-600' :
            status === 'good' ? 'bg-blue-500/10 text-blue-600' :
            'bg-amber-500/10 text-amber-600'
          }`}>
            {status}
          </Badge>
        </div>

        <div className="p-4 text-center border-b">
          <p className="text-4xl font-bold">{currentStreak}</p>
          <p className="text-xs text-muted-foreground">days under {formatINR(dailyLimit)}/day</p>
        </div>

        <div className="grid grid-cols-2 divide-x">
          <div className="p-3 text-center">
            <p className="text-xs text-muted-foreground">Best Streak</p>
            <p className="font-bold">{longestStreak} days</p>
          </div>
          <div className="p-3 text-center">
            <p className="text-xs text-muted-foreground">Success Rate</p>
            <p className="font-bold">{successRate}%</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
});

const RefundSummaryResult = memo(function RefundSummaryResult({ data }: { data: Record<string, unknown> }) {
  const totalRefunds = Number(data.totalRefunds || 0);
  const refundCount = Number(data.refundCount || 0);
  const netSpend = Number(data.netSpend || 0);
  const refunds = (data.refunds || []) as Array<{
    amount: number;
    date: string;
    category: string;
    merchant: string;
  }>;

  return (
    <Card className="mt-3 overflow-hidden border-blue-500/20 bg-gradient-to-br from-blue-500/5 to-indigo-500/5">
      <CardContent className="p-0">
        <div className="p-3 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4 text-blue-500" />
            <span className="font-medium text-sm">Refund Summary</span>
          </div>
          <Badge className="bg-blue-500/10 text-blue-600">{refundCount} refunds</Badge>
        </div>

        <div className="grid grid-cols-2 divide-x border-b">
          <div className="p-3 text-center">
            <p className="text-xs text-muted-foreground">Total Refunded</p>
            <p className="text-xl font-bold text-green-600">{formatINR(totalRefunds)}</p>
          </div>
          <div className="p-3 text-center">
            <p className="text-xs text-muted-foreground">Net Spend</p>
            <p className="text-xl font-bold">{formatINR(netSpend)}</p>
          </div>
        </div>

        {refunds.length > 0 && (
          <div className="divide-y divide-border/50">
            {refunds.slice(0, 4).map((r, i) => (
              <div key={i} className="p-2 px-3 flex justify-between items-center">
                <div>
                  <p className="text-xs font-medium">{r.merchant || r.category}</p>
                  <p className="text-[10px] text-muted-foreground">{r.date}</p>
                </div>
                <span className="font-semibold text-sm text-green-600">+{formatINR(r.amount)}</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
});

// ============================================================================
// HELPER COMPONENTS
// ============================================================================

const StatCell = memo(function StatCell({ 
  value, 
  label, 
  primary 
}: { 
  value: string; 
  label: string; 
  primary?: boolean;
}) {
  return (
    <div className="p-3 text-center">
      <p className={`text-xl font-bold ${primary ? 'text-primary' : ''}`}>{value}</p>
      <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{label}</p>
    </div>
  );
});

const BreakdownItem = memo(function BreakdownItem({ 
  icon: Icon, 
  color, 
  label, 
  value 
}: { 
  icon: React.ElementType; 
  color: string; 
  label: string; 
  value: string;
}) {
  return (
    <div className={`flex items-center gap-2 p-2 rounded-lg bg-${color}-500/10`}>
      <Icon className={`h-4 w-4 text-${color}-500`} />
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="font-semibold text-sm">{value}</p>
      </div>
    </div>
  );
});

const CategoryRow = memo(function CategoryRow({ 
  category, 
  colorIndex 
}: { 
  category: { name: string; total: number; percentage: number }; 
  colorIndex: number;
}) {
  return (
    <div className="flex items-center gap-2">
      <div 
        className="w-2 h-2 rounded-full" 
        style={{ backgroundColor: CHART_COLORS[colorIndex % CHART_COLORS.length] }} 
      />
      <span className="flex-1 text-xs truncate">{category.name}</span>
      <span className="text-xs font-medium">{formatINR(category.total)}</span>
      <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{category.percentage}%</Badge>
    </div>
  );
});

const FollowUpChip = memo(function FollowUpChip({ 
  question, 
  onClick 
}: { 
  question: string; 
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary/5 hover:bg-primary/10 border border-primary/20 hover:border-primary/40 transition-all text-xs text-left group"
    >
      <span className="text-foreground/80 group-hover:text-foreground">{question}</span>
      <ChevronRight className="h-3 w-3 text-primary opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
    </button>
  );
});

const LoadingIndicator = memo(function LoadingIndicator() {
  return (
    <div className="flex gap-3">
      <Avatar className="h-8 w-8">
        <AvatarFallback className="bg-gradient-to-br from-primary to-purple-600">
          <Bot className="h-4 w-4 text-white" />
        </AvatarFallback>
      </Avatar>
      <div className="bg-muted/50 rounded-2xl rounded-bl-md px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex gap-1">
            {[0, 150, 300].map((delay) => (
              <span 
                key={delay}
                className="w-2 h-2 rounded-full bg-primary animate-bounce" 
                style={{ animationDelay: `${delay}ms` }} 
              />
            ))}
          </div>
          <span className="text-xs text-muted-foreground">Analyzing your data...</span>
        </div>
      </div>
    </div>
  );
});

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function AssistantPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<string>("gpt-4-turbo-preview");
  const [chatSessions, setChatSessions] = useState<ChatSession[]>([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const followUpQuestions = useMemo(() => getSmartFollowUps(messages), [messages]);

  // Fetch chat sessions history
  const fetchSessions = useCallback(async () => {
    setIsLoadingSessions(true);
    try {
      const res = await fetch("/api/ai/sessions?limit=20");
      if (res.ok) {
        const data = await res.json();
        setChatSessions(data.data || []);
      }
    } catch (error) {
      console.error("Failed to fetch sessions:", error);
    } finally {
      setIsLoadingSessions(false);
    }
  }, []);

  // Load session messages
  const loadSession = useCallback(async (sessionIdToLoad: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/ai/sessions/${sessionIdToLoad}`);
      if (res.ok) {
        const data = await res.json();
        const loadedMessages: Message[] = data.data.messages.map((m: {
          id: string;
          role: string;
          content: string;
          toolCalls?: unknown;
          hasDraft?: boolean;
          createdAt: string;
        }) => ({
          id: m.id,
          role: m.role as "user" | "assistant",
          content: m.content,
          toolCalls: m.toolCalls as ToolCall[] | undefined,
          hasDraft: m.hasDraft,
          createdAt: new Date(m.createdAt),
        }));
        setMessages(loadedMessages);
        setSessionId(sessionIdToLoad);
        setShowHistory(false);
      }
    } catch (error) {
      console.error("Failed to load session:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Delete a session
  const deleteSession = useCallback(async (sessionIdToDelete: string) => {
    try {
      const res = await fetch("/api/ai/sessions", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: sessionIdToDelete }),
      });
      if (res.ok) {
        setChatSessions((prev) => prev.filter((s) => s.id !== sessionIdToDelete));
        if (sessionId === sessionIdToDelete) {
          setMessages([]);
          setSessionId(null);
        }
      }
    } catch (error) {
      console.error("Failed to delete session:", error);
    }
  }, [sessionId]);

  // Auto-scroll effect
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Fetch sessions when history is opened
  useEffect(() => {
    if (showHistory) {
      fetchSessions();
    }
  }, [showHistory, fetchSessions]);

  // Memoized send message handler
  const sendMessage = useCallback(async (content: string) => {
    if (!content.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content,
      createdAt: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: content, sessionId, model: selectedModel }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const serverMessage = data?.error || "Failed to send message";
        throw new Error(serverMessage);
      }

      if (!data) {
        throw new Error("Empty response from server");
      }

      const assistantMessage: Message = {
        id: data.messageId || Date.now().toString(),
        role: "assistant",
        content: data.response,
        toolCalls: data.toolCalls?.map((tc: { name: string; result: ToolResult }) => ({
          name: tc.name,
          result: tc.result,
        })),
        hasDraft: data.hasDraft,
        createdAt: new Date(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
      if (data.sessionId) setSessionId(data.sessionId);
      if (data.modelUsed && data.modelUsed !== selectedModel) {
        setSelectedModel(data.modelUsed);
      }
    } catch (error) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Sorry, I encountered an error. Please try again.";
      const errorMessage: Message = {
        id: Date.now().toString(),
        role: "assistant",
        content: message,
        createdAt: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, sessionId, selectedModel]);

  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  }, [input, sendMessage]);

  const clearChat = useCallback(() => {
    setMessages([]);
    setSessionId(null);
  }, []);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setInput(e.target.value);
  }, []);

  const handleModelChange = useCallback((value: string) => {
    setSelectedModel(value);
  }, []);

  return (
    <div className="h-[calc(100vh-6rem)] flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary to-purple-600 flex items-center justify-center shadow-lg shadow-primary/20">
            <Bot className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold">AI Assistant</h1>
            <p className="text-xs text-muted-foreground">Your personal finance advisor</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Model Selector */}
          <Select value={selectedModel} onValueChange={handleModelChange}>
            <SelectTrigger className="h-9 text-xs gap-2 min-w-[150px]">
              <Brain className="h-3.5 w-3.5 text-primary flex-shrink-0" />
              <span className="truncate">
                {AI_MODELS.find(m => m.id === selectedModel)?.name || "Select model"}
              </span>
            </SelectTrigger>
            <SelectContent>
              {AI_MODELS.map((model) => (
                <SelectItem key={model.id} value={model.id} className="text-xs">
                  <div className="flex flex-col py-0.5">
                    <span className="font-medium">{model.name}</span>
                    <span className="text-[10px] text-muted-foreground">{model.description}</span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* History Button */}
          <Sheet open={showHistory} onOpenChange={setShowHistory}>
            <SheetTrigger asChild>
              <Button variant="outline" size="sm" className="h-9">
                <History className="h-3.5 w-3.5 mr-1.5" />
                History
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[350px] sm:w-[400px]">
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  <History className="h-5 w-5" />
                  Chat History
                </SheetTitle>
                <SheetDescription>
                  View and continue previous conversations
                </SheetDescription>
              </SheetHeader>
              <div className="mt-4">
                {isLoadingSessions ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : chatSessions.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No chat history yet</p>
                    <p className="text-xs">Start a conversation to see it here</p>
                  </div>
                ) : (
                  <ScrollArea className="h-[calc(100vh-200px)]">
                    <div className="space-y-2 pr-4">
                      {chatSessions.map((session) => (
                        <div
                          key={session.id}
                          className={`group p-3 rounded-lg border hover:bg-muted/50 transition-colors cursor-pointer ${
                            sessionId === session.id ? "bg-primary/5 border-primary/20" : ""
                          }`}
                          onClick={() => loadSession(session.id)}
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-sm truncate">
                                {session.title || "Untitled Chat"}
                              </p>
                              <p className="text-xs text-muted-foreground mt-1">
                                {session.messageCount} messages • {new Date(session.updatedAt).toLocaleDateString()}
                              </p>
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteSession(session.id);
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </div>
            </SheetContent>
          </Sheet>

          {/* Clear Chat with Confirmation */}
          {messages.length > 0 && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="sm" className="h-9 text-xs">
                  <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                  New Chat
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Start a new chat?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will clear the current conversation. Your chat history is saved and can be accessed from the History panel.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={clearChat}>
                    Start New Chat
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>

      {/* Chat Area */}
      <Card className="flex-1 flex flex-col overflow-hidden border-2">
        <ScrollArea className="flex-1 p-4" ref={scrollRef}>
          {messages.length === 0 ? (
            <WelcomeScreen onSendMessage={sendMessage} />
          ) : (
            <ChatMessages 
              messages={messages}
              followUpQuestions={followUpQuestions}
              isLoading={isLoading}
              onSendMessage={sendMessage}
            />
          )}
        </ScrollArea>

        {/* Input Area */}
        <div className="p-4 border-t bg-background/50">
          <form onSubmit={handleSubmit} className="flex gap-2">
            <div className="flex-1 relative">
              <Input
                value={input}
                onChange={handleInputChange}
                placeholder="Ask about your spending, budgets, or get insights..."
                disabled={isLoading}
                className="pr-10 h-11 rounded-xl"
              />
              <HelpCircle className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/50" />
            </div>
            <Button 
              type="submit" 
              disabled={isLoading || !input.trim()} 
              className="h-11 w-11 rounded-xl bg-gradient-to-r from-primary to-purple-600 hover:from-primary/90 hover:to-purple-600/90"
            >
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </form>
          <div className="flex items-center justify-center gap-4 mt-2">
            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
              <Brain className="h-3 w-3" />
              Using {AI_MODELS.find(m => m.id === selectedModel)?.name || "GPT-4"}
            </span>
            <Separator orientation="vertical" className="h-3" />
            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
              <Target className="h-3 w-3" />
              Always verify financial decisions
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
}

// ============================================================================
// WELCOME & CHAT SCREENS (Extracted for cleaner main component)
// ============================================================================

const WelcomeScreen = memo(function WelcomeScreen({ 
  onSendMessage 
}: { 
  onSendMessage: (msg: string) => void;
}) {
  return (
    <div className="h-full flex flex-col">
      <div className="text-center py-6">
        <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-primary/20 to-purple-600/20 flex items-center justify-center mx-auto mb-4 shadow-lg">
          <Sparkles className="h-8 w-8 text-primary" />
        </div>
        <h2 className="text-lg font-semibold mb-1">How can I help you today?</h2>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">
          Ask me about your spending, budgets, bills, or get personalized financial insights.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
        {QUESTION_CATEGORIES.map((category, idx) => (
          <div key={idx} className="space-y-2">
            <div className="flex items-center gap-2 mb-2">
              <div className={`p-1.5 rounded-lg ${category.bgColor}`}>
                <category.icon className={`h-4 w-4 ${category.color}`} />
              </div>
              <span className="font-medium text-sm">{category.title}</span>
            </div>
            <div className="space-y-1.5">
              {category.questions.map((q, qIdx) => (
                <button
                  key={qIdx}
                  onClick={() => onSendMessage(q)}
                  className="w-full text-left px-3 py-2 rounded-lg bg-muted/50 hover:bg-muted transition-colors text-sm flex items-center gap-2 group"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary transition-colors" />
                  <span className="flex-1">{q}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 p-4 rounded-xl bg-gradient-to-r from-primary/5 to-purple-500/5 border border-primary/10">
        <div className="flex items-center gap-2 mb-2">
          <Lightbulb className="h-4 w-4 text-yellow-500" />
          <span className="font-medium text-sm">Pro Tips</span>
        </div>
        <ul className="text-xs text-muted-foreground space-y-1">
          <li>• Results are shown in structured tables and charts</li>
          <li>• Click follow-up questions to dive deeper</li>
          <li>• All amounts use Indian Rupee formatting (₹)</li>
        </ul>
      </div>
    </div>
  );
});

const ChatMessages = memo(function ChatMessages({ 
  messages, 
  followUpQuestions, 
  isLoading, 
  onSendMessage 
}: { 
  messages: Message[]; 
  followUpQuestions: string[]; 
  isLoading: boolean; 
  onSendMessage: (msg: string) => void;
}) {
  return (
    <div className="space-y-4">
      {messages.map((message, idx) => (
        <div key={message.id}>
          <div className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}>
            {message.role === "assistant" && (
              <Avatar className="h-8 w-8 flex-shrink-0">
                <AvatarFallback className="bg-gradient-to-br from-primary to-purple-600">
                  <Bot className="h-4 w-4 text-white" />
                </AvatarFallback>
              </Avatar>
            )}
            <div className={`max-w-[85%] ${message.role === "user" ? "order-first" : ""}`}>
              <div
                className={`rounded-2xl ${
                  message.role === "user"
                    ? "bg-primary text-primary-foreground px-4 py-2.5 rounded-br-md"
                    : "bg-muted/50 px-4 py-3 rounded-bl-md"
                }`}
              >
                {message.role === "assistant" ? (
                  <FormattedText text={message.content} />
                ) : (
                  <p className="text-sm">{message.content}</p>
                )}
              </div>
              
              {message.toolCalls && message.toolCalls.length > 0 && (
                <div className="mt-2">
                  {message.toolCalls.map((tc, i) => (
                    <ToolResultDisplay key={i} toolCall={tc} />
                  ))}
                </div>
              )}

              {message.hasDraft && (
                <div className="mt-2 text-xs text-primary flex items-center gap-1">
                  <Sparkles className="h-3 w-3" />
                  Review the draft above
                </div>
              )}
            </div>
            {message.role === "user" && (
              <Avatar className="h-8 w-8 flex-shrink-0">
                <AvatarFallback className="bg-secondary">
                  <User className="h-4 w-4" />
                </AvatarFallback>
              </Avatar>
            )}
          </div>

          {message.role === "assistant" && idx === messages.length - 1 && followUpQuestions.length > 0 && !isLoading && (
            <div className="ml-11 mt-3">
              <div className="flex items-center gap-1.5 mb-2">
                <Zap className="h-3 w-3 text-primary" />
                <span className="text-[11px] text-muted-foreground font-medium">Continue exploring</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {followUpQuestions.map((q, i) => (
                  <FollowUpChip key={i} question={q} onClick={() => onSendMessage(q)} />
                ))}
              </div>
            </div>
          )}
        </div>
      ))}
      
      {isLoading && <LoadingIndicator />}
    </div>
  );
});
