'use client';

import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TopMerchant } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { Store, ShoppingBag, TrendingUp, Award } from 'lucide-react';

interface TopMerchantsProps {
  merchants: TopMerchant[];
  isLoading?: boolean;
}

// Medal colors for top 3
const MEDAL_COLORS = [
  'bg-amber-400 text-amber-900', // Gold
  'bg-slate-300 text-slate-700', // Silver
  'bg-amber-600 text-amber-100', // Bronze
];

// Bar colors
const BAR_COLORS = [
  'from-red-500 to-red-400',
  'from-orange-500 to-orange-400',
  'from-amber-500 to-amber-400',
  'from-yellow-500 to-yellow-400',
  'from-lime-500 to-lime-400',
];

export function TopMerchants({ merchants, isLoading }: TopMerchantsProps) {
  // Calculate total spending across all merchants
  const totalSpending = useMemo(() => {
    return merchants.reduce((sum, m) => sum + m.total, 0);
  }, [merchants]);

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Award className="h-5 w-5 text-red-500" />
            Top 5 Merchants - Highest Expenses
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-14 bg-slate-200 dark:bg-slate-800 rounded" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!merchants || merchants.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Award className="h-5 w-5 text-red-500" />
            Top 5 Merchants - Highest Expenses
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-6">
            <ShoppingBag className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No merchant data yet.</p>
            <p className="text-xs text-muted-foreground mt-1">
              Add transactions with merchant names to see insights.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const maxTotal = Math.max(...merchants.map((m) => m.total));
  const topMerchants = merchants.slice(0, 5);

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Award className="h-5 w-5 text-red-500" />
            Top 5 Merchants
          </CardTitle>
          <span className="text-xs text-muted-foreground bg-red-50 dark:bg-red-950/30 text-red-600 px-2 py-1 rounded-full">
            Highest Expenses
          </span>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {topMerchants.map((merchant, index) => {
            const percentage = totalSpending > 0 ? Math.round((merchant.total / totalSpending) * 100) : 0;
            const widthPercent = (merchant.total / maxTotal) * 100;
            
            return (
              <div 
                key={merchant.merchant} 
                className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <div className="flex items-center gap-3">
                  {/* Rank Badge */}
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                    index < 3 ? MEDAL_COLORS[index] : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}>
                    {index + 1}
                  </div>
                  
                  {/* Merchant Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium truncate pr-2">
                        {merchant.merchant}
                      </span>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="text-xs text-muted-foreground">
                          {merchant.count} txn
                        </span>
                        <span className="text-xs bg-slate-200 dark:bg-slate-700 px-1.5 py-0.5 rounded">
                          {percentage}%
                        </span>
                      </div>
                    </div>
                    
                    {/* Progress Bar */}
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div
                          className={`h-full bg-gradient-to-r ${BAR_COLORS[index % BAR_COLORS.length]} rounded-full transition-all duration-500`}
                          style={{ width: `${widthPercent}%` }}
                        />
                      </div>
                      <span className="text-sm font-bold text-red-600 min-w-[80px] text-right">
                        {formatCurrency(merchant.total)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Total Summary */}
        <div className="mt-4 pt-3 border-t flex items-center justify-between">
          <div className="text-sm text-muted-foreground">
            Total from top {topMerchants.length} merchants
          </div>
          <div className="text-lg font-bold text-red-600">
            {formatCurrency(topMerchants.reduce((sum, m) => sum + m.total, 0))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
