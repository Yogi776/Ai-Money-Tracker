import {
  addDays,
  addMonths,
  addYears,
  setDate,
  lastDayOfMonth,
  isBefore,
  isAfter,
  startOfDay,
  differenceInDays,
} from "date-fns";
import { RecurringSchedule } from "@prisma/client";

export type RecurrenceType =
  | "DAILY"
  | "WEEKLY"
  | "MONTHLY_DATE"
  | "MONTHLY_LAST_DAY"
  | "EVERY_N_DAYS"
  | "QUARTERLY"
  | "HALF_YEARLY"
  | "YEARLY";

interface ScheduleInput {
  recurrenceType: RecurrenceType;
  startDate: Date;
  endDate?: Date | null;
  dayOfMonth?: number | null;
  intervalDays?: number | null;
  lastRunDate?: Date | null;
}

/**
 * Calculate the next occurrence date for a recurring schedule
 */
export function getNextOccurrence(schedule: ScheduleInput, fromDate?: Date): Date | null {
  const now = startOfDay(fromDate || new Date());
  const startDate = startOfDay(new Date(schedule.startDate));
  const endDate = schedule.endDate ? startOfDay(new Date(schedule.endDate)) : null;
  const lastRun = schedule.lastRunDate ? startOfDay(new Date(schedule.lastRunDate)) : null;

  // If end date has passed, no more occurrences
  if (endDate && isAfter(now, endDate)) {
    return null;
  }

  // Calculate base date (either last run date or start date)
  const baseDate = lastRun && isAfter(lastRun, startDate) ? lastRun : startDate;

  let nextDate: Date;

  switch (schedule.recurrenceType) {
    case "DAILY":
      nextDate = lastRun ? addDays(lastRun, 1) : startDate;
      break;

    case "WEEKLY":
      nextDate = lastRun ? addDays(lastRun, 7) : startDate;
      break;

    case "MONTHLY_DATE":
      nextDate = getNextMonthlyDate(baseDate, schedule.dayOfMonth || 1, lastRun);
      break;

    case "MONTHLY_LAST_DAY":
      nextDate = getNextLastDayOfMonth(baseDate, lastRun);
      break;

    case "EVERY_N_DAYS":
      nextDate = lastRun
        ? addDays(lastRun, schedule.intervalDays || 1)
        : startDate;
      break;

    case "QUARTERLY":
      nextDate = lastRun ? addMonths(lastRun, 3) : startDate;
      break;

    case "HALF_YEARLY":
      nextDate = lastRun ? addMonths(lastRun, 6) : startDate;
      break;

    case "YEARLY":
      nextDate = lastRun ? addYears(lastRun, 1) : startDate;
      break;

    default:
      return null;
  }

  // Ensure next date is not before now
  while (isBefore(nextDate, now)) {
    nextDate = advanceByRecurrence(nextDate, schedule);
  }

  // Check if within bounds
  if (endDate && isAfter(nextDate, endDate)) {
    return null;
  }

  return nextDate;
}

/**
 * Get next monthly date, handling months with fewer days
 * e.g., 31st falls back to 30th or 28th
 */
function getNextMonthlyDate(baseDate: Date, dayOfMonth: number, lastRun: Date | null): Date {
  let targetDate = lastRun ? addMonths(lastRun, 1) : baseDate;
  
  // Get the actual last day of the target month
  const lastDay = lastDayOfMonth(targetDate).getDate();
  
  // Use the lesser of dayOfMonth and lastDay
  const actualDay = Math.min(dayOfMonth, lastDay);
  
  return setDate(targetDate, actualDay);
}

/**
 * Get next last day of month
 */
function getNextLastDayOfMonth(baseDate: Date, lastRun: Date | null): Date {
  const targetMonth = lastRun ? addMonths(lastRun, 1) : baseDate;
  return lastDayOfMonth(targetMonth);
}

/**
 * Advance a date by one recurrence interval
 */
function advanceByRecurrence(date: Date, schedule: ScheduleInput): Date {
  switch (schedule.recurrenceType) {
    case "DAILY":
      return addDays(date, 1);
    case "WEEKLY":
      return addDays(date, 7);
    case "MONTHLY_DATE":
    case "MONTHLY_LAST_DAY":
      return addMonths(date, 1);
    case "EVERY_N_DAYS":
      return addDays(date, schedule.intervalDays || 1);
    case "QUARTERLY":
      return addMonths(date, 3);
    case "HALF_YEARLY":
      return addMonths(date, 6);
    case "YEARLY":
      return addYears(date, 1);
    default:
      return addDays(date, 1);
  }
}

/**
 * Generate future occurrences for preview
 */
export function generateOccurrences(
  schedule: ScheduleInput,
  count: number = 12,
  fromDate?: Date
): Date[] {
  const occurrences: Date[] = [];
  let currentDate = fromDate || new Date();

  for (let i = 0; i < count; i++) {
    const next = getNextOccurrence(
      {
        ...schedule,
        lastRunDate: occurrences.length > 0 ? occurrences[occurrences.length - 1] : schedule.lastRunDate,
      },
      currentDate
    );

    if (!next) break;
    occurrences.push(next);
    currentDate = next;
  }

  return occurrences;
}

/**
 * Check if an expense already exists within the deduplication window
 */
export function isWithinDedupeWindow(
  scheduleDate: Date,
  existingDates: Date[],
  windowDays: number
): boolean {
  return existingDates.some((existing) => {
    const diff = Math.abs(differenceInDays(scheduleDate, existing));
    return diff <= windowDays;
  });
}

/**
 * Calculate occurrences between two dates
 */
export function getOccurrencesBetween(
  schedule: ScheduleInput,
  startRange: Date,
  endRange: Date
): Date[] {
  const occurrences: Date[] = [];
  let tempSchedule: ScheduleInput = { ...schedule, lastRunDate: null };
  let safetyCounter = 0;
  const maxIterations = 1000;

  while (safetyCounter < maxIterations) {
    const next = getNextOccurrence(tempSchedule);
    if (!next) break;

    if (isAfter(next, endRange)) break;

    if (!isBefore(next, startRange)) {
      occurrences.push(next);
    }

    tempSchedule = { ...tempSchedule, lastRunDate: next };
    safetyCounter++;
  }

  return occurrences;
}

/**
 * Format recurrence type for display
 */
export function formatRecurrenceType(
  type: RecurrenceType,
  dayOfMonth?: number | null,
  intervalDays?: number | null
): string {
  switch (type) {
    case "DAILY":
      return "Daily";
    case "WEEKLY":
      return "Weekly";
    case "MONTHLY_DATE":
      return dayOfMonth
        ? `Monthly on ${getOrdinal(dayOfMonth)}`
        : "Monthly";
    case "MONTHLY_LAST_DAY":
      return "Monthly (last day)";
    case "EVERY_N_DAYS":
      return intervalDays
        ? `Every ${intervalDays} days`
        : "Custom interval";
    case "QUARTERLY":
      return "Quarterly";
    case "HALF_YEARLY":
      return "Half-yearly";
    case "YEARLY":
      return "Yearly";
    default:
      return type;
  }
}

/**
 * Get ordinal suffix for a number
 */
function getOrdinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
