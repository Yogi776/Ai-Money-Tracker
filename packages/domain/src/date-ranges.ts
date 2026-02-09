/**
 * Utility functions for date range calculations used across analytics, budgets, and forecasting.
 */

export interface DateRange {
  start: Date;
  end: Date;
}

export type Period = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';

/**
 * Get start and end of the current period.
 */
export function getCurrentPeriod(period: Period, referenceDate = new Date()): DateRange {
  const date = new Date(referenceDate);

  switch (period) {
    case 'daily':
      return {
        start: new Date(date.getFullYear(), date.getMonth(), date.getDate()),
        end: new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999),
      };
    case 'weekly': {
      const dayOfWeek = date.getDay();
      const start = new Date(date);
      start.setDate(date.getDate() - dayOfWeek);
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      end.setHours(23, 59, 59, 999);
      return { start, end };
    }
    case 'monthly':
      return {
        start: new Date(date.getFullYear(), date.getMonth(), 1),
        end: new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999),
      };
    case 'quarterly': {
      const quarter = Math.floor(date.getMonth() / 3);
      return {
        start: new Date(date.getFullYear(), quarter * 3, 1),
        end: new Date(date.getFullYear(), quarter * 3 + 3, 0, 23, 59, 59, 999),
      };
    }
    case 'yearly':
      return {
        start: new Date(date.getFullYear(), 0, 1),
        end: new Date(date.getFullYear(), 11, 31, 23, 59, 59, 999),
      };
  }
}

/**
 * Get N previous periods for trend analysis.
 */
export function getPreviousPeriods(
  period: Period,
  count: number,
  referenceDate = new Date(),
): DateRange[] {
  const ranges: DateRange[] = [];
  const date = new Date(referenceDate);

  for (let i = count; i >= 1; i--) {
    const ref = new Date(date);
    switch (period) {
      case 'daily':
        ref.setDate(ref.getDate() - i);
        break;
      case 'weekly':
        ref.setDate(ref.getDate() - i * 7);
        break;
      case 'monthly':
        ref.setMonth(ref.getMonth() - i);
        break;
      case 'quarterly':
        ref.setMonth(ref.getMonth() - i * 3);
        break;
      case 'yearly':
        ref.setFullYear(ref.getFullYear() - i);
        break;
    }
    ranges.push(getCurrentPeriod(period, ref));
  }

  return ranges;
}

/**
 * Calculate the number of days in a date range.
 */
export function daysBetween(start: Date, end: Date): number {
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round(Math.abs(end.getTime() - start.getTime()) / msPerDay);
}
