'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Calendar, ChevronDown } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export type PeriodType = 'this_month' | 'last_month' | 'this_quarter' | 'this_year' | 'custom';

export interface DateRange {
  from: Date;
  to: Date;
  label: string;
}

interface PeriodFilterProps {
  selectedPeriod: PeriodType;
  onPeriodChange: (period: PeriodType, dateRange: DateRange) => void;
  customRange?: { from: Date; to: Date };
}

// Helper functions for date calculations
const startOfMonth = (date: Date): Date => {
  return new Date(date.getFullYear(), date.getMonth(), 1);
};

const endOfMonth = (date: Date): Date => {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
};

const startOfQuarter = (date: Date): Date => {
  const quarter = Math.floor(date.getMonth() / 3);
  return new Date(date.getFullYear(), quarter * 3, 1);
};

const endOfQuarter = (date: Date): Date => {
  const quarter = Math.floor(date.getMonth() / 3);
  return new Date(date.getFullYear(), quarter * 3 + 3, 0, 23, 59, 59, 999);
};

const startOfYear = (date: Date): Date => {
  return new Date(date.getFullYear(), 0, 1);
};

const endOfYear = (date: Date): Date => {
  return new Date(date.getFullYear(), 11, 31, 23, 59, 59, 999);
};

const subMonths = (date: Date, months: number): Date => {
  const result = new Date(date);
  result.setMonth(result.getMonth() - months);
  return result;
};

export const getDateRange = (period: PeriodType, customFrom?: Date, customTo?: Date): DateRange => {
  const now = new Date();
  
  switch (period) {
    case 'this_month':
      return {
        from: startOfMonth(now),
        to: endOfMonth(now),
        label: 'This Month',
      };
    case 'last_month':
      const lastMonth = subMonths(now, 1);
      return {
        from: startOfMonth(lastMonth),
        to: endOfMonth(lastMonth),
        label: 'Last Month',
      };
    case 'this_quarter':
      return {
        from: startOfQuarter(now),
        to: endOfQuarter(now),
        label: 'This Quarter',
      };
    case 'this_year':
      return {
        from: startOfYear(now),
        to: endOfYear(now),
        label: 'This Year',
      };
    case 'custom':
      return {
        from: customFrom || startOfMonth(now),
        to: customTo || endOfMonth(now),
        label: 'Custom Range',
      };
    default:
      return {
        from: startOfMonth(now),
        to: endOfMonth(now),
        label: 'This Month',
      };
  }
};

const formatDateForInput = (date: Date): string => {
  return date.toISOString().split('T')[0];
};

export function PeriodFilter({ selectedPeriod, onPeriodChange, customRange }: PeriodFilterProps) {
  const [showCustom, setShowCustom] = useState(false);
  const [customFrom, setCustomFrom] = useState<string>(
    customRange ? formatDateForInput(customRange.from) : formatDateForInput(new Date())
  );
  const [customTo, setCustomTo] = useState<string>(
    customRange ? formatDateForInput(customRange.to) : formatDateForInput(new Date())
  );

  const periods: { id: PeriodType; label: string }[] = [
    { id: 'this_month', label: 'This Month' },
    { id: 'last_month', label: 'Last Month' },
    { id: 'this_quarter', label: 'This Quarter' },
    { id: 'this_year', label: 'This Year' },
  ];

  const handlePeriodClick = (period: PeriodType) => {
    if (period === 'custom') {
      setShowCustom(true);
    } else {
      setShowCustom(false);
      const dateRange = getDateRange(period);
      onPeriodChange(period, dateRange);
    }
  };

  const handleCustomApply = () => {
    const from = new Date(customFrom);
    const to = new Date(customTo);
    to.setHours(23, 59, 59, 999);
    const dateRange = getDateRange('custom', from, to);
    onPeriodChange('custom', dateRange);
    setShowCustom(false);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Period Buttons */}
      {periods.map((period) => (
        <Button
          key={period.id}
          variant={selectedPeriod === period.id ? 'default' : 'outline'}
          size="sm"
          onClick={() => handlePeriodClick(period.id)}
          className={selectedPeriod === period.id ? 'bg-emerald-600 hover:bg-emerald-700' : ''}
        >
          {period.label}
        </Button>
      ))}

      {/* Custom Button with Dropdown */}
      <div className="relative">
        <Button
          variant={selectedPeriod === 'custom' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setShowCustom(!showCustom)}
          className={selectedPeriod === 'custom' ? 'bg-emerald-600 hover:bg-emerald-700' : ''}
        >
          <Calendar className="mr-1 h-4 w-4" />
          Custom
          <ChevronDown className="ml-1 h-4 w-4" />
        </Button>

        {/* Custom Date Range Dropdown */}
        {showCustom && (
          <div className="absolute top-full right-0 mt-2 p-4 bg-background border rounded-lg shadow-lg z-50 min-w-[280px]">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="from-date">From</Label>
                <Input
                  id="from-date"
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="to-date">To</Label>
                <Input
                  id="to-date"
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                />
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowCustom(false)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={handleCustomApply}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                >
                  Apply
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Show selected date range */}
      {selectedPeriod && (
        <span className="text-sm text-muted-foreground ml-2">
          {(() => {
            const range = getDateRange(
              selectedPeriod,
              customRange?.from,
              customRange?.to
            );
            return `${range.from.toLocaleDateString()} - ${range.to.toLocaleDateString()}`;
          })()}
        </span>
      )}
    </div>
  );
}
