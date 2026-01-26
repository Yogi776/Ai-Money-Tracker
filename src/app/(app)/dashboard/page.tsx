"use client";

import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, startOfMonth, endOfMonth, differenceInDays } from "date-fns";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { formatINR } from "@/lib/utils";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  Loader2,
  Wallet,
  PiggyBank,
  CreditCard,
  Receipt,
  AlertTriangle,
  CheckCircle2,
  Target,
  Zap,
  TrendingUp as TrendUp,
  BarChart3,
  PieChart as PieChartIcon,
  Activity,
  Lightbulb,
  IndianRupee,
  Repeat,
  ShoppingCart,
  Utensils,
  Car,
  Home,
  Smartphone,
  Gift,
  Heart,
  Sparkles,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  Legend,
  LineChart,
  Line,
  ComposedChart,
} from "recharts";

const COLORS = [
  "#8b5cf6", "#06b6d4", "#22c55e", "#f97316", "#ec4899",
  "#eab308", "#3b82f6", "#ef4444", "#14b8a6", "#a855f7",
];

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  "Groceries": <ShoppingCart className="h-4 w-4" />,
  "Food": <Utensils className="h-4 w-4" />,
  "Swiggy/Zomato": <Utensils className="h-4 w-4" />,
  "Fuel": <Car className="h-4 w-4" />,
  "Transport": <Car className="h-4 w-4" />,
  "Rent": <Home className="h-4 w-4" />,
  "Mobile": <Smartphone className="h-4 w-4" />,
  "Internet": <Smartphone className="h-4 w-4" />,
  "Shopping": <ShoppingCart className="h-4 w-4" />,
  "Festival": <Gift className="h-4 w-4" />,
  "Medical": <Heart className="h-4 w-4" />,
};

async function fetchDashboardData(range: string, useFiscalYear: boolean) {
  const params = new URLSearchParams({
    range,
    fiscalYear: useFiscalYear.toString(),
  });
  const res = await fetch(`/api/dashboard/summary?${params}`);
  if (!res.ok) throw new Error("Failed to fetch dashboard data");
  return res.json();
}

// Financial Health Score Calculator
function calculateHealthScore(data: {
  totalSpend: number;
  recurringTotal: number;
  nonRecurringTotal: number;
  comparison: { percentChange: number };
  topCategories: Array<{ name: string; total: number; percentage: number }>;
}): { score: number; grade: string; color: string; tips: string[] } {
  let score = 100;
  const tips: string[] = [];

  // Penalize if spending increased significantly
  if (data.comparison.percentChange > 20) {
    score -= 15;
    tips.push("Spending increased significantly from last period");
  } else if (data.comparison.percentChange > 10) {
    score -= 8;
  } else if (data.comparison.percentChange < -10) {
    score += 5; // Bonus for reducing spending
  }

  // Check if non-recurring is too high (>60% of total)
  const nonRecurringRatio = data.nonRecurringTotal / (data.totalSpend || 1);
  if (nonRecurringRatio > 0.7) {
    score -= 10;
    tips.push("High variable spending - consider setting category budgets");
  }

  // Check category concentration (if one category >40%)
  const topCategory = data.topCategories[0];
  if (topCategory && topCategory.percentage > 40) {
    score -= 10;
    tips.push(`${topCategory.name} is ${topCategory.percentage}% of spending - review for optimization`);
  }

  // Ensure score is between 0-100
  score = Math.max(0, Math.min(100, score));

  let grade: string;
  let color: string;
  if (score >= 80) { grade = "Excellent"; color = "text-green-500"; }
  else if (score >= 60) { grade = "Good"; color = "text-blue-500"; }
  else if (score >= 40) { grade = "Fair"; color = "text-yellow-500"; }
  else { grade = "Needs Attention"; color = "text-red-500"; }

  if (tips.length === 0) {
    tips.push("Great job! Your spending patterns look healthy");
  }

  return { score, grade, color, tips };
}

// Savings Insights Calculator
function calculateSavingsInsights(data: {
  topCategories: Array<{ name: string; total: number; percentage: number }>;
  totalSpend: number;
}): Array<{ category: string; potential: number; tip: string }> {
  const insights: Array<{ category: string; potential: number; tip: string }> = [];
  
  const savingsTips: Record<string, { threshold: number; savingsPercent: number; tip: string }> = {
    "Swiggy/Zomato": { threshold: 5000, savingsPercent: 30, tip: "Cook at home 2x more per week" },
    "Shopping": { threshold: 10000, savingsPercent: 25, tip: "Wait 48 hours before non-essential purchases" },
    "Clothing": { threshold: 8000, savingsPercent: 30, tip: "Shop during sales or use cashback apps" },
    "Festival": { threshold: 15000, savingsPercent: 20, tip: "Set a festival budget in advance" },
    "Entertainment": { threshold: 3000, savingsPercent: 40, tip: "Review and cancel unused subscriptions" },
    "OTT": { threshold: 1500, savingsPercent: 50, tip: "Share family plans or rotate subscriptions" },
  };

  data.topCategories.forEach((cat) => {
    const tip = savingsTips[cat.name];
    if (tip && cat.total > tip.threshold) {
      insights.push({
        category: cat.name,
        potential: Math.round(cat.total * tip.savingsPercent / 100),
        tip: tip.tip,
      });
    }
  });

  return insights.slice(0, 3);
}

export default function DashboardPage() {
  const [range, setRange] = useState<"month" | "quarter" | "year">("month");
  const [useFiscalYear, setUseFiscalYear] = useState(true);

  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboard", range, useFiscalYear],
    queryFn: () => fetchDashboardData(range, useFiscalYear),
  });

  const summary = data?.data;

  // Calculate derived metrics
  const healthScore = useMemo(() => {
    if (!summary) return null;
    return calculateHealthScore(summary);
  }, [summary]);

  const savingsInsights = useMemo(() => {
    if (!summary) return [];
    return calculateSavingsInsights(summary);
  }, [summary]);

  const dailyAverage = useMemo(() => {
    if (!summary?.dailySpend) return 0;
    const daysWithSpend = summary.dailySpend.filter((d: { total: number }) => d.total > 0).length;
    return daysWithSpend > 0 ? summary.totalSpend / daysWithSpend : 0;
  }, [summary]);

  const projectedMonthEnd = useMemo(() => {
    if (!summary || range !== "month") return null;
    const now = new Date();
    const daysInMonth = differenceInDays(endOfMonth(now), startOfMonth(now)) + 1;
    const daysPassed = differenceInDays(now, startOfMonth(now)) + 1;
    const dailyRate = summary.totalSpend / daysPassed;
    return dailyRate * daysInMonth;
  }, [summary, range]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-2" />
          <p className="text-muted-foreground">Loading your financial insights...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <AlertTriangle className="h-12 w-12 text-destructive mx-auto mb-4" />
        <p className="text-muted-foreground">Failed to load dashboard data</p>
        <Button variant="outline" className="mt-4" onClick={() => window.location.reload()}>
          Try Again
        </Button>
      </div>
    );
  }

  const TrendIcon = summary?.comparison?.trend === "up" 
    ? TrendingUp 
    : summary?.comparison?.trend === "down" 
    ? TrendingDown 
    : Minus;

  const trendColor = summary?.comparison?.trend === "up"
    ? "text-red-500"
    : summary?.comparison?.trend === "down"
    ? "text-green-500"
    : "text-muted-foreground";

  const trendBg = summary?.comparison?.trend === "up"
    ? "bg-red-500/10"
    : summary?.comparison?.trend === "down"
    ? "bg-green-500/10"
    : "bg-muted";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            {summary?.period?.label}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Tabs value={range} onValueChange={(v) => setRange(v as typeof range)}>
            <TabsList>
              <TabsTrigger value="month">Month</TabsTrigger>
              <TabsTrigger value="quarter">Quarter</TabsTrigger>
              <TabsTrigger value="year">Year</TabsTrigger>
            </TabsList>
          </Tabs>
          <Button
            variant={useFiscalYear ? "secondary" : "outline"}
            size="sm"
            onClick={() => setUseFiscalYear(!useFiscalYear)}
            className="hidden sm:flex"
          >
            <Calendar className="h-4 w-4 mr-1" />
            FY
          </Button>
        </div>
      </div>

      {/* Financial Health Score Card */}
      {healthScore && (
        <Card className="bg-gradient-to-r from-primary/5 via-primary/10 to-purple-500/10 border-primary/20">
          <CardContent className="pt-6">
            <div className="flex flex-col md:flex-row md:items-center gap-6">
              <div className="flex items-center gap-4">
                <div className="relative">
                  <svg className="w-24 h-24 transform -rotate-90">
                    <circle
                      cx="48" cy="48" r="40"
                      stroke="currentColor"
                      strokeWidth="8"
                      fill="none"
                      className="text-muted/20"
                    />
                    <circle
                      cx="48" cy="48" r="40"
                      stroke="currentColor"
                      strokeWidth="8"
                      fill="none"
                      strokeDasharray={`${healthScore.score * 2.51} 251`}
                      className={healthScore.color.replace('text-', 'text-')}
                      style={{ stroke: healthScore.score >= 80 ? '#22c55e' : healthScore.score >= 60 ? '#3b82f6' : healthScore.score >= 40 ? '#eab308' : '#ef4444' }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center">
                      <span className="text-2xl font-bold">{healthScore.score}</span>
                      <span className="text-xs text-muted-foreground block">/ 100</span>
                    </div>
                  </div>
                </div>
                <div>
                  <h3 className="text-lg font-semibold flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-primary" />
                    Financial Health Score
                  </h3>
                  <p className={`text-sm font-medium ${healthScore.color}`}>{healthScore.grade}</p>
                </div>
              </div>
              <Separator orientation="vertical" className="h-16 hidden md:block" />
              <div className="flex-1 space-y-2">
                <p className="text-sm font-medium flex items-center gap-2">
                  <Lightbulb className="h-4 w-4 text-yellow-500" />
                  Insights & Tips
                </p>
                <ul className="text-sm text-muted-foreground space-y-1">
                  {healthScore.tips.map((tip, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-primary">•</span>
                      {tip}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Key Metrics Row */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {/* Total Spend */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Spend</CardTitle>
            <div className={`p-2 rounded-full ${trendBg}`}>
              <TrendIcon className={`h-4 w-4 ${trendColor}`} />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatINR(summary?.totalSpend || 0)}</div>
            <div className={`text-xs ${trendColor} flex items-center mt-1`}>
              {summary?.comparison?.trend === "up" ? (
                <ArrowUpRight className="h-3 w-3 mr-1" />
              ) : summary?.comparison?.trend === "down" ? (
                <ArrowDownRight className="h-3 w-3 mr-1" />
              ) : null}
              {Math.abs(summary?.comparison?.percentChange || 0)}% vs previous {range}
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Previous: {formatINR(summary?.comparison?.previousTotal || 0)}
            </p>
          </CardContent>
        </Card>

        {/* Daily Average */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Daily Average</CardTitle>
            <div className="p-2 rounded-full bg-blue-500/10">
              <Activity className="h-4 w-4 text-blue-500" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatINR(dailyAverage)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Based on {summary?.transactionCount || 0} transactions
            </p>
            {projectedMonthEnd && range === "month" && (
              <p className="text-xs text-orange-500 mt-2 flex items-center">
                <Target className="h-3 w-3 mr-1" />
                Month-end projection: {formatINR(projectedMonthEnd)}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Recurring Expenses */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Fixed Expenses</CardTitle>
            <div className="p-2 rounded-full bg-purple-500/10">
              <Repeat className="h-4 w-4 text-purple-500" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatINR(summary?.recurringTotal || 0)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              EMI, Rent, Subscriptions, Bills
            </p>
            <div className="mt-2">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-muted-foreground">% of Total</span>
                <span className="font-medium">
                  {summary?.totalSpend > 0 ? Math.round((summary?.recurringTotal / summary?.totalSpend) * 100) : 0}%
                </span>
              </div>
              <Progress 
                value={summary?.totalSpend > 0 ? (summary?.recurringTotal / summary?.totalSpend) * 100 : 0} 
                className="h-1.5"
              />
            </div>
          </CardContent>
        </Card>

        {/* Variable Expenses */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Variable Spend</CardTitle>
            <div className="p-2 rounded-full bg-orange-500/10">
              <ShoppingCart className="h-4 w-4 text-orange-500" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatINR(summary?.nonRecurringTotal || 0)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Food, Shopping, Transport, etc.
            </p>
            <div className="mt-2">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-muted-foreground">% of Total</span>
                <span className="font-medium">
                  {summary?.totalSpend > 0 ? Math.round((summary?.nonRecurringTotal / summary?.totalSpend) * 100) : 0}%
                </span>
              </div>
              <Progress 
                value={summary?.totalSpend > 0 ? (summary?.nonRecurringTotal / summary?.totalSpend) * 100 : 0} 
                className="h-1.5 [&>div]:bg-orange-500"
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Savings Potential Card */}
      {savingsInsights.length > 0 && (
        <Card className="border-green-500/30 bg-green-500/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <PiggyBank className="h-5 w-5 text-green-500" />
              Savings Potential
              <Badge variant="secondary" className="ml-2 bg-green-500/20 text-green-600">
                Up to {formatINR(savingsInsights.reduce((sum, i) => sum + i.potential, 0))}
              </Badge>
            </CardTitle>
            <CardDescription>Areas where you can optimize spending</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-3">
              {savingsInsights.map((insight, i) => (
                <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-background border">
                  <div className="p-2 rounded-full bg-green-500/10">
                    {CATEGORY_ICONS[insight.category] || <Wallet className="h-4 w-4 text-green-500" />}
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-sm">{insight.category}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{insight.tip}</p>
                    <p className="text-sm font-semibold text-green-600 mt-1">
                      Save ~{formatINR(insight.potential)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Charts Row */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Spending Trend Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-primary" />
              Spending Trend
            </CardTitle>
            <CardDescription>Daily spending pattern with cumulative view</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={summary?.dailySpend || []}>
                  <defs>
                    <linearGradient id="colorSpend" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(value) => format(new Date(value), "d")}
                    className="text-xs"
                  />
                  <YAxis
                    tickFormatter={(value) => `₹${(value / 1000).toFixed(0)}k`}
                    className="text-xs"
                  />
                  <Tooltip
                    formatter={(value: number, name: string) => [
                      formatINR(value),
                      name === "total" ? "Daily Spend" : "Cumulative",
                    ]}
                    labelFormatter={(label) => format(new Date(label), "EEE, MMM d")}
                    contentStyle={{ borderRadius: "8px", border: "1px solid hsl(var(--border))" }}
                  />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="#8b5cf6"
                    fillOpacity={1}
                    fill="url(#colorSpend)"
                    name="total"
                  />
                  <Line
                    type="monotone"
                    dataKey="count"
                    stroke="#06b6d4"
                    strokeWidth={2}
                    dot={false}
                    yAxisId={0}
                    hide
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <div className="flex items-center justify-center gap-6 mt-4 text-xs">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded bg-primary" />
                <span className="text-muted-foreground">Daily Spend</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">Highest:</span>
                <span className="font-medium">
                  {formatINR(Math.max(...(summary?.dailySpend || []).map((d: { total: number }) => d.total)))}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Category Donut Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PieChartIcon className="h-5 w-5 text-primary" />
              Category Breakdown
            </CardTitle>
            <CardDescription>Where your money is going</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] flex items-center">
              <div className="w-1/2 h-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary?.topCategories || []}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={90}
                      paddingAngle={2}
                      dataKey="total"
                      nameKey="name"
                    >
                      {(summary?.topCategories || []).map((entry: { name: string }, index: number) => (
                        <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number) => formatINR(value)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-1/2 space-y-2 pl-4">
                {(summary?.topCategories || []).slice(0, 6).map((cat: { name: string; total: number; percentage: number }, index: number) => (
                  <div key={cat.name} className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded-full flex-shrink-0"
                      style={{ backgroundColor: COLORS[index % COLORS.length] }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-sm truncate">{cat.name}</span>
                        <span className="text-xs text-muted-foreground ml-2">{cat.percentage}%</span>
                      </div>
                      <p className="text-xs font-medium">{formatINR(cat.total)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Analysis Row */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Top Categories with Progress */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" />
              Category Analysis
            </CardTitle>
            <CardDescription>Detailed breakdown with comparison to average</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {(summary?.topCategories || []).slice(0, 8).map((cat: { name: string; total: number; percentage: number; count?: number; color?: string }, index: number) => {
              const avgPerTransaction = cat.count ? cat.total / cat.count : 0;
              return (
                <div key={cat.name} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center"
                        style={{ backgroundColor: `${COLORS[index % COLORS.length]}20` }}
                      >
                        {CATEGORY_ICONS[cat.name] || (
                          <Wallet className="h-4 w-4" style={{ color: COLORS[index % COLORS.length] }} />
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-sm">{cat.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {cat.count || 0} transactions • Avg: {formatINR(avgPerTransaction)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{formatINR(cat.total)}</p>
                      <p className="text-xs text-muted-foreground">{cat.percentage}%</p>
                    </div>
                  </div>
                  <Progress 
                    value={cat.percentage} 
                    className="h-2"
                    style={{ 
                      // @ts-ignore
                      '--progress-background': COLORS[index % COLORS.length] 
                    }}
                  />
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Payment Mode Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-primary" />
              Payment Methods
            </CardTitle>
            <CardDescription>How you pay</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[200px] mb-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={Object.entries(summary?.paymentModeBreakdown || {})
                    .map(([name, value]) => ({
                      name: name.replace("_", " "),
                      value: value as number,
                    }))
                    .sort((a, b) => b.value - a.value)}
                  layout="vertical"
                >
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis
                    type="number"
                    tickFormatter={(value) => `₹${(value / 1000).toFixed(0)}k`}
                    className="text-xs"
                  />
                  <YAxis type="category" dataKey="name" width={80} className="text-xs" />
                  <Tooltip formatter={(value: number) => formatINR(value)} />
                  <Bar dataKey="value" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2">
              {Object.entries(summary?.paymentModeBreakdown || {})
                .sort(([, a], [, b]) => (b as number) - (a as number))
                .slice(0, 3)
                .map(([mode, amount]) => (
                  <div key={mode} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      {mode === "UPI" && <Smartphone className="h-4 w-4 text-green-500" />}
                      {mode === "CREDIT_CARD" && <CreditCard className="h-4 w-4 text-blue-500" />}
                      {mode === "CASH" && <IndianRupee className="h-4 w-4 text-yellow-500" />}
                      {mode === "DEBIT_CARD" && <CreditCard className="h-4 w-4 text-purple-500" />}
                      {!["UPI", "CREDIT_CARD", "CASH", "DEBIT_CARD"].includes(mode) && (
                        <Wallet className="h-4 w-4 text-muted-foreground" />
                      )}
                      <span>{mode.replace("_", " ")}</span>
                    </div>
                    <span className="font-medium">{formatINR(amount as number)}</span>
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Stats Footer */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            <div className="p-4 rounded-lg bg-muted/50">
              <Receipt className="h-5 w-5 mx-auto mb-2 text-muted-foreground" />
              <p className="text-2xl font-bold">{summary?.transactionCount || 0}</p>
              <p className="text-xs text-muted-foreground">Total Transactions</p>
            </div>
            <div className="p-4 rounded-lg bg-muted/50">
              <Target className="h-5 w-5 mx-auto mb-2 text-muted-foreground" />
              <p className="text-2xl font-bold">{formatINR(summary?.averageTransaction || 0)}</p>
              <p className="text-xs text-muted-foreground">Average Transaction</p>
            </div>
            <div className="p-4 rounded-lg bg-muted/50">
              <Zap className="h-5 w-5 mx-auto mb-2 text-muted-foreground" />
              <p className="text-2xl font-bold">
                {formatINR(Math.max(...(summary?.dailySpend || [{ total: 0 }]).map((d: { total: number }) => d.total)))}
              </p>
              <p className="text-xs text-muted-foreground">Highest Single Day</p>
            </div>
            <div className="p-4 rounded-lg bg-muted/50">
              <BarChart3 className="h-5 w-5 mx-auto mb-2 text-muted-foreground" />
              <p className="text-2xl font-bold">{(summary?.topCategories || []).length}</p>
              <p className="text-xs text-muted-foreground">Active Categories</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
