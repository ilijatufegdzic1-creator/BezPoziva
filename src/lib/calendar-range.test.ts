import { describe, expect, it } from "vitest";
import { weekStartMonday } from "@/lib/booking";
import {
  openingCalendarRange,
  rangeHolds,
  weekRange,
  widenRange,
} from "@/lib/calendar-range";

describe("calendar range", () => {
  it("opens with the whole week in view, whatever day it is", () => {
    for (let day = 1; day <= 7; day += 1) {
      const today = `2026-06-0${day}`;
      const range = openingCalendarRange(today);
      expect(rangeHolds(range, weekStartMonday(today))).toBe(true);
      expect(rangeHolds(range, today)).toBe(true);
    }
  });

  it("grows to one stretch and stays the same object when nothing is new", () => {
    const range = { from: "2026-12-15", to: "2027-01-22" };
    expect(widenRange(range, weekRange("2026-12-24"))).toBe(range);
    expect(widenRange(range, { from: "2026-11-01", to: "2026-11-30" })).toEqual({
      from: "2026-11-01",
      to: "2027-01-22",
    });
    expect(widenRange(range, weekRange("2027-03-10"))).toEqual({
      from: "2026-12-15",
      to: "2027-03-14",
    });
  });
});
