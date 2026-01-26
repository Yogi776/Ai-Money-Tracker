import { describe, it, expect } from "vitest";
import {
  getNextOccurrence,
  generateOccurrences,
  isWithinDedupeWindow,
  getOccurrencesBetween,
} from "./recurrence";

describe("Recurrence Algorithm", () => {
  describe("getNextOccurrence", () => {
    it("should calculate daily recurrence", () => {
      const schedule = {
        recurrenceType: "DAILY" as const,
        startDate: new Date("2024-01-01"),
        lastRunDate: new Date("2024-01-15"),
      };
      const next = getNextOccurrence(schedule, new Date("2024-01-15"));
      expect(next?.toISOString().split("T")[0]).toBe("2024-01-16");
    });

    it("should calculate weekly recurrence", () => {
      const schedule = {
        recurrenceType: "WEEKLY" as const,
        startDate: new Date("2024-01-01"),
        lastRunDate: new Date("2024-01-08"),
      };
      const next = getNextOccurrence(schedule, new Date("2024-01-09"));
      expect(next?.toISOString().split("T")[0]).toBe("2024-01-15");
    });

    it("should calculate monthly recurrence on specific date", () => {
      const schedule = {
        recurrenceType: "MONTHLY_DATE" as const,
        startDate: new Date("2024-01-05"),
        dayOfMonth: 5,
        lastRunDate: new Date("2024-01-05"),
      };
      const next = getNextOccurrence(schedule, new Date("2024-01-10"));
      expect(next?.toISOString().split("T")[0]).toBe("2024-02-05");
    });

    it("should handle 31st falling back to 28th in Feb", () => {
      const schedule = {
        recurrenceType: "MONTHLY_DATE" as const,
        startDate: new Date("2024-01-31"),
        dayOfMonth: 31,
        lastRunDate: new Date("2024-01-31"),
      };
      const next = getNextOccurrence(schedule, new Date("2024-02-01"));
      // Feb 2024 is a leap year, so Feb has 29 days
      expect(next?.toISOString().split("T")[0]).toBe("2024-02-29");
    });

    it("should handle 31st in non-leap year Feb", () => {
      const schedule = {
        recurrenceType: "MONTHLY_DATE" as const,
        startDate: new Date("2025-01-31"),
        dayOfMonth: 31,
        lastRunDate: new Date("2025-01-31"),
      };
      const next = getNextOccurrence(schedule, new Date("2025-02-01"));
      expect(next?.toISOString().split("T")[0]).toBe("2025-02-28");
    });

    it("should calculate last day of month recurrence", () => {
      const schedule = {
        recurrenceType: "MONTHLY_LAST_DAY" as const,
        startDate: new Date("2024-01-31"),
        lastRunDate: new Date("2024-01-31"),
      };
      const next = getNextOccurrence(schedule, new Date("2024-02-01"));
      expect(next?.toISOString().split("T")[0]).toBe("2024-02-29");
    });

    it("should calculate every N days recurrence", () => {
      const schedule = {
        recurrenceType: "EVERY_N_DAYS" as const,
        startDate: new Date("2024-01-01"),
        intervalDays: 28,
        lastRunDate: new Date("2024-01-01"),
      };
      const next = getNextOccurrence(schedule, new Date("2024-01-02"));
      expect(next?.toISOString().split("T")[0]).toBe("2024-01-29");
    });

    it("should calculate quarterly recurrence", () => {
      const schedule = {
        recurrenceType: "QUARTERLY" as const,
        startDate: new Date("2024-01-15"),
        lastRunDate: new Date("2024-01-15"),
      };
      const next = getNextOccurrence(schedule, new Date("2024-01-16"));
      expect(next?.toISOString().split("T")[0]).toBe("2024-04-15");
    });

    it("should calculate half-yearly recurrence", () => {
      const schedule = {
        recurrenceType: "HALF_YEARLY" as const,
        startDate: new Date("2024-01-15"),
        lastRunDate: new Date("2024-01-15"),
      };
      const next = getNextOccurrence(schedule, new Date("2024-01-16"));
      expect(next?.toISOString().split("T")[0]).toBe("2024-07-15");
    });

    it("should calculate yearly recurrence", () => {
      const schedule = {
        recurrenceType: "YEARLY" as const,
        startDate: new Date("2024-01-15"),
        lastRunDate: new Date("2024-01-15"),
      };
      const next = getNextOccurrence(schedule, new Date("2024-01-16"));
      expect(next?.toISOString().split("T")[0]).toBe("2025-01-15");
    });

    it("should return null if end date passed", () => {
      const schedule = {
        recurrenceType: "MONTHLY_DATE" as const,
        startDate: new Date("2024-01-05"),
        endDate: new Date("2024-03-01"),
        dayOfMonth: 5,
        lastRunDate: new Date("2024-02-05"),
      };
      const next = getNextOccurrence(schedule, new Date("2024-03-02"));
      expect(next).toBeNull();
    });
  });

  describe("generateOccurrences", () => {
    it("should generate 12 monthly occurrences", () => {
      const schedule = {
        recurrenceType: "MONTHLY_DATE" as const,
        startDate: new Date("2024-01-05"),
        dayOfMonth: 5,
      };
      const occurrences = generateOccurrences(schedule, 12, new Date("2024-01-01"));
      expect(occurrences).toHaveLength(12);
      expect(occurrences[0].toISOString().split("T")[0]).toBe("2024-01-05");
      expect(occurrences[11].toISOString().split("T")[0]).toBe("2024-12-05");
    });

    it("should respect end date", () => {
      const schedule = {
        recurrenceType: "MONTHLY_DATE" as const,
        startDate: new Date("2024-01-05"),
        endDate: new Date("2024-06-01"),
        dayOfMonth: 5,
      };
      const occurrences = generateOccurrences(schedule, 12, new Date("2024-01-01"));
      expect(occurrences.length).toBeLessThan(12);
      expect(occurrences[occurrences.length - 1].toISOString().split("T")[0]).toBe("2024-05-05");
    });
  });

  describe("isWithinDedupeWindow", () => {
    it("should detect duplicate within window", () => {
      const scheduleDate = new Date("2024-01-05");
      const existingDates = [new Date("2024-01-04"), new Date("2024-01-10")];
      expect(isWithinDedupeWindow(scheduleDate, existingDates, 3)).toBe(true);
    });

    it("should not detect duplicate outside window", () => {
      const scheduleDate = new Date("2024-01-05");
      const existingDates = [new Date("2024-01-01"), new Date("2024-01-15")];
      expect(isWithinDedupeWindow(scheduleDate, existingDates, 3)).toBe(false);
    });
  });

  describe("getOccurrencesBetween", () => {
    it("should get all occurrences in a date range", () => {
      const schedule = {
        recurrenceType: "MONTHLY_DATE" as const,
        startDate: new Date("2024-01-05"),
        dayOfMonth: 5,
      };
      const occurrences = getOccurrencesBetween(
        schedule,
        new Date("2024-03-01"),
        new Date("2024-06-30")
      );
      expect(occurrences).toHaveLength(4); // Mar, Apr, May, Jun
    });
  });
});
