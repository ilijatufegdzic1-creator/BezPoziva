import { describe, expect, it } from "vitest";
import { INITIAL_HOURS, type BusinessHours } from "@/lib/booking";
import { dayLoad, freeFrom, nextWorkingDay } from "@/lib/employee-load";

// Monday 2026-03-16; winter time, so +01:00.
const MONDAY = "2026-03-16";

const hours = (patch: Partial<BusinessHours> = {}): BusinessHours[] =>
  INITIAL_HOURS.map((item) =>
    item.day === 0
      ? { ...item, enabled: false }
      : { ...item, enabled: true, start: "09:00", end: "17:00", ...patch },
  );

const booked = (from: string, to: string) => ({
  staffId: "a",
  startTime: `${MONDAY}T${from}:00+01:00`,
  endTime: `${MONDAY}T${to}:00+01:00`,
});

describe("dayLoad", () => {
  it("counts booked time inside working hours and leaves the pause out of work time", () => {
    const load = dayLoad(
      hours({ breakStart: "13:00", breakEnd: "13:30" }),
      [],
      [booked("09:00", "10:00"), booked("09:30", "10:30"), booked("16:30", "17:30")],
      MONDAY,
    );
    expect(load.working).toEqual({ start: 540, end: 1020 });
    expect(load.pauses).toEqual([{ start: 780, end: 810 }]);
    expect(load.count).toBe(3);
    // 09:00–10:30 merged, plus the half hour of the last one that is inside.
    expect(load.busyMinutes).toBe(120);
    expect(load.workMinutes).toBe(450);
  });

  it("has no working time on a closed day or a day off", () => {
    expect(dayLoad(hours(), [MONDAY], [], MONDAY).working).toBeNull();
    expect(dayLoad(hours(), [], [], "2026-03-15").working).toBeNull();
  });
});

describe("freeFrom", () => {
  const load = dayLoad(
    hours({ breakStart: "11:00", breakEnd: "11:30" }),
    [],
    [booked("09:00", "10:50")],
    MONDAY,
  );

  it("skips appointments, the pause and gaps under a quarter of an hour", () => {
    // 10:50–11:00 is only ten minutes, then the pause runs to 11:30.
    expect(freeFrom(load, 8 * 60)).toBe(11 * 60 + 30);
  });

  it("starts from now when the employee is free", () => {
    expect(freeFrom(load, 14 * 60 + 2)).toBe(14 * 60 + 5);
  });

  it("is null when the rest of the day is over", () => {
    expect(freeFrom(load, 16 * 60 + 50)).toBeNull();
  });
});

describe("time off", () => {
  const timeOff = [{ start: MONDAY, end: "2026-03-18" }];

  it("has no working time on a day of time off, and still counts what is booked", () => {
    const load = dayLoad(hours(), [], [booked("09:00", "10:00")], MONDAY, timeOff);
    expect(load.working).toBeNull();
    expect(load.timeOff).toBe(true);
    expect(load.workMinutes).toBe(0);
    expect(load.count).toBe(1);
    expect(dayLoad(hours(), [], [], "2026-03-19", timeOff).timeOff).toBe(false);
  });

  it("looks for the next working day after the time off", () => {
    expect(nextWorkingDay(hours(), [], "2026-03-15", timeOff)?.dateKey).toBe(
      "2026-03-19",
    );
  });
});

describe("nextWorkingDay", () => {
  it("names tomorrow, or the weekday further ahead", () => {
    expect(nextWorkingDay(hours(), [], "2026-03-15")?.label).toBe("sutra");
    // Saturday: Sunday is off, so Monday comes next.
    const next = nextWorkingDay(hours(), [], "2026-03-14");
    expect(next).toEqual({
      dateKey: MONDAY,
      label: "ponedeljak",
      hours: "09:00–17:00",
    });
  });
});
