import { describe, expect, it } from "vitest";
import { type Appointment, INITIAL_HOURS, toDateTime } from "@/lib/booking";
import {
  buildDayAgenda,
  buildDayGrid,
  formatGap,
  type StaffSchedule,
  summarizeDay,
  termsLabel,
  UNASSIGNED_COLUMN_ID,
} from "@/lib/day-grid";

// 2026-12-14 is a Monday (INITIAL_HOURS: 09:00–18:00).
const DAY = "2026-12-14";

const at = (time: string, date = DAY) => toDateTime(date, time).toISOString();

const appointment = (
  id: string,
  staffId: string | null,
  start: string,
  end: string,
  date = DAY,
): Appointment => ({
  id,
  clientName: `Klijent ${id}`,
  phone: "",
  email: "",
  serviceId: "svc",
  staffId,
  startTime: at(start, date),
  endTime: at(end, date),
  note: "",
  status: "confirmed",
});

const employees = [
  { id: "marko", name: "Marko" },
  { id: "ana", name: "Ana" },
];

const schedule = (patch: Partial<StaffSchedule> = {}): StaffSchedule => ({
  hoursByEmployee: {
    marko: INITIAL_HOURS,
    ana: INITIAL_HOURS.map((item) =>
      item.day === 1 ? { ...item, start: "12:00", end: "20:00" } : item,
    ),
  },
  salonHours: [],
  closedDays: [],
  ...patch,
});

describe("buildDayGrid", () => {
  it("gives every employee a column and spans everyone's hours", () => {
    const grid = buildDayGrid({
      dateKey: DAY,
      appointments: [],
      employees,
      schedule: schedule(),
    });
    expect(grid?.start).toBe(9 * 60);
    expect(grid?.end).toBe(20 * 60);
    expect(grid?.columns.map((item) => item.id)).toEqual(["marko", "ana"]);
    expect(grid?.columns[1].working).toEqual({ start: 12 * 60, end: 20 * 60 });
  });

  it("puts appointments in their employee's column and finds the free gaps", () => {
    const grid = buildDayGrid({
      dateKey: DAY,
      appointments: [
        appointment("a", "marko", "10:00", "10:45"),
        appointment("b", "marko", "11:00", "11:10"),
        appointment("c", "ana", "12:00", "13:00"),
        appointment("other-day", "marko", "10:00", "11:00", "2026-12-15"),
      ],
      employees,
      schedule: schedule(),
    });
    const marko = grid!.columns[0];
    expect(marko.blocks.map((item) => item.appointment.id)).toEqual(["a", "b"]);
    expect(marko.blocks[0]).toMatchObject({ start: 600, end: 645, lane: 0, lanes: 1 });
    // 09:00–10:00 free, 10:45–11:00 free (15 min), 11:10–18:00 free.
    expect(marko.gaps).toEqual([
      { start: 540, end: 600 },
      { start: 645, end: 660 },
      { start: 670, end: 1080 },
    ]);
    expect(grid!.columns[1].gaps).toEqual([{ start: 780, end: 1200 }]);
  });

  it("widens the range to fit appointments outside working hours", () => {
    const grid = buildDayGrid({
      dateKey: DAY,
      appointments: [appointment("late", "marko", "20:30", "21:15")],
      employees,
      schedule: schedule(),
    });
    expect(grid?.end).toBe(22 * 60);
  });

  it("places overlapping appointments side by side", () => {
    const grid = buildDayGrid({
      dateKey: DAY,
      appointments: [
        appointment("a", "marko", "10:00", "11:00"),
        appointment("b", "marko", "10:30", "11:30"),
        appointment("c", "marko", "12:00", "12:30"),
      ],
      employees,
      schedule: schedule(),
    });
    const blocks = grid!.columns[0].blocks;
    expect(blocks.map(({ lane, lanes }) => [lane, lanes])).toEqual([
      [0, 2],
      [1, 2],
      [0, 1],
    ]);
  });

  it("shows only the chosen employee", () => {
    const grid = buildDayGrid({
      dateKey: DAY,
      appointments: [
        appointment("a", "marko", "10:00", "11:00"),
        appointment("b", "ana", "13:00", "14:00"),
      ],
      employees,
      schedule: schedule(),
      onlyEmployeeId: "ana",
    });
    expect(grid?.columns.map((item) => item.id)).toEqual(["ana"]);
    expect(grid?.start).toBe(12 * 60);
  });

  it("adds a column for appointments without a known employee", () => {
    const grid = buildDayGrid({
      dateKey: DAY,
      appointments: [
        appointment("a", null, "10:00", "11:00"),
        appointment("b", "deleted", "11:00", "12:00"),
      ],
      employees,
      schedule: schedule(),
    });
    const last = grid!.columns.at(-1)!;
    expect(last.id).toBe(UNASSIGNED_COLUMN_ID);
    expect(last.blocks).toHaveLength(2);
  });

  it("marks everyone as not working on a closed day", () => {
    const grid = buildDayGrid({
      dateKey: DAY,
      appointments: [appointment("a", "marko", "10:00", "11:00")],
      employees,
      schedule: schedule({ closedDays: [DAY] }),
    });
    expect(grid?.closed).toBe(true);
    expect(grid?.columns.every((item) => item.working === null)).toBe(true);
    expect(grid?.columns[0].gaps).toEqual([]);
  });

  it("has nothing to show when nobody works and nothing is booked", () => {
    const sunday = "2026-12-13";
    expect(
      buildDayGrid({
        dateKey: sunday,
        appointments: [],
        employees,
        schedule: schedule(),
      }),
    ).toBeNull();
  });
});

describe("buildDayAgenda", () => {
  it("lists one person's day in time order, free stretches included", () => {
    const grid = buildDayGrid({
      dateKey: DAY,
      appointments: [
        appointment("b", "marko", "11:00", "12:00"),
        appointment("a", "marko", "09:00", "10:00"),
      ],
      employees,
      schedule: schedule(),
      onlyEmployeeId: "marko",
    })!;
    expect(
      buildDayAgenda(grid).map((row) =>
        row.kind === "gap"
          ? `gap ${row.start}-${row.end}`
          : `${row.appointment.id} ${row.start}-${row.end}`,
      ),
    ).toEqual(["a 540-600", "gap 600-660", "b 660-720", "gap 720-1080"]);
  });

  it("mixes everyone's appointments by time and leaves out free stretches", () => {
    const grid = buildDayGrid({
      dateKey: DAY,
      appointments: [
        appointment("ana-1", "ana", "13:00", "14:00"),
        appointment("marko-2", "marko", "13:00", "13:30"),
        appointment("marko-1", "marko", "09:00", "10:00"),
      ],
      employees,
      schedule: schedule(),
    })!;
    const rows = buildDayAgenda(grid);
    expect(rows.every((row) => row.kind === "appointment")).toBe(true);
    expect(
      rows.map((row) => (row.kind === "appointment" ? row.appointment.id : "")),
    ).toEqual(["marko-1", "marko-2", "ana-1"]);
    expect(rows[2]).toMatchObject({ columnId: "ana", columnName: "Ana" });
  });
});

describe("summarizeDay", () => {
  it("counts appointments and free time per person and in total", () => {
    const grid = buildDayGrid({
      dateKey: DAY,
      appointments: [
        appointment("a", "marko", "09:00", "10:00"),
        appointment("b", "ana", "12:00", "14:00"),
        appointment("c", "ana", "15:00", "16:00"),
      ],
      employees,
      schedule: schedule(),
    })!;
    const summary = summarizeDay(grid);
    expect(summary.appointments).toBe(3);
    expect(summary.byColumn).toEqual([
      { id: "marko", appointments: 1, freeMinutes: 8 * 60 },
      { id: "ana", appointments: 2, freeMinutes: 5 * 60 },
    ]);
    expect(summary.freeMinutes).toBe(13 * 60);
  });
});

describe("termsLabel", () => {
  it("picks the singular only for counts ending in 1, except 11", () => {
    expect(termsLabel(1)).toBe("1 termin");
    expect(termsLabel(7)).toBe("7 termina");
    expect(termsLabel(11)).toBe("11 termina");
    expect(termsLabel(21)).toBe("21 termin");
  });
});

describe("formatGap", () => {
  it("reads like a person would say it", () => {
    expect(formatGap(45)).toBe("45 min");
    expect(formatGap(60)).toBe("1 h");
    expect(formatGap(90)).toBe("1 h 30 min");
  });
});
