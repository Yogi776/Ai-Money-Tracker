'use client';

import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CategoryBreakdown } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { 
  Lightbulb, 
  TrendingUp, 
  TrendingDown, 
  Minus,
  PiggyBank
} from 'lucide-react';

interface SpendingInsightsProps {
  categories: CategoryBreakdown[];
  previousCategories?: CategoryBreakdown[];
  totalExpense: number;
}

export function SpendingInsights({ 
  categories, 
  previousCategories,
  totalExpense 
}: SpendingInsightsProps) {
  const insights = useMemo(() => {
    // Get top 3 expense categories
    const expenseCategories = categories
      .filter((c) => c.type === 'expense')
      .sort((a, b) => b.total - a.total)
      .slice(0, 3);

    // Calculate comparison with previous period
    const withComparison = expenseCategories.map((cat) => {
      const prevCat = previousCategories?.find((p) => p.categoryId === cat.categoryId);
      let trend: 'up' | 'down' | 'stable' = 'stable';
      let percentChange = 0;

      if (prevCat && prevCat.total > 0) {
        percentChange = Math.round(((cat.total - prevCat.total) / prevCat.total) * 100);
        if (percentChange > 5) trend = 'up';
        else if (percentChange < -5) trend = 'down';
      }

      return { ...cat, trend, percentChange };
    });

    // Generate savings suggestions
    const suggestions: { text: string; savings: number }[] = [];
    
    // Check for high spending categories
    withComparison.forEach((cat) => {
      if (cat.trend === 'up' && cat.percentChange > 15) {
        const potentialSavings = Math.round(cat.total * 0.2);
        suggestions.push({
          text: `Reduce ${cat.categoryName} by 20%`,
          savings: potentialSavings,
        });
      }
    });

    // Check for subscription-like patterns (small consistent amounts)
    const subscriptionLike = categories.filter(
      (c) => c.type === 'expense' && c.total < 2000 && c.count >= 1
    );
    if (subscriptionLike.length > 3) {
      suggestions.push({
        text: 'Review recurring subscriptions',
        savings: Math.round(subscriptionLike.reduce((sum, c) => sum + c.total, 0) * 0.3),
      });
    }

    const totalPotentialSavings = suggestions.reduce((sum, s) => sum + s.savings, 0);

    return { topCategories: withComparison, suggestions, totalPotentialSavings };
  }, [categories, previousCategories]);

  const getTrendIcon = (trend: 'up' | 'down' | 'stable') => {
    switch (trend) {
      case 'up':
        return <TrendingUp className="h-4 w-4 text-red-500" />;
      case 'down':
        return <TrendingDown className="h-4 w-4 text-green-500" />;
      default:
        return <Minus className="h-4 w-4 text-slate-400" />;
    }
  };

  const getTrendText = (trend: 'up' | 'down' | 'stable', percent: number) => {
    switch (trend) {
      case 'up':
        return <span className="text-red-500">{percent}% higher than usual</span>;
      case 'down':
        return <span className="text-green-500">{Math.abs(percent)}% lower than usual</span>;
      default:
        return <span className="text-slate-500">on track</span>;
    }
  };

  if (categories.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Lightbulb className="h-5 w-5 text-amber-500" />
            Spending Insights
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-center py-4">
            Add some transactions to see spending insights.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Lightbulb className="h-5 w-5 text-amber-500" />
          Spending Insights
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Top Categories */}
        <div>
          <p className="text-sm font-medium mb-3">Your Top 3 Expense Categories:</p>
          <div className="space-y-3">
            {insights.topCategories.map((cat, index) => (
              <div
                key={cat.categoryId}
                className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800"
              >
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-sm font-medium">
                    {index + 1}
                  </span>
                  <div>
                    <p className="font-medium">{cat.categoryName}</p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      {getTrendIcon(cat.trend)}
                      {getTrendText(cat.trend, cat.percentChange)}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-semibold">{formatCurrency(cat.total)}</p>
                  <p className="text-xs text-muted-foreground">{cat.percentage}%</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Savings Suggestions */}
        {insights.suggestions.length > 0 && (
          <div className="border-t pt-4">
            <div className="flex items-center gap-2 mb-3">
              <PiggyBank className="h-5 w-5 text-emerald-500" />
              <p className="text-sm font-medium">
                Potential Savings: {formatCurrency(insights.totalPotentialSavings)}/month
              </p>
            </div>
            <ul className="space-y-2">
              {insights.suggestions.slice(0, 3).map((suggestion, index) => (
                <li
                  key={index}
                  className="flex items-center justify-between text-sm text-muted-foreground"
                >
                  <span>• {suggestion.text}</span>
                  <span className="text-emerald-600 font-medium">
                    Save {formatCurrency(suggestion.savings)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
