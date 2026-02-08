'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import { PageSpinner } from '@/components/ui/spinner';
import { ErrorState } from '@/components/ui/error-state';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  ArrowUpRight,
  ArrowDownRight,
  CalendarDays,
  DollarSign,
  PieChart,
  Target,
} from 'lucide-react';

type Tab = 'weekly' | 'monthly';

export default function ReviewsPage() {
  const [tab, setTab] = useState<Tab>('weekly');

  const {
    data: weeklyData,
    isLoading: weeklyLoading,
    isError: weeklyError,
    refetch: refetchWeekly,
  } = useQuery({
    queryKey: queryKeys.reviews.weekly(),
    queryFn: () => api.getWeeklyReview(),
    enabled: tab === 'weekly',
  });

  const {
    data: monthlyData,
    isLoading: monthlyLoading,
    isError: monthlyError,
    refetch: refetchMonthly,
  } = useQuery({
    queryKey: queryKeys.reviews.monthly(),
    queryFn: () => api.getMonthlyReview(),
    enabled: tab === 'monthly',
  });

  const weekly = weeklyData?.review;
  const monthly = monthlyData?.review;
  const isLoading = tab === 'weekly' ? weeklyLoading : monthlyLoading;
  const isError = tab === 'weekly' ? weeklyError : monthlyError;
  const refetch = tab === 'weekly' ? refetchWeekly : refetchMonthly;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Financial Reviews</h1>
        <p className="text-muted-foreground mt-1">
          Track your financial progress with weekly and monthly summaries.
        </p>
      </div>

      {/* Tab Switcher */}
      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <TabsList>
          <TabsTrigger value="weekly">
            <CalendarDays className="w-4 h-4 mr-1.5" />
            Weekly
          </TabsTrigger>
          <TabsTrigger value="monthly">
            <PieChart className="w-4 h-4 mr-1.5" />
            Monthly
          </TabsTrigger>
        </TabsList>

        {isLoading && <PageSpinner />}

        {isError && <ErrorState onRetry={() => refetch()} />}

        {/* Weekly Review */}
        <TabsContent value="weekly">
          {weekly && (
            <div className="space-y-6">
              {/* Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-card border rounded-xl p-5">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                    <ArrowDownRight className="w-4 h-4 text-destructive" />
                    Total Spent
                  </div>
                  <p className="text-2xl font-bold">
                    ₹{weekly.totalSpent.toLocaleString()}
                  </p>
                </div>
                <div className="bg-card border rounded-xl p-5">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                    <ArrowUpRight className="w-4 h-4 text-success" />
                    Total Income
                  </div>
                  <p className="text-2xl font-bold">
                    ₹{weekly.totalIncome.toLocaleString()}
                  </p>
                </div>
                <div className="bg-card border rounded-xl p-5">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                    <DollarSign className="w-4 h-4 text-info" />
                    Net Savings
                  </div>
                  <p className={`text-2xl font-bold ${weekly.netSavings >= 0 ? 'text-success' : 'text-destructive'}`}>
                    ₹{weekly.netSavings.toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Week-over-Week Comparison */}
              <div className="bg-card border rounded-xl p-5">
                <h3 className="font-semibold mb-3">Week-over-Week</h3>
                <div className="flex items-center gap-3">
                  {weekly.comparison.direction === 'decreased' ? (
                    <TrendingDown className="w-6 h-6 text-success" />
                  ) : weekly.comparison.direction === 'increased' ? (
                    <TrendingUp className="w-6 h-6 text-destructive" />
                  ) : (
                    <Minus className="w-6 h-6 text-muted-foreground" />
                  )}
                  <div>
                    <p className="font-medium">
                      Spending {weekly.comparison.direction} by{' '}
                      {Math.abs(weekly.comparison.changePercent).toFixed(1)}%
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Previous week: ₹{weekly.comparison.previousWeekSpent.toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>

              {/* Top Categories */}
              <div className="bg-card border rounded-xl p-5">
                <h3 className="font-semibold mb-3">Top Spending Categories</h3>
                <div className="space-y-3">
                  {weekly.topCategories.map((cat, i) => (
                    <div key={i} className="flex items-center justify-between">
                      <span className="text-sm">{cat.name}</span>
                      <span className="font-medium">₹{cat.amount.toLocaleString()}</span>
                    </div>
                  ))}
                  {weekly.topCategories.length === 0 && (
                    <p className="text-sm text-muted-foreground">No expenses this week.</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </TabsContent>

        {/* Monthly Review */}
        <TabsContent value="monthly">
          {monthly && (
            <div className="space-y-6">
              {/* Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="bg-card border rounded-xl p-5">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                    <ArrowDownRight className="w-4 h-4 text-destructive" />
                    Spent
                  </div>
                  <p className="text-2xl font-bold">₹{monthly.totalSpent.toLocaleString()}</p>
                </div>
                <div className="bg-card border rounded-xl p-5">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                    <ArrowUpRight className="w-4 h-4 text-success" />
                    Income
                  </div>
                  <p className="text-2xl font-bold">₹{monthly.totalIncome.toLocaleString()}</p>
                </div>
                <div className="bg-card border rounded-xl p-5">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                    <DollarSign className="w-4 h-4 text-info" />
                    Net Savings
                  </div>
                  <p className={`text-2xl font-bold ${monthly.netSavings >= 0 ? 'text-success' : 'text-destructive'}`}>
                    ₹{monthly.netSavings.toLocaleString()}
                  </p>
                </div>
                <div className="bg-card border rounded-xl p-5">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                    <Target className="w-4 h-4 text-primary" />
                    Savings Rate
                  </div>
                  <p className="text-2xl font-bold">{monthly.savingsRate.toFixed(1)}%</p>
                </div>
              </div>

              {/* Budget Performance */}
              {monthly.budgetPerformance && monthly.budgetPerformance.length > 0 && (
                <div className="bg-card border rounded-xl p-5">
                  <h3 className="font-semibold mb-4">Budget Performance</h3>
                  <div className="space-y-4">
                    {monthly.budgetPerformance.map((bp, i) => (
                      <div key={i}>
                        <div className="flex justify-between text-sm mb-1">
                          <span>{bp.category}</span>
                          <span className={bp.status === 'over' ? 'text-destructive' : 'text-success'}>
                            ₹{bp.spent.toLocaleString()} / ₹{bp.limit.toLocaleString()}
                          </span>
                        </div>
                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              bp.percentage > 100
                                ? 'bg-destructive'
                                : bp.percentage > 80
                                ? 'bg-warning'
                                : 'bg-success'
                            }`}
                            style={{ width: `${Math.min(bp.percentage, 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Categories Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {monthly.categoriesOverBudget.length > 0 && (
                  <div className="bg-destructive/10 border border-destructive/30 rounded-xl p-5">
                    <h3 className="font-semibold text-destructive mb-2">Over Budget</h3>
                    <ul className="space-y-1 text-sm">
                      {monthly.categoriesOverBudget.map((cat, i) => (
                        <li key={i} className="flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-destructive" />
                          {cat}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {monthly.categoriesOnTrack.length > 0 && (
                  <div className="bg-success/10 border border-success/30 rounded-xl p-5">
                    <h3 className="font-semibold text-success mb-2">On Track</h3>
                    <ul className="space-y-1 text-sm">
                      {monthly.categoriesOnTrack.map((cat, i) => (
                        <li key={i} className="flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-success" />
                          {cat}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
