import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format amount in Indian Rupee style (1,00,000)
 */
export function formatINR(amount: number | string): string {
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  if (isNaN(num)) return "₹0";
  
  const formatted = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(num);
  
  return formatted;
}

/**
 * Format amount without currency symbol
 */
export function formatNumber(amount: number | string): string {
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  if (isNaN(num)) return "0";
  
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(num);
}

/**
 * Parse Indian formatted number string to number
 */
export function parseINR(str: string): number {
  // Remove currency symbol, commas, and spaces
  const cleaned = str.replace(/[₹,\s]/g, "");
  return parseFloat(cleaned) || 0;
}

/**
 * Get fiscal year for Indian context (Apr-Mar)
 */
export function getFiscalYear(date: Date): { start: Date; end: Date; label: string } {
  const year = date.getFullYear();
  const month = date.getMonth();
  
  // If month is Jan-Mar (0-2), fiscal year started previous year
  const fyStartYear = month < 3 ? year - 1 : year;
  const fyEndYear = fyStartYear + 1;
  
  return {
    start: new Date(fyStartYear, 3, 1), // April 1
    end: new Date(fyEndYear, 2, 31),    // March 31
    label: `FY ${fyStartYear}-${fyEndYear.toString().slice(-2)}`,
  };
}

/**
 * Get quarter for a date
 */
export function getQuarter(date: Date): { quarter: number; start: Date; end: Date; label: string } {
  const month = date.getMonth();
  const year = date.getFullYear();
  const quarter = Math.floor(month / 3) + 1;
  
  const startMonth = (quarter - 1) * 3;
  const endMonth = startMonth + 2;
  
  return {
    quarter,
    start: new Date(year, startMonth, 1),
    end: new Date(year, endMonth + 1, 0), // Last day of end month
    label: `Q${quarter} ${year}`,
  };
}

/**
 * Get Indian fiscal quarter (Q1 = Apr-Jun, etc.)
 */
export function getFiscalQuarter(date: Date): { quarter: number; start: Date; end: Date; label: string } {
  const month = date.getMonth();
  const year = date.getFullYear();
  
  // Map calendar months to fiscal quarters
  // Apr(3)-Jun(5) = Q1, Jul(6)-Sep(8) = Q2, Oct(9)-Dec(11) = Q3, Jan(0)-Mar(2) = Q4
  let fq: number;
  let fyStartYear: number;
  
  if (month >= 3 && month <= 5) {
    fq = 1;
    fyStartYear = year;
  } else if (month >= 6 && month <= 8) {
    fq = 2;
    fyStartYear = year;
  } else if (month >= 9 && month <= 11) {
    fq = 3;
    fyStartYear = year;
  } else {
    fq = 4;
    fyStartYear = year - 1;
  }
  
  const quarterStartMonths = [3, 6, 9, 0]; // Apr, Jul, Oct, Jan
  const startMonth = quarterStartMonths[fq - 1];
  const startYear = fq === 4 ? fyStartYear + 1 : fyStartYear;
  
  const endMonth = startMonth + 2;
  const endYear = startYear;
  
  return {
    quarter: fq,
    start: new Date(startYear, startMonth, 1),
    end: new Date(endYear, endMonth + 1, 0),
    label: `FQ${fq} ${fyStartYear}-${(fyStartYear + 1).toString().slice(-2)}`,
  };
}

/**
 * Truncate text with ellipsis
 */
export function truncate(str: string, length: number): string {
  if (str.length <= length) return str;
  return str.slice(0, length - 3) + "...";
}

/**
 * Generate a random ID
 */
export function generateId(): string {
  return Math.random().toString(36).substring(2, 15);
}

/**
 * Debounce function
 */
export function debounce<T extends (...args: unknown[]) => unknown>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout;
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

/**
 * Sleep utility for async operations
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Safe JSON parse
 */
export function safeJsonParse<T>(str: string, fallback: T): T {
  try {
    return JSON.parse(str) as T;
  } catch {
    return fallback;
  }
}

/**
 * Calculate percentage
 */
export function percentage(part: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((part / total) * 100);
}

/**
 * Get date range labels
 */
export function getDateRangeLabel(start: Date, end: Date): string {
  const formatter = new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return `${formatter.format(start)} - ${formatter.format(end)}`;
}
