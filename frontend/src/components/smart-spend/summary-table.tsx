'use client';

import { IndianRupee, Calendar, TrendingDown, ArrowRight } from 'lucide-react';

interface SummaryEntry {
  category: string;
  amount: number;
  note?: string;
  id?: string;
}

interface SummaryTableProps {
  entries: SummaryEntry[];
  date?: string;
  total?: number;
}

const CATEGORY_COLORS = [
  'bg-blue-500',
  'bg-emerald-500',
  'bg-purple-500',
  'bg-amber-500',
  'bg-rose-500',
  'bg-cyan-500',
  'bg-indigo-500',
  'bg-orange-500',
  'bg-teal-500',
  'bg-pink-500',
];

export function SummaryTable({ entries, date, total }: SummaryTableProps) {
  const formattedDate = date
    ? new Date(date + 'T00:00:00').toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'Today';

  const computedTotal = total ?? entries.reduce((sum, e) => sum + e.amount, 0);
  const maxAmount = Math.max(...entries.map((e) => e.amount), 1);

  if (entries.length === 0) {
    return (
      <div className="rounded-xl border bg-card p-5 text-center space-y-2">
        <TrendingDown className="h-8 w-8 text-muted-foreground/40 mx-auto" />
        <p className="text-sm text-muted-foreground">No expenses recorded</p>
        <p className="text-xs text-muted-foreground/60">
          Start by typing an expense like &quot;lunch 200&quot;
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border bg-card overflow-hidden shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-muted/30 border-b">
        <div className="flex items-center gap-2">
          <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-xs font-medium text-muted-foreground">{formattedDate}</span>
        </div>
        <span className="text-xs text-muted-foreground">
          {entries.length} expense{entries.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Table */}
      <div className="divide-y divide-border">
        {/* Table header */}
        <div className="grid grid-cols-[1fr_auto_auto] gap-2 px-4 py-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
          <span>Category</span>
          <span className="text-right">Amount</span>
          <span className="text-right w-12">Share</span>
        </div>

        {/* Entries */}
        {entries.map((entry, i) => {
          const percent = computedTotal > 0 ? Math.round((entry.amount / computedTotal) * 100) : 0;
          const barWidth = Math.max((entry.amount / maxAmount) * 100, 4);

          return (
            <div
              key={entry.id || i}
              className="group grid grid-cols-[1fr_auto_auto] items-center gap-2 px-4 py-2.5 hover:bg-muted/20 transition-colors"
            >
              {/* Category + Note + Bar */}
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <div
                    className={`w-2.5 h-2.5 rounded-sm shrink-0 ${CATEGORY_COLORS[i % CATEGORY_COLORS.length]}`}
                  />
                  <span className="text-sm font-medium truncate">{entry.category}</span>
                  {entry.note && (
                    <span className="text-[10px] text-muted-foreground truncate max-w-[120px]">
                      ({entry.note})
                    </span>
                  )}
                </div>
                {/* Progress bar */}
                <div className="h-1 rounded-full bg-muted overflow-hidden ml-[18px]">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${CATEGORY_COLORS[i % CATEGORY_COLORS.length]}`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
              </div>

              {/* Amount */}
              <div className="flex items-center text-sm font-semibold tabular-nums whitespace-nowrap">
                <IndianRupee className="h-3 w-3 text-muted-foreground" />
                {entry.amount.toLocaleString('en-IN')}
              </div>

              {/* Percentage */}
              <div className="text-right w-12">
                <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                  {percent}%
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer: Total */}
      <div className="flex items-center justify-between px-4 py-3 bg-muted/30 border-t">
        <span className="text-sm font-bold">Total</span>
        <div className="flex items-center gap-1 text-base font-bold text-primary">
          <IndianRupee className="h-4 w-4" />
          <span className="tabular-nums">{computedTotal.toLocaleString('en-IN')}</span>
        </div>
      </div>

      {/* Quick action hint */}
      <div className="flex items-center justify-center gap-1 px-4 py-2 text-[10px] text-muted-foreground/50 border-t border-dashed">
        <ArrowRight className="h-3 w-3" />
        <span>Say &quot;add more&quot; or &quot;yesterday&apos;s summary&quot;</span>
      </div>
    </div>
  );
}
