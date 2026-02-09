'use client';

import { useCallback, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TrendingUp, TrendingDown, Wallet, Percent, ArrowUp, ArrowDown, ArrowRight, AlertTriangle } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  LineChart,
  Line,
  Area,
  AreaChart,
  ReferenceLine,
} from 'recharts';
import dynamic from 'next/dynamic';
import {
  PeriodFilter,
  getDateRange,
} from '@/components/dashboard';
import type { PeriodType, DateRange } from '@/components/dashboard';

// Lazy load heavy chart/analysis components for better initial page load
const SpendingInsights = dynamic(() => import('@/components/dashboard').then(m => ({ default: m.SpendingInsights })), { ssr: false });
const UpcomingRecurring = dynamic(() => import('@/components/dashboard').then(m => ({ default: m.UpcomingRecurring })), { ssr: false });
const ForecastCard = dynamic(() => import('@/components/dashboard').then(m => ({ default: m.ForecastCard })), { ssr: false });
const SavingsTrend = dynamic(() => import('@/components/dashboard').then(m => ({ default: m.SavingsTrend })), { ssr: false });
const DayOfWeekChart = dynamic(() => import('@/components/dashboard').then(m => ({ default: m.DayOfWeekChart })), { ssr: false });
const IncomeExpenseCompare = dynamic(() => import('@/components/dashboard').then(m => ({ default: m.IncomeExpenseCompare })), { ssr: false });

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];

export default function DashboardPage() {
  const router = useRouter();
  
  // Period filter state
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodType>('this_month');
  const [dateRange, setDateRange] = useState<DateRange>(() => getDateRange('this_month'));

  const handlePeriodChange = useCallback((period: PeriodType, range: DateRange) => {
    setSelectedPeriod(period);
    setDateRange(range);
  }, []);

  // Current period data with date range filtering
  const { data: summaryData, isLoading: summaryLoading, isError: summaryError } = useQuery({
    queryKey: ['summary', dateRange.from.toISOString(), dateRange.to.toISOString()],
    queryFn: () => api.getSummary({ 
      period: 'monthly',
      from: dateRange.from.toISOString(),
      to: dateRange.to.toISOString(),
    }),
    staleTime: 2 * 60 * 1000, // 2 minutes - summary data updates frequently
  });

  const { data: categoriesData, isLoading: categoriesLoading, isError: categoriesError } = useQuery({
    queryKey: ['categories-breakdown', dateRange.from.toISOString(), dateRange.to.toISOString()],
    queryFn: () => api.getCategoryBreakdown({ 
      type: 'expense',
      from: dateRange.from.toISOString(),
      to: dateRange.to.toISOString(),
    }),
    staleTime: 5 * 60 * 1000, // 5 minutes - categories are relatively stable
  });

  // Trends always shows last 12 months regardless of period filter
  const { data: trendsData, isLoading: trendsLoading, isError: trendsError } = useQuery({
    queryKey: ['trends'],
    queryFn: () => api.getTrends({ interval: 'month' }),
    staleTime: 10 * 60 * 1000, // 10 minutes - trends change slowly
  });

  const { data: forecastData, isLoading: forecastLoading } = useQuery({
    queryKey: ['forecast'],
    queryFn: () => api.getLatestForecast(),
    staleTime: 10 * 60 * 1000, // 10 minutes - forecasts are computed periodically
  });

  const { data: recurringData, isLoading: recurringLoading } = useQuery({
    queryKey: ['recurring'],
    queryFn: () => api.getRecurringRules(),
    staleTime: 5 * 60 * 1000, // 5 minutes - recurring rules rarely change
  });

  // Get recent transactions for day-of-week analysis (reduced from 500 to 50 for performance)
  const { data: transactionsData, isLoading: transactionsLoading } = useQuery({
    queryKey: ['transactions-dashboard', dateRange.from.toISOString(), dateRange.to.toISOString()],
    queryFn: () => api.getTransactions({ 
      limit: 50,
      from: dateRange.from.toISOString(),
      to: dateRange.to.toISOString(),
    }),
    staleTime: 2 * 60 * 1000, // 2 minutes - recent transactions for chart
  });

  // Calculate aggregated totals for the selected period
  const { currentPeriod, previousPeriod, comparisons } = useMemo(() => {
    const summary = summaryData?.summary || [];
    
    // For quarterly/yearly views, aggregate all periods in the range
    const aggregatePeriods = (periods: typeof summary) => {
      if (periods.length === 0) return null;
      return {
        period: `${periods[0]?.period} - ${periods[periods.length - 1]?.period}`,
        totalIncome: periods.reduce((sum, p) => sum + (p.totalIncome || 0), 0),
        totalExpense: periods.reduce((sum, p) => sum + (p.totalExpense || 0), 0),
        netSavings: periods.reduce((sum, p) => sum + (p.netSavings || 0), 0),
        transactionCount: periods.reduce((sum, p) => sum + (p.transactionCount || 0), 0),
      };
    };
    
    // Aggregate all periods in the current selection
    const current = aggregatePeriods(summary);
    
    // For comparison, we don't have previous period data when aggregating
    // So we'll use the trends data for month-over-month comparison instead
    const previous = summary.length >= 2 ? summary[summary.length - 2] : null;

    const calcChange = (curr: number, prev: number) => {
      if (!prev || prev === 0) return curr > 0 ? 100 : 0;
      return Math.round(((curr - prev) / prev) * 100);
    };

    return {
      currentPeriod: current,
      previousPeriod: previous,
      comparisons: {
        income: calcChange(current?.totalIncome || 0, previous?.totalIncome || 0),
        expense: calcChange(current?.totalExpense || 0, previous?.totalExpense || 0),
        savings: calcChange(current?.netSavings || 0, previous?.netSavings || 0),
      },
    };
  }, [summaryData]);

  // Savings rate calculation
  const savingsRate = useMemo(() => {
    if (!currentPeriod?.totalIncome || currentPeriod.totalIncome === 0) return 0;
    return Math.round((currentPeriod.netSavings / currentPeriod.totalIncome) * 100);
  }, [currentPeriod]);

  const getSavingsRateLabel = (rate: number) => {
    if (rate >= 30) return { text: 'Excellent!', color: 'text-green-600' };
    if (rate >= 20) return { text: 'Good', color: 'text-emerald-600' };
    if (rate >= 10) return { text: 'Fair', color: 'text-amber-600' };
    if (rate > 0) return { text: 'Needs work', color: 'text-orange-600' };
    return { text: 'In deficit', color: 'text-red-600' };
  };

  const savingsLabel = getSavingsRateLabel(savingsRate);

  // Always calculate this month vs last month comparison from trends data
  const monthComparison = useMemo(() => {
    const trends = trendsData?.trends || [];
    if (trends.length < 2) return null;
    
    // Get current month (YYYY-MM format)
    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthStr = `${lastMonth.getFullYear()}-${String(lastMonth.getMonth() + 1).padStart(2, '0')}`;
    
    const thisMonthData = trends.find(t => t.period === currentMonthStr);
    const lastMonthData = trends.find(t => t.period === lastMonthStr);
    
    const calcChange = (curr: number, prev: number) => {
      if (!prev || prev === 0) return curr > 0 ? 100 : 0;
      return Math.round(((curr - prev) / prev) * 100);
    };
    
    return {
      thisMonth: {
        period: currentMonthStr,
        income: thisMonthData?.income || 0,
        expense: thisMonthData?.expense || 0,
        net: thisMonthData?.net || 0,
      },
      lastMonth: {
        period: lastMonthStr,
        income: lastMonthData?.income || 0,
        expense: lastMonthData?.expense || 0,
        net: lastMonthData?.net || 0,
      },
      changes: {
        income: calcChange(thisMonthData?.income || 0, lastMonthData?.income || 0),
        expense: calcChange(thisMonthData?.expense || 0, lastMonthData?.expense || 0),
        net: calcChange(thisMonthData?.net || 0, lastMonthData?.net || 0),
      }
    };
  }, [trendsData]);

  const renderChangeIndicator = useCallback((change: number, inverseColors = false) => {
    if (change === 0) return null;
    const isPositive = change > 0;
    const color = inverseColors
      ? isPositive ? 'text-red-500' : 'text-green-500'
      : isPositive ? 'text-green-500' : 'text-red-500';
    const Icon = isPositive ? ArrowUp : ArrowDown;
    
    return (
      <span className={`flex items-center gap-0.5 text-xs ${color}`}>
        <Icon className="h-3 w-3" />
        {Math.abs(change)}%
      </span>
    );
  }, []);

  return (
    <div className="space-y-6">
      {/* Header with Period Filter */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
            Spend Analytics
          </h1>
          <p className="text-muted-foreground">Track smarter. Save better. Grow faster.</p>
        </div>
        <PeriodFilter
          selectedPeriod={selectedPeriod}
          onPeriodChange={handlePeriodChange}
          customRange={selectedPeriod === 'custom' ? { from: dateRange.from, to: dateRange.to } : undefined}
        />
      </div>

      {/* Error banner */}
      {(summaryError || categoriesError || trendsError) && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 flex items-center gap-3">
          <AlertTriangle className="h-5 w-5 text-red-500 shrink-0" />
          <p className="text-sm text-red-700 dark:text-red-400">
            Some data failed to load. Please refresh the page or try again later.
          </p>
        </div>
      )}

      {/* Summary Cards with Comparisons */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Income</CardTitle>
            <TrendingUp className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            {summaryLoading ? (
              <div className="space-y-2">
                <div className="h-8 w-32 bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
                <div className="h-4 w-20 bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
              </div>
            ) : (
              <>
                <div className="text-2xl font-bold text-green-600">
                  {formatCurrency(currentPeriod?.totalIncome || 0)}
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">{dateRange.label}</p>
                  {renderChangeIndicator(comparisons.income)}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Expenses</CardTitle>
            <TrendingDown className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            {summaryLoading ? (
              <div className="space-y-2">
                <div className="h-8 w-32 bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
                <div className="h-4 w-20 bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
              </div>
            ) : (
              <>
                <div className="text-2xl font-bold text-red-600">
                  {formatCurrency(currentPeriod?.totalExpense || 0)}
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">{dateRange.label}</p>
                  {renderChangeIndicator(comparisons.expense, true)}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Net Savings</CardTitle>
            <Wallet className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            {summaryLoading ? (
              <div className="space-y-2">
                <div className="h-8 w-32 bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
                <div className="h-4 w-20 bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
              </div>
            ) : (
              <>
                <div className={`text-2xl font-bold ${(currentPeriod?.netSavings || 0) >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                  {formatCurrency(currentPeriod?.netSavings || 0)}
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">{dateRange.label}</p>
                  {renderChangeIndicator(comparisons.savings)}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Savings Rate</CardTitle>
            <Percent className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            {summaryLoading ? (
              <div className="space-y-2">
                <div className="h-8 w-16 bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
                <div className="h-4 w-20 bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
              </div>
            ) : (
              <>
                <div className={`text-2xl font-bold ${savingsLabel.color}`}>
                  {savingsRate}%
                </div>
                <p className={`text-xs ${savingsLabel.color}`}>
                  {savingsLabel.text}
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Month-over-Month Comparison - Clean Table Layout */}
      {monthComparison && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Month Comparison</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-2 font-medium text-muted-foreground">Category</th>
                    <th className="text-right py-3 px-2 font-medium text-muted-foreground">
                      {monthComparison.lastMonth.period}
                    </th>
                    <th className="text-right py-3 px-2 font-medium text-muted-foreground">
                      {monthComparison.thisMonth.period}
                    </th>
                    <th className="text-right py-3 px-2 font-medium text-muted-foreground">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {/* Income Row */}
                  <tr className="border-b hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-4 px-2">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-green-500" />
                        <span className="font-medium">Income</span>
                      </div>
                    </td>
                    <td className="text-right py-4 px-2 font-semibold text-green-600">
                      {formatCurrency(monthComparison.lastMonth.income)}
                    </td>
                    <td className="text-right py-4 px-2 font-semibold text-green-600">
                      {formatCurrency(monthComparison.thisMonth.income)}
                    </td>
                    <td className="text-right py-4 px-2">
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-sm font-medium ${
                        monthComparison.changes.income >= 0 
                          ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                          : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                      }`}>
                        {monthComparison.changes.income >= 0 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
                        {Math.abs(monthComparison.changes.income)}%
                      </span>
                    </td>
                  </tr>
                  {/* Expense Row */}
                  <tr className="border-b hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-4 px-2">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-red-500" />
                        <span className="font-medium">Expenses</span>
                      </div>
                    </td>
                    <td className="text-right py-4 px-2 font-semibold text-red-600">
                      {formatCurrency(monthComparison.lastMonth.expense)}
                    </td>
                    <td className="text-right py-4 px-2 font-semibold text-red-600">
                      {formatCurrency(monthComparison.thisMonth.expense)}
                    </td>
                    <td className="text-right py-4 px-2">
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-sm font-medium ${
                        monthComparison.changes.expense <= 0 
                          ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                          : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                      }`}>
                        {monthComparison.changes.expense >= 0 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
                        {Math.abs(monthComparison.changes.expense)}%
                      </span>
                    </td>
                  </tr>
                  {/* Net Savings Row */}
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-4 px-2">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-blue-500" />
                        <span className="font-medium">Net Savings</span>
                      </div>
                    </td>
                    <td className={`text-right py-4 px-2 font-semibold ${monthComparison.lastMonth.net >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                      {formatCurrency(monthComparison.lastMonth.net)}
                    </td>
                    <td className={`text-right py-4 px-2 font-semibold ${monthComparison.thisMonth.net >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                      {formatCurrency(monthComparison.thisMonth.net)}
                    </td>
                    <td className="text-right py-4 px-2">
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-sm font-medium ${
                        monthComparison.changes.net >= 0 
                          ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                          : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                      }`}>
                        {monthComparison.changes.net >= 0 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
                        {Math.abs(monthComparison.changes.net)}%
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Income vs Expense Comparison for Selected Period */}
      <IncomeExpenseCompare
        totalIncome={currentPeriod?.totalIncome || 0}
        totalExpense={currentPeriod?.totalExpense || 0}
        previousIncome={previousPeriod?.totalIncome}
        previousExpense={previousPeriod?.totalExpense}
        isLoading={summaryLoading}
      />

      {/* Income vs Expenses Trend - Full Width Line Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Income vs Expenses Trend</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[300px]">
            {trendsLoading ? (
              <div className="h-full flex items-center justify-center">
                <div className="animate-pulse text-muted-foreground">Loading chart...</div>
              </div>
            ) : trendsData?.trends && trendsData.trends.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendsData.trends.slice(-12)}>
                  <defs>
                    <linearGradient id="incomeGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="expenseGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-700" />
                  <XAxis 
                    dataKey="period" 
                    tick={{ fontSize: 12 }}
                    tickFormatter={(value) => {
                      const parts = value.split('-');
                      return parts.length === 2 ? `${parts[1]}/${parts[0].slice(2)}` : value;
                    }}
                  />
                  <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `₹${(v/1000).toFixed(0)}k`} />
                  <Tooltip 
                    formatter={(value: number) => formatCurrency(value)}
                    labelFormatter={(label) => `Period: ${label}`}
                    contentStyle={{
                      backgroundColor: 'var(--background)',
                      border: '1px solid var(--border)',
                      borderRadius: '8px',
                    }}
                  />
                  <Legend />
                  <Area 
                    type="monotone" 
                    dataKey="income" 
                    stroke="#10b981" 
                    strokeWidth={2}
                    fill="url(#incomeGradient)" 
                    name="Income"
                    dot={{ fill: '#10b981', strokeWidth: 2, r: 4 }}
                    activeDot={{ r: 6, stroke: '#10b981', strokeWidth: 2 }}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="expense" 
                    stroke="#ef4444" 
                    strokeWidth={2}
                    fill="url(#expenseGradient)" 
                    name="Expense"
                    dot={{ fill: '#ef4444', strokeWidth: 2, r: 4 }}
                    activeDot={{ r: 6, stroke: '#ef4444', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-muted-foreground">
                No data available for the selected period
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Savings Trend & Category Breakdown Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Savings Trend */}
        <SavingsTrend
          data={trendsData?.trends || []}
          isLoading={trendsLoading}
        />

        {/* Category Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle>Expenses by Category</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[320px]">
              {categoriesLoading ? (
                <div className="h-full flex items-center justify-center">
                  <div className="animate-pulse text-muted-foreground">Loading chart...</div>
                </div>
              ) : categoriesData?.categories && categoriesData.categories.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoriesData.categories.slice(0, 8)}
                      dataKey="total"
                      nameKey="categoryName"
                      cx="50%"
                      cy="40%"
                      innerRadius={45}
                      outerRadius={80}
                      paddingAngle={2}
                      className="cursor-pointer"
                      onClick={(data) => {
                        if (data?.categoryId) {
                          router.push(`/transactions?categoryId=${data.categoryId}`);
                        }
                      }}
                    >
                      {categoriesData.categories.slice(0, 8).map((_, index) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={COLORS[index % COLORS.length]}
                          className="cursor-pointer hover:opacity-80 transition-opacity"
                        />
                      ))}
                    </Pie>
                    <Tooltip 
                      formatter={(value: number) => formatCurrency(value)}
                      contentStyle={{ 
                        backgroundColor: 'var(--background)', 
                        border: '1px solid var(--border)',
                        borderRadius: '8px'
                      }}
                    />
                    <Legend 
                      layout="horizontal" 
                      align="center" 
                      verticalAlign="bottom"
                      wrapperStyle={{ paddingTop: '10px' }}
                      formatter={(value, entry) => {
                        const item = categoriesData.categories.find(c => c.categoryName === value);
                        return (
                          <span className="text-xs">
                            {value} ({item?.percentage || 0}%)
                          </span>
                        );
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  No expense data for the selected period
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Day of Week & Top Merchants Row */}
      {/* Spending by Week & Spending Insights Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Spending by Week Chart */}
        <DayOfWeekChart
          transactions={transactionsData?.transactions || []}
          isLoading={transactionsLoading}
        />

        {/* Spending Insights */}
        <SpendingInsights
          categories={categoriesData?.categories || []}
          previousCategories={undefined}
          totalExpense={currentPeriod?.totalExpense || 0}
        />
      </div>

      {/* Upcoming Recurring - Full Width */}
      <UpcomingRecurring 
        rules={recurringData?.rules || []} 
        isLoading={recurringLoading}
      />

      {/* Forecast Card */}
      <ForecastCard 
        forecast={forecastData?.forecast || null} 
        isLoading={forecastLoading}
        trendsData={trendsData?.trends}
      />

    </div>
  );
}
