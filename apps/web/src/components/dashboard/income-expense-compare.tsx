'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCurrency } from '@/lib/utils';
import { TrendingUp, TrendingDown, Wallet, PiggyBank, Receipt, BadgeIndianRupee } from 'lucide-react';

interface IncomeExpenseCompareProps {
  totalIncome: number;
  totalExpense: number;
  previousIncome?: number;
  previousExpense?: number;
  isLoading?: boolean;
}

export function IncomeExpenseCompare({
  totalIncome,
  totalExpense,
  previousIncome,
  previousExpense,
  isLoading,
}: IncomeExpenseCompareProps) {
  const netSavings = totalIncome - totalExpense;
  const spendingRate = totalIncome > 0 ? Math.round((totalExpense / totalIncome) * 100) : 0;
  const savingsRate = totalIncome > 0 ? Math.round((netSavings / totalIncome) * 100) : 0;

  // Calculate changes from previous period
  const incomeChange = previousIncome && previousIncome > 0
    ? Math.round(((totalIncome - previousIncome) / previousIncome) * 100)
    : 0;
  const expenseChange = previousExpense && previousExpense > 0
    ? Math.round(((totalExpense - previousExpense) / previousExpense) * 100)
    : 0;

  // Get status based on savings rate
  const getStatus = () => {
    if (savingsRate >= 30) return { label: 'Excellent', color: 'text-emerald-600', bg: 'bg-emerald-500' };
    if (savingsRate >= 20) return { label: 'Good', color: 'text-green-600', bg: 'bg-green-500' };
    if (savingsRate >= 10) return { label: 'Fair', color: 'text-amber-600', bg: 'bg-amber-500' };
    if (savingsRate > 0) return { label: 'Low', color: 'text-orange-600', bg: 'bg-orange-500' };
    return { label: 'Deficit', color: 'text-red-600', bg: 'bg-red-500' };
  };

  const status = getStatus();

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle>Income vs Expenses</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[200px] flex items-center justify-center">
            <div className="animate-pulse text-muted-foreground">Loading...</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Calculate the circumference and offset for the donut chart
  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  const expenseOffset = circumference - (spendingRate / 100) * circumference;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2">
          <BadgeIndianRupee className="h-5 w-5 text-indigo-500" />
          Income vs Expenses
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Left: Donut Chart */}
          <div className="flex flex-col items-center justify-center">
            <div className="relative">
              <svg width="180" height="180" className="transform -rotate-90">
                {/* Background circle */}
                <circle
                  cx="90"
                  cy="90"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="20"
                  className="text-slate-100 dark:text-slate-800"
                />
                {/* Expense arc (red) */}
                <circle
                  cx="90"
                  cy="90"
                  r={radius}
                  fill="none"
                  stroke="url(#expenseGradient)"
                  strokeWidth="20"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={expenseOffset}
                  className="transition-all duration-700 ease-out"
                />
                <defs>
                  <linearGradient id="expenseGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#ef4444" />
                    <stop offset="100%" stopColor="#f97316" />
                  </linearGradient>
                </defs>
              </svg>
              {/* Center text */}
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-bold">{spendingRate}%</span>
                <span className="text-xs text-muted-foreground">spent</span>
              </div>
            </div>
            {/* Legend */}
            <div className="flex items-center gap-4 mt-4">
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full bg-gradient-to-r from-red-500 to-orange-500" />
                <span className="text-xs text-muted-foreground">Expenses</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full bg-slate-200 dark:bg-slate-700" />
                <span className="text-xs text-muted-foreground">Remaining</span>
              </div>
            </div>
          </div>

          {/* Right: Stats */}
          <div className="space-y-4">
            {/* Income */}
            <div className="p-4 rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-100 dark:border-green-900">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Wallet className="h-5 w-5 text-green-600" />
                  <span className="font-medium text-green-700 dark:text-green-400">Income</span>
                </div>
                {incomeChange !== 0 && (
                  <span className={`flex items-center gap-0.5 text-xs px-2 py-0.5 rounded-full ${
                    incomeChange > 0 
                      ? 'bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-400' 
                      : 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-400'
                  }`}>
                    {incomeChange > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                    {Math.abs(incomeChange)}%
                  </span>
                )}
              </div>
              <p className="text-2xl font-bold text-green-600 mt-1">
                {formatCurrency(totalIncome)}
              </p>
            </div>

            {/* Expenses */}
            <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-100 dark:border-red-900">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Receipt className="h-5 w-5 text-red-600" />
                  <span className="font-medium text-red-700 dark:text-red-400">Expenses</span>
                </div>
                {expenseChange !== 0 && (
                  <span className={`flex items-center gap-0.5 text-xs px-2 py-0.5 rounded-full ${
                    expenseChange <= 0 
                      ? 'bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-400' 
                      : 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-400'
                  }`}>
                    {expenseChange > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                    {Math.abs(expenseChange)}%
                  </span>
                )}
              </div>
              <p className="text-2xl font-bold text-red-600 mt-1">
                {formatCurrency(totalExpense)}
              </p>
            </div>

            {/* Net Savings */}
            <div className={`p-4 rounded-lg border ${
              netSavings >= 0 
                ? 'bg-blue-50 dark:bg-blue-950/30 border-blue-100 dark:border-blue-900'
                : 'bg-red-50 dark:bg-red-950/30 border-red-100 dark:border-red-900'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <PiggyBank className={`h-5 w-5 ${netSavings >= 0 ? 'text-blue-600' : 'text-red-600'}`} />
                  <span className={`font-medium ${netSavings >= 0 ? 'text-blue-700 dark:text-blue-400' : 'text-red-700 dark:text-red-400'}`}>
                    {netSavings >= 0 ? 'Savings' : 'Deficit'}
                  </span>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full ${status.color} ${
                  status.bg.replace('bg-', 'bg-opacity-20 bg-')
                }`}>
                  {status.label}
                </span>
              </div>
              <p className={`text-2xl font-bold mt-1 ${netSavings >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                {formatCurrency(Math.abs(netSavings))}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {savingsRate >= 0 ? `${savingsRate}% of income saved` : `${Math.abs(savingsRate)}% over budget`}
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
