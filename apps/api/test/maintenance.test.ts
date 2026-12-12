import { describe, it, expect } from "vitest";
import { addCalendarMonthsClamped, evaluateSchedule } from "../src/services/scheduleCalculator.js";

describe("GarageLedger Maintenance Rules", () => {
  it("clamps January 31 plus one month to February 28 in non-leap year", () => {
    const jan31 = new Date("2025-01-31T00:00:00Z");
    const nextMonth = addCalendarMonthsClamped(jan31, 1);
    expect(nextMonth.getUTCMonth()).toBe(1); // February
    expect(nextMonth.getUTCDate()).toBe(28);
  });

  it("identifies schedule as overdue when distance exceeded even if date is not reached", () => {
    const currentDate = new Date("2026-07-10T00:00:00Z");
    const currentOdo = 128001; // Exceeded 128,000 km threshold

    const lastServiceDate = new Date("2026-01-31T00:00:00Z");
    const lastServiceOdo = 120000;

    const result = evaluateSchedule(
      currentDate,
      currentOdo,
      lastServiceDate,
      lastServiceOdo,
      6, // 6 months -> July 31
      8000 // 8,000 km -> 128,000 km
    );

    expect(result.status).toBe("overdue");
    expect(result.dueOdometer).toBe(128000);
  });
});
