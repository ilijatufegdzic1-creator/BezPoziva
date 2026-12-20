import { describe, expect, it } from "vitest";
import { isStaffReminderDue } from "@/lib/staff-reminder";

const HOUR = 60 * 60 * 1000;
const start = Date.UTC(2026, 11, 21, 12, 0);

describe("isStaffReminderDue", () => {
  it("waits until two hours before the start", () => {
    expect(
      isStaffReminderDue({
        startMs: start,
        confirmedAtMs: start - 24 * HOUR,
        nowMs: start - 2 * HOUR - 60_000,
      }),
    ).toBe(false);
    expect(
      isStaffReminderDue({
        startMs: start,
        confirmedAtMs: start - 24 * HOUR,
        nowMs: start - 2 * HOUR,
      }),
    ).toBe(true);
    expect(
      isStaffReminderDue({
        startMs: start,
        confirmedAtMs: null,
        nowMs: start - HOUR,
      }),
    ).toBe(true);
  });

  it("says nothing once the appointment has started", () => {
    expect(
      isStaffReminderDue({
        startMs: start,
        confirmedAtMs: start - 24 * HOUR,
        nowMs: start,
      }),
    ).toBe(false);
  });

  it("skips one booked inside the two hours: its message just arrived", () => {
    expect(
      isStaffReminderDue({
        startMs: start,
        confirmedAtMs: start - HOUR,
        nowMs: start - HOUR + 60_000,
      }),
    ).toBe(false);
  });

  it("ignores a start it cannot read", () => {
    expect(
      isStaffReminderDue({ startMs: Number.NaN, confirmedAtMs: null, nowMs: start }),
    ).toBe(false);
  });
});
