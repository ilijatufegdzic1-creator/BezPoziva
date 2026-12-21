import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  INITIAL_HOURS,
  clampHoursToSalon,
  employeeCanTake,
  findFirstAvailable,
  getAvailableSlots,
  isOnTimeOff,
  isWorkingDay,
  timeOffAround,
  timeOffFromRows,
  type BusyInterval,
  type BusinessHours,
  type Employee,
  type Service,
} from "@/lib/booking";

const service: Service = {
  id: "svc-1",
  name: "Šišanje",
  duration: 30,
  price: "1500 RSD",
  sortOrder: 0,
  category: "",
  details: "",
};

const weekdayHours = (start = "09:00", end = "12:00"): BusinessHours[] =>
  INITIAL_HOURS.map((item) =>
    item.day === 0
      ? { ...item, enabled: false }
      : { ...item, enabled: true, start, end },
  );

const employee = (id: string, hours = weekdayHours()): Employee => ({
  id,
  name: id,
  hours,
  serviceIds: [service.id],
});

describe("slots & salon hours clamp", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // Monday 2026-03-16, early morning so all slots are in the future
    vi.setSystemTime(new Date("2026-03-16T06:00:00+01:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("clampHoursToSalon narrows employee hours to salon window", () => {
    const employeeHours = weekdayHours("08:00", "20:00");
    const salonHours = weekdayHours("09:00", "17:00");
    const clamped = clampHoursToSalon(employeeHours, salonHours);
    const monday = clamped.find((item) => item.day === 1)!;
    expect(monday.enabled).toBe(true);
    expect(monday.start).toBe("09:00");
    expect(monday.end).toBe("17:00");
  });

  it("clampHoursToSalon disables day when salon is closed", () => {
    const employeeHours = weekdayHours();
    const salonHours = INITIAL_HOURS.map((item) =>
      item.day === 1 ? { ...item, enabled: false } : item,
    );
    const clamped = clampHoursToSalon(employeeHours, salonHours);
    expect(clamped.find((item) => item.day === 1)?.enabled).toBe(false);
  });

  it("getAvailableSlots returns 30-minute steps inside working hours", () => {
    const slots = getAvailableSlots({
      service,
      date: "2026-03-16",
      employees: [employee("e1")],
      appointments: [],
      staffId: null,
    });
    expect(slots).toEqual(["09:00", "09:30", "10:00", "10:30", "11:00", "11:30"]);
  });

  it("getAvailableSlots returns empty on closed days", () => {
    const slots = getAvailableSlots({
      service,
      date: "2026-03-16",
      employees: [employee("e1")],
      appointments: [],
      staffId: null,
      closedDays: ["2026-03-16"],
    });
    expect(slots).toEqual([]);
  });

  it("offers nothing with an employee who is on time off, both ends included", () => {
    const away = {
      ...employee("e1"),
      timeOff: [{ start: "2026-03-16", end: "2026-03-17" }],
    };
    const slotsOn = (date: string, employees: Employee[], staffId: string | null) =>
      getAvailableSlots({ service, date, employees, appointments: [], staffId });

    expect(slotsOn("2026-03-16", [away], null)).toEqual([]);
    expect(slotsOn("2026-03-17", [away], "e1")).toEqual([]);
    expect(slotsOn("2026-03-18", [away], "e1")).toHaveLength(6);
    expect(isWorkingDay("2026-03-16", [away], null)).toBe(false);
    expect(isWorkingDay("2026-03-18", [away], null)).toBe(true);
  });

  it("leaves a colleague's slots open while one employee is on time off", () => {
    const away = {
      ...employee("e1", weekdayHours("08:00", "20:00")),
      timeOff: [{ start: "2026-03-16", end: "2026-03-16" }],
    };
    const here = employee("e2");
    const options = {
      service,
      date: "2026-03-16",
      employees: [away, here],
      appointments: [],
    };
    // The window is the colleague's hours, not the absent person's longer day.
    expect(getAvailableSlots({ ...options, staffId: null })).toEqual([
      "09:00",
      "09:30",
      "10:00",
      "10:30",
      "11:00",
      "11:30",
    ]);
    expect(getAvailableSlots({ ...options, staffId: "e1" })).toEqual([]);
    expect(isWorkingDay("2026-03-16", [away, here], null)).toBe(true);
    expect(isWorkingDay("2026-03-16", [away, here], "e1")).toBe(false);
    expect(
      employeeCanTake(
        away,
        "2026-03-16",
        new Date("2026-03-16T10:00:00+01:00"),
        new Date("2026-03-16T10:30:00+01:00"),
      ),
    ).toBe(false);
  });

  it("joins periods that follow each other into one absence", () => {
    const timeOff = [
      { start: "2026-03-18", end: "2026-03-20" },
      { start: "2026-03-16", end: "2026-03-17" },
      { start: "2026-03-25", end: "2026-03-26" },
    ];
    expect(timeOffAround("2026-03-16", timeOff)).toEqual({
      start: "2026-03-16",
      end: "2026-03-20",
    });
    expect(timeOffAround("2026-03-21", timeOff)).toBeNull();
    expect(isOnTimeOff("2026-03-26", timeOff)).toBe(true);
    expect(isOnTimeOff("2026-03-27", timeOff)).toBe(false);
  });

  it("timeOffFromRows drops periods that are over", () => {
    expect(
      timeOffFromRows(
        [
          { start_date: "2026-03-20", end_date: "2026-03-22" },
          { start_date: "2026-03-01", end_date: "2026-03-15" },
          { start_date: "2026-03-10", end_date: "2026-03-16" },
        ],
        "2026-03-16",
      ),
    ).toEqual([
      { start: "2026-03-10", end: "2026-03-16" },
      { start: "2026-03-20", end: "2026-03-22" },
    ]);
  });

  it("getAvailableSlots skips overlapping busy intervals", () => {
    const busy: BusyInterval[] = [
      {
        staffId: "e1",
        startTime: new Date("2026-03-16T09:00:00+01:00").toISOString(),
        endTime: new Date("2026-03-16T10:00:00+01:00").toISOString(),
        status: "confirmed",
      },
    ];
    const slots = getAvailableSlots({
      service,
      date: "2026-03-16",
      employees: [employee("e1")],
      appointments: busy,
      staffId: "e1",
    });
    expect(slots).not.toContain("09:00");
    expect(slots).not.toContain("09:30");
    expect(slots[0]).toBe("10:00");
  });
});

describe("pauses", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-16T06:00:00+01:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const withBreak = (
    hours: BusinessHours[],
    breakStart: string,
    breakEnd: string,
  ) => hours.map((item) => ({ ...item, breakStart, breakEnd }));

  const slotsFor = (employees: Employee[], duration = 30) =>
    getAvailableSlots({
      service: { ...service, duration },
      date: "2026-03-16",
      employees,
      appointments: [],
      staffId: null,
    });

  it("offers nothing that starts in or runs into the employee's pause", () => {
    const hours = withBreak(weekdayHours("09:00", "13:00"), "10:30", "11:30");
    expect(slotsFor([employee("a", hours)])).toEqual([
      "09:00",
      "09:30",
      "10:00",
      "11:30",
      "12:00",
      "12:30",
    ]);
    // An hour-long service cannot start at 10:00: it would end inside the pause.
    expect(slotsFor([employee("a", hours)], 60)).toEqual([
      "09:00",
      "09:30",
      "11:30",
      "12:00",
    ]);
  });

  it("applies the salon's pause to every employee", () => {
    const salon = withBreak(weekdayHours("09:00", "12:00"), "10:00", "11:00");
    const clamped = clampHoursToSalon(weekdayHours("09:00", "12:00"), salon);
    expect(slotsFor([employee("a", clamped)])).toEqual([
      "09:00",
      "09:30",
      "11:00",
      "11:30",
    ]);
  });

  it("keeps a slot open while another employee is not on pause", () => {
    const paused = withBreak(weekdayHours("09:00", "11:00"), "09:30", "10:30");
    expect(
      slotsFor([employee("a", paused), employee("b", weekdayHours("09:00", "11:00"))]),
    ).toEqual(["09:00", "09:30", "10:00", "10:30"]);
  });

  it("ignores a pause whose end is not after its start", () => {
    const hours = withBreak(weekdayHours("09:00", "10:30"), "10:00", "10:00");
    expect(slotsFor([employee("a", hours)])).toEqual(["09:00", "09:30", "10:00"]);
  });
});

describe("findFirstAvailable", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-16T06:00:00+01:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const busyAll = (date: string): BusyInterval => ({
    staffId: "e1",
    startTime: new Date(`${date}T09:00:00+01:00`).toISOString(),
    endTime: new Date(`${date}T12:00:00+01:00`).toISOString(),
    status: "confirmed",
  });

  it("returns today's first time when today has room", () => {
    expect(
      findFirstAvailable({
        service,
        employees: [employee("e1")],
        appointments: [],
        staffId: null,
      }),
    ).toEqual({ date: "2026-03-16", slot: "09:00" });
  });

  it("skips full and closed days", () => {
    expect(
      findFirstAvailable({
        service,
        employees: [employee("e1")],
        appointments: [busyAll("2026-03-16")],
        staffId: null,
        closedDays: ["2026-03-17"],
      }),
    ).toEqual({ date: "2026-03-18", slot: "09:00" });
  });

  it("returns null when nothing is free up to the last day", () => {
    expect(
      findFirstAvailable({
        service,
        employees: [employee("e1")],
        appointments: [busyAll("2026-03-16"), busyAll("2026-03-17")],
        staffId: null,
        lastDate: "2026-03-17",
      }),
    ).toBeNull();
  });
});
