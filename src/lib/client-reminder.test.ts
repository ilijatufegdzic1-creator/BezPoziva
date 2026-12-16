import { describe, expect, it } from "vitest";
import { isClientReminderDue, parseClientReminder } from "@/lib/client-reminder";

const HOUR = 60 * 60 * 1000;
const now = Date.UTC(2026, 11, 16, 12, 0);

describe("isClientReminderDue", () => {
  it("sends once the start is within the lead", () => {
    expect(
      isClientReminderDue({
        setting: "24h",
        startMs: now + 23.9 * HOUR,
        confirmedAtMs: now - 48 * HOUR,
        nowMs: now,
      }),
    ).toBe(true);
    expect(
      isClientReminderDue({
        setting: "2h",
        startMs: now + 1.9 * HOUR,
        confirmedAtMs: now - 48 * HOUR,
        nowMs: now,
      }),
    ).toBe(true);
  });

  it("waits while the start is further away than the lead", () => {
    expect(
      isClientReminderDue({
        setting: "24h",
        startMs: now + 25 * HOUR,
        confirmedAtMs: null,
        nowMs: now,
      }),
    ).toBe(false);
    expect(
      isClientReminderDue({
        setting: "2h",
        startMs: now + 3 * HOUR,
        confirmedAtMs: null,
        nowMs: now,
      }),
    ).toBe(false);
  });

  it("sends nothing when the salon turned reminders off", () => {
    expect(
      isClientReminderDue({
        setting: "off",
        startMs: now + HOUR,
        confirmedAtMs: null,
        nowMs: now,
      }),
    ).toBe(false);
  });

  it("sends nothing once the appointment has started", () => {
    expect(
      isClientReminderDue({
        setting: "2h",
        startMs: now,
        confirmedAtMs: null,
        nowMs: now,
      }),
    ).toBe(false);
  });

  it("skips an appointment confirmed after its reminder time", () => {
    // Confirmed 3h before a 24h reminder's appointment: the confirmation
    // email is enough.
    expect(
      isClientReminderDue({
        setting: "24h",
        startMs: now + 3 * HOUR,
        confirmedAtMs: now - 5 * 60 * 1000,
        nowMs: now,
      }),
    ).toBe(false);
  });

  it("still reminds when the confirmation came before the reminder time", () => {
    // Confirmed 3h ahead with a 2h reminder: the reminder goes an hour later.
    const confirmedAt = now - HOUR;
    expect(
      isClientReminderDue({
        setting: "2h",
        startMs: confirmedAt + 3 * HOUR,
        confirmedAtMs: confirmedAt,
        nowMs: now,
      }),
    ).toBe(true);
  });
});

describe("parseClientReminder", () => {
  it("keeps known values and falls back to 24h", () => {
    expect(parseClientReminder("off")).toBe("off");
    expect(parseClientReminder("2h")).toBe("2h");
    expect(parseClientReminder("1h")).toBe("24h");
    expect(parseClientReminder(null)).toBe("24h");
  });
});
