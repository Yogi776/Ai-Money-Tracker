'use client';

import { Budget } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle, CheckCircle, TrendingUp } from 'lucide-react';

interface BudgetCardProps {
  budget: Budget;
  onEdit?: (budget: Budget) => void;
  onDelete?: (budget: Budget) => void;
}

export function BudgetCard({ budget, onEdit, onDelete }: BudgetCardProps) {
  const progressColor = budget.isOverBudget
    ? 'bg-red-500'
    : budget.isNearLimit
    ? 'bg-yellow-500'
    : 'bg-green-500';

  const statusIcon = budget.isOverBudget ? (
    <AlertTriangle className="w-4 h-4 text-red-500" />
  ) : budget.isNearLimit ? (
    <TrendingUp className="w-4 h-4 text-yellow-500" />
  ) : (
    <CheckCircle className="w-4 h-4 text-green-500" />
  );

  const statusText = budget.isOverBudget
    ? 'Over Budget'
    : budget.isNearLimit
    ? `${budget.alertAt}% Limit Reached`
    : 'On Track';

  return (
    <Card className={`relative overflow-hidden ${!budget.isActive ? 'opacity-60' : ''}`}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-medium">{budget.category.name}</CardTitle>
          <div className="flex items-center gap-1 text-xs">
            {statusIcon}
            <span
              className={
                budget.isOverBudget
                  ? 'text-red-500'
                  : budget.isNearLimit
                  ? 'text-yellow-600'
                  : 'text-green-600'
              }
            >
              {statusText}
            </span>
          </div>
        </div>
        <p className="text-xs text-muted-foreground capitalize">{budget.period} budget</p>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Progress Bar */}
        <div className="space-y-1">
          <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
            <div
              className={`h-full ${progressColor} transition-all duration-300`}
              style={{ width: `${Math.min(budget.percentUsed, 100)}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{Math.round(budget.percentUsed)}% used</span>
            <span>{formatCurrency(budget.remaining)} left</span>
          </div>
        </div>

        {/* Amount Details */}
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div>
            <p className="text-muted-foreground text-xs">Spent</p>
            <p className={`font-medium ${budget.isOverBudget ? 'text-red-500' : ''}`}>
              {formatCurrency(budget.spent)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-muted-foreground text-xs">Budget</p>
            <p className="font-medium">{formatCurrency(Number(budget.amountLimit))}</p>
          </div>
        </div>

        {/* Actions */}
        {(onEdit || onDelete) && (
          <div className="flex justify-end gap-2 pt-2 border-t">
            {onEdit && (
              <button
                onClick={() => onEdit(budget)}
                className="text-xs text-primary hover:underline"
                aria-label={`Edit ${budget.category?.name || ''} budget`}
              >
                Edit
              </button>
            )}
            {onDelete && (
              <button
                onClick={() => onDelete(budget)}
                className="text-xs text-red-500 hover:underline"
                aria-label={`Delete ${budget.category?.name || ''} budget`}
              >
                Delete
              </button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// Compact version for dashboard widget
export function BudgetCardCompact({ budget }: { budget: Budget }) {
  const progressColor = budget.isOverBudget
    ? 'bg-red-500'
    : budget.isNearLimit
    ? 'bg-yellow-500'
    : 'bg-green-500';

  return (
    <div className="flex items-center gap-3 py-2">
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-1">
          <span className="text-sm font-medium truncate">{budget.category.name}</span>
          <span className="text-xs text-muted-foreground">{Math.round(budget.percentUsed)}%</span>
        </div>
        <div className="h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
          <div
            className={`h-full ${progressColor} transition-all duration-300`}
            style={{ width: `${Math.min(budget.percentUsed, 100)}%` }}
          />
        </div>
        <div className="flex justify-between mt-1 text-xs text-muted-foreground">
          <span>{formatCurrency(budget.spent)}</span>
          <span>{formatCurrency(Number(budget.amountLimit))}</span>
        </div>
      </div>
    </div>
  );
}
