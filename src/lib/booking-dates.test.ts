import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BOOKING_HORIZON_MONTHS,
  addCalendarDays,
  bookingHorizonDays,
  isWithinBookingHorizon,
  lastBookableDate,
  todayInSalon,
  weekdayInSalon,
} from "@/lib/booking";

describe("booking dates & horizon", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-15T12:00:00+01:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("todayInSalon uses Europe/Belgrade calendar day", () => {
    expect(todayInSalon()).toBe("2026-03-15");
  });

  it("weekdayInSalon follows calendar weekday (Sunday=0)", () => {
    // 2026-03-15 is Sunday
    expect(weekdayInSalon("2026-03-15")).toBe(0);
    expect(weekdayInSalon("2026-03-16")).toBe(1);
  });

  it("addCalendarDays crosses month boundaries", () => {
    expect(addCalendarDays("2026-03-30", 3)).toBe("2026-04-02");
    expect(addCalendarDays("2026-01-31", 1)).toBe("2026-02-01");
  });

  it(`lastBookableDate is ${BOOKING_HORIZON_MONTHS} months ahead (clamped)`, () => {
    expect(lastBookableDate("2026-03-15")).toBe("2026-05-15");
    // Jan 31 + 2 months → Mar 31
    expect(lastBookableDate("2026-01-31")).toBe("2026-03-31");
    // Mar 31 + 2 months → May 31
    expect(lastBookableDate("2026-03-31")).toBe("2026-05-31");
  });

  it("isWithinBookingHorizon includes today and last day, excludes past and beyond", () => {
    const today = "2026-03-15";
    expect(isWithinBookingHorizon(today, today)).toBe(true);
    expect(isWithinBookingHorizon("2026-05-15", today)).toBe(true);
    expect(isWithinBookingHorizon("2026-03-14", today)).toBe(false);
    expect(isWithinBookingHorizon("2026-05-16", today)).toBe(false);
  });

  it("bookingHorizonDays is inclusive day count", () => {
    expect(bookingHorizonDays("2026-03-15")).toBe(62);
  });
});
