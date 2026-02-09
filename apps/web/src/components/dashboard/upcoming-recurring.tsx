'use client';

import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { RecurringRule } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Calendar, ArrowRight, Clock } from 'lucide-react';

interface UpcomingRecurringProps {
  rules: RecurringRule[];
  isLoading?: boolean;
}

export function UpcomingRecurring({ rules, isLoading }: UpcomingRecurringProps) {
  // Get upcoming rules (next 30 days, sorted by date)
  const upcomingRules = rules
    .filter((rule) => {
      if (!rule.isActive) return false;
      const nextRun = new Date(rule.nextRunAt);
      const thirtyDaysFromNow = new Date();
      thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
      return nextRun <= thirtyDaysFromNow;
    })
    .sort((a, b) => new Date(a.nextRunAt).getTime() - new Date(b.nextRunAt).getTime())
    .slice(0, 5);

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Calendar className="h-5 w-5 text-purple-500" />
            Upcoming Recurring
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 bg-slate-200 dark:bg-slate-800 rounded" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (upcomingRules.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Calendar className="h-5 w-5 text-purple-500" />
            Upcoming Recurring
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-6">
            <Clock className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No upcoming transactions.</p>
            <Link href="/recurring">
              <Button variant="outline" size="sm" className="mt-3">
                Set up recurring rules
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Calendar className="h-5 w-5 text-purple-500" />
          Upcoming Recurring
        </CardTitle>
        <Link href="/recurring">
          <Button variant="ghost" size="sm" className="text-xs">
            View all <ArrowRight className="ml-1 h-3 w-3" />
          </Button>
        </Link>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {upcomingRules.map((rule) => {
            const daysUntil = Math.ceil(
              (new Date(rule.nextRunAt).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
            );
            const isUrgent = daysUntil <= 3;

            return (
              <div
                key={rule.id}
                className={`flex items-center justify-between p-3 rounded-lg transition-colors ${
                  isUrgent
                    ? 'bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800'
                    : 'bg-slate-50 dark:bg-slate-800'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-2 h-2 rounded-full ${
                      rule.type === 'income' ? 'bg-green-500' : 'bg-red-500'
                    }`}
                  />
                  <div>
                    <p className="font-medium text-sm">{rule.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(rule.nextRunAt)}
                      {isUrgent && (
                        <span className="ml-2 text-amber-600 font-medium">
                          ({daysUntil === 0 ? 'Today' : daysUntil === 1 ? 'Tomorrow' : `${daysUntil} days`})
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <span
                  className={`font-semibold text-sm ${
                    rule.type === 'income' ? 'text-green-600' : 'text-red-600'
                  }`}
                >
                  {rule.type === 'income' ? '+' : '-'}
                  {formatCurrency(rule.amount)}
                </span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
