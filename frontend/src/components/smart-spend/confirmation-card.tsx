'use client';

import { Check, Pencil, X, IndianRupee } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ConfirmationEntry {
  category: string;
  amount: number;
  note?: string;
}

interface ConfirmationCardProps {
  entries: ConfirmationEntry[];
  date?: string;
  total?: number;
  onConfirm: () => void;
  onEdit: () => void;
  onCancel: () => void;
  isPending?: boolean;
}

export function ConfirmationCard({
  entries,
  date,
  total,
  onConfirm,
  onEdit,
  onCancel,
  isPending,
}: ConfirmationCardProps) {
  const formattedDate = date
    ? new Date(date + 'T00:00:00').toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      })
    : 'Today';

  return (
    <div className="rounded-xl border bg-card p-4 space-y-3 shadow-sm">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>Confirm expenses</span>
        <span>{formattedDate}</span>
      </div>

      <div className="space-y-2">
        {entries.map((entry, i) => (
          <div key={i} className="flex items-center justify-between py-1.5">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-primary" />
              <span className="text-sm font-medium">{entry.category}</span>
              {entry.note && (
                <span className="text-xs text-muted-foreground">({entry.note})</span>
              )}
            </div>
            <div className="flex items-center text-sm font-semibold">
              <IndianRupee className="h-3 w-3" />
              {entry.amount.toLocaleString('en-IN')}
            </div>
          </div>
        ))}
      </div>

      {total !== undefined && entries.length > 1 && (
        <div className="flex items-center justify-between pt-2 border-t text-sm font-bold">
          <span>Total</span>
          <div className="flex items-center">
            <IndianRupee className="h-3.5 w-3.5" />
            {total.toLocaleString('en-IN')}
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 pt-1">
        <Button
          size="sm"
          className="flex-1"
          onClick={onConfirm}
          disabled={isPending}
          aria-label="Save expenses"
        >
          <Check className="h-4 w-4 mr-1" />
          {isPending ? 'Saving...' : 'Save'}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={onEdit}
          disabled={isPending}
          aria-label="Edit expenses"
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={onCancel}
          disabled={isPending}
          aria-label="Cancel"
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
