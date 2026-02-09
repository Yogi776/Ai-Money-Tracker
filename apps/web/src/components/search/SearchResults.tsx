'use client';

import { Transaction } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2 } from 'lucide-react';

interface SearchResultsProps {
  results: Transaction[];
  total: number;
  isLoading?: boolean;
  error?: Error | null;
  searchQuery?: string;
  onTransactionClick?: (transaction: Transaction) => void;
  className?: string;
}

// Format currency
function formatCurrency(amount: number, currency = 'INR'): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

// Format date
function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function SearchResults({
  results,
  total,
  isLoading = false,
  error = null,
  searchQuery = '',
  onTransactionClick,
  className = '',
}: SearchResultsProps) {
  if (error) {
    return (
      <Card className={className}>
        <CardContent className="p-8 text-center">
          <p className="text-red-500">Error loading results: {error.message}</p>
        </CardContent>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card className={className}>
        <CardContent className="p-8 text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
          <p className="text-muted-foreground">Searching...</p>
        </CardContent>
      </Card>
    );
  }

  if (results.length === 0) {
    return (
      <Card className={className}>
        <CardContent className="p-8 text-center">
          <p className="text-muted-foreground">
            {searchQuery ? `No results found for "${searchQuery}"` : 'No results to display'}
          </p>
        </CardContent>
      </Card>
    );
  }

  // Calculate totals
  const totalExpense = results
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalIncome = results
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Summary Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-sm text-muted-foreground">Results</p>
            <p className="text-2xl font-bold">{total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-sm text-muted-foreground">Total Expense</p>
            <p className="text-2xl font-bold text-red-600">{formatCurrency(totalExpense)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-sm text-muted-foreground">Total Income</p>
            <p className="text-2xl font-bold text-green-600">{formatCurrency(totalIncome)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Results List */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Transactions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {results.map((transaction) => (
              <div
                key={transaction.id}
                className="py-3 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800 -mx-2 px-2 rounded cursor-pointer"
                onClick={() => onTransactionClick?.(transaction)}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`font-medium ${transaction.type === 'expense' ? 'text-red-600' : 'text-green-600'}`}>
                      {transaction.type === 'expense' ? '-' : '+'}{formatCurrency(transaction.amount)}
                    </span>
                    <Badge variant="outline" className="text-xs">
                      {transaction.category?.name || 'Uncategorized'}
                    </Badge>
                  </div>
                  <div className="text-sm text-muted-foreground flex items-center gap-2 mt-1">
                    {transaction.merchant && (
                      <span>{transaction.merchant}</span>
                    )}
                    <span>•</span>
                    <span>{formatDate(transaction.occurredAt)}</span>
                  </div>
                  {transaction.notes && (
                    <p className="text-xs text-muted-foreground mt-1 truncate">
                      {transaction.notes}
                    </p>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1 ml-4">
                  {transaction.paymentMethod && (
                    <Badge variant="secondary" className="text-xs">
                      {transaction.paymentMethod}
                    </Badge>
                  )}
                  {transaction.tags && transaction.tags.length > 0 && (
                    <div className="flex gap-1">
                      {transaction.tags.slice(0, 2).map((tag, idx) => (
                        <Badge key={idx} variant="outline" className="text-xs">
                          {tag}
                        </Badge>
                      ))}
                      {transaction.tags.length > 2 && (
                        <span className="text-xs text-muted-foreground">
                          +{transaction.tags.length - 2}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default SearchResults;
