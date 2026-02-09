'use client';

import { useQuery } from '@tanstack/react-query';
import { api, DailyAnalytics } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import {
  ChevronDown,
  ChevronUp,
  TrendingDown,
  TrendingUp,
  Minus,
  IndianRupee,
  ShoppingBag,
} from 'lucide-react';
import { useState } from 'react';
import { InsightBanner } from './insight-banner';

// ─── Donut chart colors (HSL values for SVG) ────────────────────
const DONUT_COLORS = [
  'hsl(var(--primary))',
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#f43f5e',
  '#8b5cf6',
];

const CHIP_BG = [
  'bg-primary/10 text-primary',
  'bg-blue-500/10 text-blue-600 dark:text-blue-400',
  'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  'bg-rose-500/10 text-rose-600 dark:text-rose-400',
  'bg-violet-500/10 text-violet-600 dark:text-violet-400',
];

export function SpendDashboard() {
  const [expanded, setExpanded] = useState(false);

  const { data: analytics } = useQuery({
    queryKey: queryKeys.chat.analytics(),
    queryFn: () => api.getChatAnalytics(),
    refetchInterval: 30_000,
    staleTime: 10_000,
  });

  if (!analytics) return null;

  const { today, comparison, budgetProgress, aiInsight } = analytics;

  return (
    <div className="border-b bg-card/50">
      {/* Header toggle */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center justify-between w-full px-4 lg:px-6 py-3 text-left hover:bg-accent/50 transition-colors"
        aria-expanded={expanded}
        aria-label="Toggle spending summary"
      >
        <div className="flex items-center gap-4">
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Today</p>
            <div className="flex items-center text-2xl font-bold mt-0.5">
              <IndianRupee className="h-5 w-5" />
              {today.total.toLocaleString('en-IN')}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {today.count} expense{today.count !== 1 ? 's' : ''}
            </p>
          </div>

          {/* Comparison badges */}
          <div className="flex flex-col gap-1">
            {comparison.vsDailyAverage !== null && (
              <ComparisonBadge value={comparison.vsDailyAverage} label="vs avg" />
            )}
            {comparison.vsYesterday !== null && (
              <ComparisonBadge value={comparison.vsYesterday} label="vs yesterday" />
            )}
          </div>
        </div>

        {expanded ? (
          <ChevronUp className="h-5 w-5 text-muted-foreground" />
        ) : (
          <ChevronDown className="h-5 w-5 text-muted-foreground" />
        )}
      </button>

      {expanded && (
        <div className="px-4 lg:px-6 pb-4 space-y-4">
          {/* Donut chart + category list */}
          {today.categories.length > 0 ? (
            <div className="flex items-center gap-5">
              {/* SVG donut chart */}
              <div className="relative shrink-0">
                <DonutChart
                  categories={today.categories}
                  total={today.total}
                  size={120}
                />
                {/* Center label */}
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg font-bold leading-none">
                    {today.categories.length}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {today.categories.length === 1 ? 'category' : 'categories'}
                  </span>
                </div>
              </div>

              {/* Category breakdown list */}
              <div className="flex-1 space-y-2 min-w-0">
                {today.categories.slice(0, 5).map((cat, i) => {
                  const pct = today.total > 0 ? Math.round((cat.amount / today.total) * 100) : 0;
                  return (
                    <div key={cat.name} className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-sm shrink-0"
                        style={{ backgroundColor: DONUT_COLORS[i % DONUT_COLORS.length] }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium truncate">{cat.name}</span>
                          <span className="text-sm font-semibold tabular-nums ml-2">
                            ₹{cat.amount.toLocaleString('en-IN')}
                          </span>
                        </div>
                        {/* Inline progress bar */}
                        <div className="flex items-center gap-2 mt-0.5">
                          <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: DONUT_COLORS[i % DONUT_COLORS.length],
                              }}
                            />
                          </div>
                          <span className="text-[11px] text-muted-foreground tabular-nums w-8 text-right">
                            {pct}%
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-6 text-center">
              <ShoppingBag className="h-8 w-8 text-muted-foreground/30 mb-2" />
              <p className="text-sm text-muted-foreground">No expenses yet today</p>
              <p className="text-xs text-muted-foreground/60 mt-0.5">Tap a category below to start</p>
            </div>
          )}

          {/* Budget Usage — full-width grid */}
          {budgetProgress.length > 0 && (
            <div className="space-y-3 pt-1">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Budget Usage
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {budgetProgress.map((bp) => {
                  const isOver = bp.percentage >= 100;
                  const isWarning = bp.percentage >= 70 && bp.percentage < 100;
                  const barColor = isOver
                    ? 'bg-destructive'
                    : isWarning
                    ? 'bg-amber-500'
                    : 'bg-primary';
                  const badgeBg = isOver
                    ? 'bg-destructive/10 text-destructive'
                    : isWarning
                    ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                    : 'bg-primary/10 text-primary';

                  return (
                    <div
                      key={bp.categoryName}
                      className="rounded-lg border bg-card p-3 space-y-2"
                    >
                      {/* Header: name + percentage badge */}
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold truncate">{bp.categoryName}</span>
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${badgeBg}`}>
                          {bp.percentage}%
                        </span>
                      </div>

                      {/* Progress bar */}
                      <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                          style={{ width: `${Math.min(bp.percentage, 100)}%` }}
                        />
                      </div>

                      {/* Spent / Limit + remaining */}
                      <div className="flex items-center justify-between">
                        <span className="text-xs tabular-nums text-muted-foreground">
                          ₹{bp.spent.toLocaleString('en-IN')}
                          <span className="text-muted-foreground/50"> / ₹{bp.limit.toLocaleString('en-IN')}</span>
                        </span>
                        {isOver ? (
                          <span className="text-[11px] font-medium text-destructive">
                            Over by ₹{(bp.spent - bp.limit).toLocaleString('en-IN')}
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-muted-foreground">
                            ₹{(bp.limit - bp.spent).toLocaleString('en-IN')} left
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* AI Insight */}
          <InsightBanner insight={aiInsight} />
        </div>
      )}
    </div>
  );
}

// ─── SVG Donut Chart ────────────────────────────────────────────

function DonutChart({
  categories,
  total,
  size = 120,
}: {
  categories: DailyAnalytics['today']['categories'];
  total: number;
  size?: number;
}) {
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  let cumulativeOffset = 0;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="transform -rotate-90"
      role="img"
      aria-label={`Spending breakdown: ${categories.map(c => `${c.name} ₹${c.amount}`).join(', ')}`}
    >
      {/* Background ring */}
      <circle
        cx={center}
        cy={center}
        r={radius}
        fill="none"
        stroke="hsl(var(--muted))"
        strokeWidth={strokeWidth}
      />

      {/* Category arcs */}
      {categories.slice(0, 6).map((cat, i) => {
        const pct = total > 0 ? cat.amount / total : 0;
        const dashLength = pct * circumference;
        const gapLength = circumference - dashLength;
        const offset = cumulativeOffset;
        cumulativeOffset += dashLength;

        return (
          <circle
            key={cat.name}
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={DONUT_COLORS[i % DONUT_COLORS.length]}
            strokeWidth={strokeWidth}
            strokeDasharray={`${dashLength} ${gapLength}`}
            strokeDashoffset={-offset}
            strokeLinecap="round"
            className="transition-all duration-500"
          >
            <title>{`${cat.name}: ₹${cat.amount.toLocaleString('en-IN')} (${Math.round(pct * 100)}%)`}</title>
          </circle>
        );
      })}
    </svg>
  );
}

// ─── Comparison Badge ───────────────────────────────────────────

function ComparisonBadge({ value, label }: { value: number; label: string }) {
  if (value === 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-muted text-xs text-muted-foreground">
        <Minus className="h-3 w-3" />
        same {label}
      </span>
    );
  }

  const isUp = value > 0;

  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${
        isUp
          ? 'bg-destructive/10 text-destructive'
          : 'bg-success/10 text-success'
      }`}
    >
      {isUp ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {Math.abs(value)}% {label}
    </span>
  );
}
