import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  INITIAL_HOURS,
  clampHoursToSalon,
  getAvailableSlots,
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
