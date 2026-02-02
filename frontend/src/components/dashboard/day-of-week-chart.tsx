'use client';

import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCurrency } from '@/lib/utils';
import { CalendarDays } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  CartesianGrid,
} from 'recharts';

interface Transaction {
  id: string;
  type: 'income' | 'expense';
  amount: number;
  occurredAt: string;
}

interface SpendingByWeekChartProps {
  transactions: Transaction[];
  isLoading?: boolean;
}

// Get week number of a date
const getWeekNumber = (date: Date): number => {
  const firstDayOfYear = new Date(date.getFullYear(), 0, 1);
  const pastDaysOfYear = (date.getTime() - firstDayOfYear.getTime()) / 86400000;
  return Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
};

// Get week label (e.g., "Jan 1-7")
const getWeekLabel = (date: Date): string => {
  const startOfWeek = new Date(date);
  startOfWeek.setDate(date.getDate() - date.getDay());
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 6);
  
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const startMonth = months[startOfWeek.getMonth()];
  const endMonth = months[endOfWeek.getMonth()];
  
  if (startMonth === endMonth) {
    return `${startMonth} ${startOfWeek.getDate()}-${endOfWeek.getDate()}`;
  }
  return `${startMonth} ${startOfWeek.getDate()}-${endMonth} ${endOfWeek.getDate()}`;
};

const WEEK_COLORS = ['#8b5cf6', '#3b82f6', '#06b6d4', '#10b981', '#f59e0b', '#ec4899'];

export function DayOfWeekChart({ transactions, isLoading }: SpendingByWeekChartProps) {
  // Process transactions to get spending by week
  const weekData = useMemo(() => {
    const weekMap = new Map<string, { week: string; weekKey: string; total: number; count: number; startDate: Date }>();

    transactions
      .filter(t => t.type === 'expense')
      .forEach(tx => {
        const date = new Date(tx.occurredAt);
        const weekNum = getWeekNumber(date);
        const year = date.getFullYear();
        const weekKey = `${year}-W${weekNum}`;
        
        if (!weekMap.has(weekKey)) {
          weekMap.set(weekKey, {
            week: getWeekLabel(date),
            weekKey,
            total: 0,
            count: 0,
            startDate: new Date(date.setDate(date.getDate() - date.getDay())),
          });
        }
        
        const weekData = weekMap.get(weekKey)!;
        weekData.total += tx.amount;
        weekData.count += 1;
      });

    // Sort by date and take last 6 weeks
    return Array.from(weekMap.values())
      .sort((a, b) => a.startDate.getTime() - b.startDate.getTime())
      .slice(-6);
  }, [transactions]);

  // Find the week with highest spending
  const maxSpendingWeek = useMemo(() => {
    if (weekData.length === 0) return null;
    return weekData.reduce((max, week) => week.total > max.total ? week : max, weekData[0]);
  }, [weekData]);

  // Calculate average weekly spending
  const avgWeeklySpending = useMemo(() => {
    if (weekData.length === 0) return 0;
    const totalSpending = weekData.reduce((sum, w) => sum + w.total, 0);
    return totalSpending / weekData.length;
  }, [weekData]);

  // Calculate total spending
  const totalSpending = useMemo(() => {
    return weekData.reduce((sum, w) => sum + w.total, 0);
  }, [weekData]);

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-purple-500" />
            Spending by Week
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[250px] flex items-center justify-center">
            <div className="animate-pulse text-muted-foreground">Loading...</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (weekData.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-purple-500" />
            Spending by Week
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[250px] flex items-center justify-center text-muted-foreground">
            No expense data for the selected period
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-purple-500" />
            Spending by Week
          </CardTitle>
          <div className="text-sm text-muted-foreground">
            Last {weekData.length} weeks
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weekData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-700" vertical={false} />
              <XAxis 
                dataKey="week" 
                tick={{ fontSize: 10 }}
                angle={-20}
                textAnchor="end"
                height={50}
              />
              <YAxis 
                tick={{ fontSize: 11 }}
                tickFormatter={(v) => `₹${(v/1000).toFixed(0)}k`}
                width={50}
              />
              <Tooltip 
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload;
                    return (
                      <div className="bg-background border rounded-lg shadow-lg p-3">
                        <p className="font-medium">{data.week}</p>
                        <p className="text-lg font-bold text-red-600">
                          {formatCurrency(data.total)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {data.count} transaction{data.count !== 1 ? 's' : ''}
                        </p>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Bar dataKey="total" radius={[4, 4, 0, 0]}>
                {weekData.map((entry, index) => (
                  <Cell 
                    key={`cell-${index}`} 
                    fill={maxSpendingWeek && entry.total === maxSpendingWeek.total ? '#ef4444' : WEEK_COLORS[index % WEEK_COLORS.length]}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        {/* Summary */}
        <div className="grid grid-cols-3 gap-4 mt-3 pt-3 border-t">
          <div className="text-center">
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="text-sm font-semibold text-red-600">{formatCurrency(totalSpending)}</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-muted-foreground">Weekly Avg</p>
            <p className="text-sm font-semibold">{formatCurrency(avgWeeklySpending)}</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-muted-foreground">Peak Week</p>
            <p className="text-sm font-semibold text-red-600">
              {maxSpendingWeek ? formatCurrency(maxSpendingWeek.total) : '-'}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
