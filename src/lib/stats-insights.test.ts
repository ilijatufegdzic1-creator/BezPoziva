import { describe, expect, it } from "vitest";
import { INITIAL_HOURS } from "@/lib/booking";
import {
  barPercent,
  countChange,
  hourCells,
  hourShade,
  hourWindows,
  percentChange,
  previousPeriodTitle,
  shortRangeLabel,
  strongestWeekday,
  terminWord,
  weekdayAverages,
  workingHourSpan,
} from "@/lib/stats-insights";

const hours = (
  overrides: Record<number, Partial<(typeof INITIAL_HOURS)[number]>> = {},
) => INITIAL_HOURS.map((item) => ({ ...item, ...overrides[item.day] }));

describe("words", () => {
  it("declines termin", () => {
    expect(terminWord(1)).toBe("termin");
    expect(terminWord(2)).toBe("termina");
    expect(terminWord(11)).toBe("termina");
    expect(terminWord(21)).toBe("termin");
    expect(terminWord(111)).toBe("termina");
    expect(terminWord(10.2)).toBe("termina");
    expect(terminWord(0)).toBe("termina");
  });

  it("names the previous period", () => {
    expect(previousPeriodTitle(1)).toBe("U odnosu na prethodni dan");
    expect(previousPeriodTitle(3)).toBe("U odnosu na prethodna 3 dana");
    expect(previousPeriodTitle(7)).toBe("U odnosu na prethodnih 7 dana");
    expect(previousPeriodTitle(12)).toBe("U odnosu na prethodnih 12 dana");
    expect(previousPeriodTitle(21)).toBe("U odnosu na prethodni 21 dan");
    expect(previousPeriodTitle(30)).toBe("U odnosu na prethodnih 30 dana");
  });

  it("shortens a date range", () => {
    expect(shortRangeLabel("2026-11-19", "2026-12-18")).toBe(
      "19. nov – 18. dec",
    );
    expect(shortRangeLabel("2026-12-18", "2026-12-18")).toBe("18. dec");
  });
});

describe("weekdayAverages", () => {
  // 2026-12-07 is a Monday.
  const from = "2026-12-07";
  const to = "2026-12-20";

  it("divides by the open dates of each weekday, Monday first", () => {
    const rows = weekdayAverages(
      new Map([
        ["2026-12-07", 4],
        ["2026-12-14", 8],
        ["2026-12-11", 10],
        ["2026-12-18", 20],
      ]),
      from,
      to,
      hours({ 0: { enabled: false } }),
      ["2026-12-11"],
    );
    expect(rows.map((item) => item.short)).toEqual([
      "Pon",
      "Uto",
      "Sre",
      "Čet",
      "Pet",
      "Sub",
      "Ned",
    ]);
    expect(rows[0]).toMatchObject({ total: 12, openDays: 2, average: 6 });
    // One of the two Fridays was a closed day.
    expect(rows[4]).toMatchObject({ total: 30, openDays: 1, average: 30 });
    expect(rows[6]).toMatchObject({ total: 0, openDays: 0, average: 0 });
    expect(strongestWeekday(rows)?.name).toBe("petak");
  });

  it("still averages a weekday the salon no longer works", () => {
    const rows = weekdayAverages(
      new Map([["2026-12-13", 6]]),
      from,
      to,
      hours({ 0: { enabled: false } }),
      [],
    );
    expect(rows[6]).toMatchObject({ total: 6, openDays: 0, average: 3 });
  });

  it("has no strongest day without reservations", () => {
    const rows = weekdayAverages(new Map(), from, to, hours(), []);
    expect(rows.every((item) => item.average === 0)).toBe(true);
    expect(rows.every((item) => item.averageLabel === "0")).toBe(true);
    expect(strongestWeekday(rows)).toBeNull();
  });
});

describe("hours", () => {
  it("spans the working hours of all open days", () => {
    expect(workingHourSpan(hours())).toEqual({ first: 9, last: 18 });
    expect(
      workingHourSpan(
        hours({ 1: { start: "08:30", end: "20:30" }, 5: { end: "18:00" } }),
      ),
    ).toEqual({ first: 8, last: 20 });
    expect(
      workingHourSpan(INITIAL_HOURS.map((item) => ({ ...item, enabled: false }))),
    ).toBeNull();
  });

  it("makes one cell per working hour", () => {
    const cells = hourCells(new Map([[10, 3], [7, 9]]), { first: 9, last: 11 });
    expect(cells).toEqual([
      { hour: 9, count: 0 },
      { hour: 10, count: 3 },
      { hour: 11, count: 0 },
    ]);
  });

  it("falls back to the hours that have reservations", () => {
    expect(hourCells(new Map([[10, 3], [13, 1]]), null).map((c) => c.hour)).toEqual([
      10, 11, 12, 13,
    ]);
    expect(hourCells(new Map(), null)).toEqual([]);
  });

  it("finds the busiest and the quietest two hours", () => {
    const counts = [5, 6, 4, 1, 1, 5, 9, 9];
    const cells = counts.map((count, index) => ({ hour: 9 + index, count }));
    expect(hourWindows(cells)).toEqual({
      busiest: { from: 15, to: 17, count: 18 },
      quietest: { from: 12, to: 14, count: 2 },
    });
  });

  it("says nothing when there is nothing to compare", () => {
    expect(hourWindows([])).toEqual({ busiest: null, quietest: null });
    expect(
      hourWindows([
        { hour: 9, count: 0 },
        { hour: 10, count: 0 },
      ]),
    ).toEqual({ busiest: null, quietest: null });
    // Every stretch equally busy: no quietest one.
    const flat = [9, 10, 11, 12].map((hour) => ({ hour, count: 2 }));
    expect(hourWindows(flat).quietest).toBeNull();
    // A single hour.
    expect(hourWindows([{ hour: 9, count: 4 }])).toEqual({
      busiest: { from: 9, to: 10, count: 4 },
      quietest: null,
    });
  });

  it("shades in five steps", () => {
    expect(hourShade(0, 10)).toBe(0);
    expect(hourShade(1, 10)).toBe(1);
    expect(hourShade(5, 10)).toBe(2);
    expect(hourShade(10, 10)).toBe(4);
    expect(hourShade(3, 0)).toBe(0);
  });
});

describe("changes", () => {
  it("reports a percentage", () => {
    expect(percentChange(412, 368)).toEqual({ direction: "up", label: "▲ 12%" });
    expect(percentChange(90, 100)).toEqual({ direction: "down", label: "▼ 10%" });
    expect(percentChange(5, 5)).toEqual({ direction: "same", label: "bez promene" });
    expect(percentChange(5, 0)).toEqual({ direction: "up", label: "▲ novo" });
    expect(percentChange(0, 0).label).toBe("bez promene");
    expect(percentChange(1001, 1000).label).toBe("bez promene");
  });

  it("reports a count", () => {
    expect(countChange(17, 20)).toEqual({ direction: "down", label: "▼ 3 manje" });
    expect(countChange(4, 2)).toEqual({ direction: "up", label: "▲ 2 više" });
    expect(countChange(0, 0).label).toBe("bez promene");
  });

  it("sizes a bar", () => {
    expect(barPercent(50, 100)).toBe(50);
    expect(barPercent(1, 1000)).toBe(2);
    expect(barPercent(0, 100)).toBe(0);
    expect(barPercent(5, 0)).toBe(0);
    expect(barPercent(Number.NaN, 10)).toBe(0);
  });
});
