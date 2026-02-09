'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Forecast, api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { 
  TrendingUp, 
  TrendingDown, 
  Minus, 
  AlertTriangle,
  Target,
  Brain,
  Sparkles,
  Calculator,
  RefreshCw
} from 'lucide-react';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

interface TrendData {
  period: string;
  income: number;
  expense: number;
  net: number;
}

interface ForecastCardProps {
  forecast: Forecast | null;
  isLoading?: boolean;
  trendsData?: TrendData[];
}

export function ForecastCard({ forecast, isLoading, trendsData }: ForecastCardProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const queryClient = useQueryClient();

  const generateForecastMutation = useMutation({
    mutationFn: () => api.runForecast(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['forecast'] });
      setIsGenerating(false);
    },
    onError: () => {
      setIsGenerating(false);
    },
  });

  const handleGenerateForecast = () => {
    setIsGenerating(true);
    generateForecastMutation.mutate();
  };

  // Calculate simple projection from trends data
  const simpleProjection = trendsData && trendsData.length > 0 ? (() => {
    const recentMonths = trendsData.slice(-3); // Last 3 months
    const avgExpense = recentMonths.reduce((sum, t) => sum + t.expense, 0) / recentMonths.length;
    const avgIncome = recentMonths.reduce((sum, t) => sum + t.income, 0) / recentMonths.length;
    
    // Calculate trend (is spending increasing or decreasing?)
    const firstHalf = trendsData.slice(-6, -3);
    const secondHalf = trendsData.slice(-3);
    const firstAvg = firstHalf.length > 0 ? firstHalf.reduce((sum, t) => sum + t.expense, 0) / firstHalf.length : avgExpense;
    const secondAvg = secondHalf.length > 0 ? secondHalf.reduce((sum, t) => sum + t.expense, 0) / secondHalf.length : avgExpense;
    const trendPercentage = firstAvg > 0 ? ((secondAvg - firstAvg) / firstAvg) * 100 : 0;
    
    // Project with trend adjustment
    const projectedExpense = avgExpense * (1 + (trendPercentage / 100) * 0.5); // Apply half the trend
    
    return {
      avgExpense: Math.round(avgExpense),
      avgIncome: Math.round(avgIncome),
      projectedExpense: Math.round(projectedExpense),
      trend: trendPercentage > 5 ? 'increasing' : trendPercentage < -5 ? 'decreasing' : 'stable',
      trendPercentage: Math.round(trendPercentage),
      monthsAnalyzed: recentMonths.length,
    };
  })() : null;

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Target className="h-5 w-5 text-indigo-500" />
            Next Month Forecast
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-16 bg-slate-200 dark:bg-slate-800 rounded" />
            <div className="space-y-2">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-8 bg-slate-200 dark:bg-slate-800 rounded" />
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Show simple projection when no AI forecast exists
  if (!forecast && simpleProjection) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-lg">
              <Calculator className="h-5 w-5 text-indigo-500" />
              Next Month Projection
            </span>
            <Button 
              size="sm" 
              variant="outline"
              onClick={handleGenerateForecast}
              disabled={isGenerating || generateForecastMutation.isPending}
            >
              {isGenerating ? (
                <RefreshCw className="h-4 w-4 mr-1 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4 mr-1" />
              )}
              Generate AI Forecast
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Simple Projection */}
          <div className="p-4 rounded-lg bg-gradient-to-r from-slate-50 to-blue-50 dark:from-slate-900 dark:to-blue-950">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Projected Expenses</p>
                <p className="text-3xl font-bold text-blue-600 dark:text-blue-400">
                  {formatCurrency(simpleProjection.projectedExpense)}
                </p>
              </div>
              <div className="text-right">
                <div className="flex items-center gap-1">
                  {simpleProjection.trend === 'increasing' && <TrendingUp className="h-4 w-4 text-red-500" />}
                  {simpleProjection.trend === 'decreasing' && <TrendingDown className="h-4 w-4 text-green-500" />}
                  {simpleProjection.trend === 'stable' && <Minus className="h-4 w-4 text-slate-400" />}
                  <span className={`text-sm font-medium ${
                    simpleProjection.trend === 'increasing' ? 'text-red-600' :
                    simpleProjection.trend === 'decreasing' ? 'text-green-600' :
                    'text-slate-600'
                  }`}>
                    {simpleProjection.trend === 'increasing' ? 'Trending Up' :
                     simpleProjection.trend === 'decreasing' ? 'Trending Down' :
                     'Stable'}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Based on {simpleProjection.monthsAnalyzed} month avg
                </p>
              </div>
            </div>
          </div>

          {/* Breakdown */}
          <div className="grid grid-cols-2 gap-4">
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800">
              <p className="text-xs text-muted-foreground">Avg Monthly Expense</p>
              <p className="text-lg font-semibold text-red-600">
                {formatCurrency(simpleProjection.avgExpense)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800">
              <p className="text-xs text-muted-foreground">Avg Monthly Income</p>
              <p className="text-lg font-semibold text-green-600">
                {formatCurrency(simpleProjection.avgIncome)}
              </p>
            </div>
          </div>

          {/* Trend Info */}
          {simpleProjection.trendPercentage !== 0 && (
            <div className={`flex items-center gap-2 text-sm p-2 rounded ${
              simpleProjection.trend === 'increasing' 
                ? 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300'
                : 'bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300'
            }`}>
              <AlertTriangle className="h-4 w-4" />
              <span>
                Spending is {simpleProjection.trend === 'increasing' ? 'up' : 'down'} {Math.abs(simpleProjection.trendPercentage)}% compared to earlier months
              </span>
            </div>
          )}

          <p className="text-xs text-center text-muted-foreground">
            Simple projection based on historical spending. Click "Generate AI Forecast" for detailed category predictions.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (!forecast) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Target className="h-5 w-5 text-indigo-500" />
            Next Month Forecast
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-6">
            <Brain className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">Not enough data for forecast.</p>
            <p className="text-xs text-muted-foreground mt-1">
              Add more transactions to enable predictions.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.7) return 'text-green-600';
    if (confidence >= 0.4) return 'text-amber-600';
    return 'text-red-600';
  };

  const getConfidenceLabel = (confidence: number) => {
    if (confidence >= 0.7) return 'High';
    if (confidence >= 0.4) return 'Medium';
    return 'Low';
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'increasing':
        return <TrendingUp className="h-4 w-4 text-red-500" />;
      case 'decreasing':
        return <TrendingDown className="h-4 w-4 text-green-500" />;
      default:
        return <Minus className="h-4 w-4 text-slate-400" />;
    }
  };

  const getTrendLabel = (trend: string) => {
    switch (trend) {
      case 'increasing':
        return 'Increasing';
      case 'decreasing':
        return 'Decreasing';
      default:
        return 'Stable';
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Target className="h-5 w-5 text-indigo-500" />
          Next Month Forecast
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Total Prediction */}
        <div className="p-4 rounded-lg bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-indigo-950 dark:to-purple-950">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Predicted Expenses</p>
              <p className="text-3xl font-bold text-indigo-600 dark:text-indigo-400">
                {formatCurrency(forecast.totalPredicted)}
              </p>
            </div>
            <div className="text-right">
              <p className={`text-sm font-medium ${getConfidenceColor(forecast.confidence)}`}>
                {getConfidenceLabel(forecast.confidence)} Confidence
              </p>
              <p className="text-xs text-muted-foreground">
                {Math.round(forecast.confidence * 100)}% accuracy
              </p>
            </div>
          </div>
          
          {forecast.lowConfidence && (
            <div className="mt-3 flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400">
              <AlertTriangle className="h-4 w-4" />
              <span>Limited data available. Prediction may be less accurate.</span>
            </div>
          )}
        </div>

        {/* Category Breakdown */}
        {forecast.byCategory && forecast.byCategory.length > 0 && (
          <div>
            <p className="text-sm font-medium mb-3">Category Breakdown:</p>
            <div className="space-y-2">
              {forecast.byCategory.slice(0, 5).map((cat) => (
                <div
                  key={cat.categoryId}
                  className="flex items-center justify-between p-2 rounded bg-slate-50 dark:bg-slate-800"
                >
                  <div className="flex items-center gap-2">
                    {getTrendIcon(cat.trend)}
                    <span className="text-sm">{cat.categoryName}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium">
                      {formatCurrency(cat.predicted)}
                    </span>
                    <span className={`text-xs ${
                      cat.trend === 'increasing' ? 'text-red-500' :
                      cat.trend === 'decreasing' ? 'text-green-500' :
                      'text-slate-500'
                    }`}>
                      {getTrendLabel(cat.trend)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
