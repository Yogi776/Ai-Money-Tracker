'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCurrency } from '@/lib/utils';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';

interface TrendData {
  period: string;
  income: number;
  expense: number;
  net: number;
}

interface SavingsTrendProps {
  data: TrendData[];
  isLoading?: boolean;
}

export function SavingsTrend({ data, isLoading }: SavingsTrendProps) {
  // Calculate totals and trend
  const totalSavings = data.reduce((sum, d) => sum + d.net, 0);
  const avgSavings = data.length > 0 ? totalSavings / data.length : 0;
  
  // Calculate trend (compare first half to second half)
  const midpoint = Math.floor(data.length / 2);
  const firstHalf = data.slice(0, midpoint);
  const secondHalf = data.slice(midpoint);
  const firstHalfAvg = firstHalf.length > 0 
    ? firstHalf.reduce((sum, d) => sum + d.net, 0) / firstHalf.length 
    : 0;
  const secondHalfAvg = secondHalf.length > 0 
    ? secondHalf.reduce((sum, d) => sum + d.net, 0) / secondHalf.length 
    : 0;
  
  const trendDirection = secondHalfAvg > firstHalfAvg ? 'up' : secondHalfAvg < firstHalfAvg ? 'down' : 'stable';

  // Calculate running total for cumulative view
  const dataWithRunningTotal = data.map((item, index) => {
    const runningTotal = data.slice(0, index + 1).reduce((sum, d) => sum + d.net, 0);
    return { ...item, runningTotal };
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-blue-500" />
            Savings Trend
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[280px] flex items-center justify-center">
            <div className="animate-pulse text-muted-foreground">Loading...</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (data.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-blue-500" />
            Savings Trend
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[280px] flex items-center justify-center text-muted-foreground">
            No data available for the selected period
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
            <TrendingUp className="h-5 w-5 text-blue-500" />
            Savings Trend
          </CardTitle>
          <div className="flex items-center gap-4 text-sm">
            <div className="flex items-center gap-1">
              <span className="text-muted-foreground">Avg:</span>
              <span className={avgSavings >= 0 ? 'text-green-600 font-medium' : 'text-red-600 font-medium'}>
                {formatCurrency(avgSavings)}
              </span>
            </div>
            <div className="flex items-center gap-1">
              {trendDirection === 'up' && <TrendingUp className="h-4 w-4 text-green-500" />}
              {trendDirection === 'down' && <TrendingDown className="h-4 w-4 text-red-500" />}
              {trendDirection === 'stable' && <Minus className="h-4 w-4 text-gray-500" />}
              <span className={
                trendDirection === 'up' ? 'text-green-600' : 
                trendDirection === 'down' ? 'text-red-600' : 'text-gray-600'
              }>
                {trendDirection === 'up' ? 'Improving' : trendDirection === 'down' ? 'Declining' : 'Stable'}
              </span>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={dataWithRunningTotal}>
              <defs>
                <linearGradient id="savingsGradientPositive" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="savingsGradientNegative" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-700" />
              <XAxis 
                dataKey="period" 
                tick={{ fontSize: 11 }}
                tickFormatter={(value) => {
                  const parts = value.split('-');
                  return parts.length === 2 ? `${parts[1]}/${parts[0].slice(2)}` : value;
                }}
              />
              <YAxis 
                tick={{ fontSize: 11 }} 
                tickFormatter={(v) => `₹${(v/1000).toFixed(0)}k`}
              />
              <Tooltip 
                formatter={(value: number, name: string) => [
                  formatCurrency(value),
                  name === 'net' ? 'Monthly Savings' : 'Cumulative Savings'
                ]}
                labelFormatter={(label) => `Period: ${label}`}
              />
              <ReferenceLine y={0} stroke="#94a3b8" strokeDasharray="3 3" />
              <Area
                type="monotone"
                dataKey="net"
                stroke="#3b82f6"
                strokeWidth={2}
                fill="url(#savingsGradientPositive)"
                name="net"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        {/* Legend */}
        <div className="flex items-center justify-center gap-6 mt-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-full bg-blue-500" />
            <span>Monthly Net Savings</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-0.5 bg-slate-400" style={{ borderTop: '2px dashed' }} />
            <span>Break-even Line</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
