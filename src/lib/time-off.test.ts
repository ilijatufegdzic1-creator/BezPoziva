import { describe, expect, it } from "vitest";
import { INITIAL_HOURS } from "@/lib/booking";
import {
  timeOffLabel,
  timeOffLength,
  timeOffProblem,
  timeOffUntilLabel,
  workingDaysIn,
  workingDaysLabel,
} from "@/lib/time-off";

const TODAY = "2026-12-21";

// Monday to Saturday; Sunday off.
const hours = INITIAL_HOURS.map((item) => ({ ...item, enabled: item.day !== 0 }));

describe("timeOffProblem", () => {
  it("accepts a period that is not over, one day included", () => {
    expect(timeOffProblem(TODAY, TODAY, TODAY)).toBe("");
    expect(timeOffProblem("2026-12-23", "2027-01-06", TODAY)).toBe("");
    // Started before today (sick leave since yesterday) and still running.
    expect(timeOffProblem("2026-12-20", "2026-12-22", TODAY)).toBe("");
  });

  it("names what is wrong", () => {
    expect(timeOffProblem(null, TODAY, TODAY)).toMatch(/Izaberite/);
    expect(timeOffProblem("2026-12-24", "2026-12-23", TODAY)).toMatch(/pre poslednjeg/);
    expect(timeOffProblem("2026-12-01", "2026-12-20", TODAY)).toMatch(/prošao/);
    expect(timeOffProblem("2026-12-21", "2028-01-01", TODAY)).toMatch(/godinu dana/);
  });
});

describe("labels", () => {
  it("shows one day, a period, and the year when it is not this year", () => {
    expect(timeOffLabel({ start: "2026-12-23", end: "2026-12-23" }, TODAY)).toBe(
      "23. dec",
    );
    expect(timeOffLabel({ start: "2026-12-23", end: "2027-01-06" }, TODAY)).toBe(
      "23. dec – 6. jan 2027.",
    );
    expect(timeOffUntilLabel("2026-12-24", TODAY)).toBe("čet 24. dec");
  });

  it("declines the working days", () => {
    expect([1, 2, 5, 11, 12, 21, 22, 25].map(workingDaysLabel)).toEqual([
      "1 radni dan",
      "2 radna dana",
      "5 radnih dana",
      "11 radnih dana",
      "12 radnih dana",
      "21 radni dan",
      "22 radna dana",
      "25 radnih dana",
    ]);
  });
});

describe("workingDaysIn", () => {
  it("counts the person's working days the salon is open on", () => {
    // Mon 21 – Sun 27 Dec 2026: six working days, one of them a closed day.
    const week = { start: "2026-12-21", end: "2026-12-27" };
    expect(timeOffLength(week)).toBe(7);
    expect(workingDaysIn(week, hours)).toBe(6);
    expect(workingDaysIn(week, hours, ["2026-12-25"])).toBe(5);
    expect(workingDaysIn({ start: "2026-12-27", end: "2026-12-27" }, hours)).toBe(0);
  });
});
