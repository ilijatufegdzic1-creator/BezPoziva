import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  confirmed: vi.fn(),
  telegram: vi.fn(),
  event: vi.fn(),
  report: vi.fn(),
  real: vi.fn(),
}));
vi.mock("@/lib/confirmed-email", () => ({
  sendConfirmedEmail: mocks.confirmed,
}));
vi.mock("@/lib/change-emails", () => ({
  sendChangeNotMadeEmail: vi.fn(),
  sendRejectedEmail: vi.fn(),
  sendSalonChangeEmail: vi.fn(),
}));
vi.mock("@/lib/salon-notify", () => ({ notifySalonTelegram: mocks.telegram }));
vi.mock("@/lib/salon-events-data", () => ({
  recordAppointmentEvent: mocks.event,
}));
vi.mock("@/lib/report-error", () => ({ reportError: mocks.report }));
vi.mock("@/lib/staff-choice", () => ({
  isRealSalon: mocks.real,
  salonOrigin: async () => "https://salon.bezpoziva.rs",
  staffChoicesFor: async () => [],
}));
vi.mock("@/lib/appointment-services", () => ({
  employeeName: async () => "Ana",
  linkedServiceIds: async () => ["s1"],
  serviceNamesByIds: async () => "Šišanje",
}));

import {
  deliverMessage,
  queueMessage,
  sendWaitingMessages,
} from "@/lib/outbox";
import { afterAttempt, emailKey, retryAfterMs } from "@/lib/outbox-rules";

type Row = Record<string, unknown>;
type Db = Parameters<typeof deliverMessage>[0];

const MINUTE = 60_000;
let tables: Record<string, Row[]>;

/** The few tables the outbox touches, in memory. */
const db = {
  from: (table: string) => {
    const rows = (tables[table] ??= []);
    const tests: Array<(row: Row) => boolean> = [];
    let work: "read" | "delete" | Row = "read";
    const run = () => {
      const hit = rows.filter((row) => tests.every((test) => test(row)));
      if (work === "delete") {
        tables[table] = rows.filter((row) => !hit.includes(row));
      } else if (work !== "read") {
        for (const row of hit) Object.assign(row, work);
      }
      return hit.map((row) => ({ ...row }));
    };
    const query = {
      select: () => query,
      order: () => query,
      limit: () => query,
      insert: async (row: Row) => {
        rows.push({ attempts: 0, ...row });
        return { error: null };
      },
      update: (patch: Row) => ((work = patch), query),
      delete: () => ((work = "delete"), query),
      eq: (column: string, value: unknown) => {
        tests.push((row) => row[column] === value);
        return query;
      },
      lte: (column: string, value: string) => {
        tests.push((row) => String(row[column]) <= value);
        return query;
      },
      maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
      then: (done: (value: unknown) => unknown) =>
        Promise.resolve({ data: run(), error: null }).then(done),
    };
    return query;
  },
} as unknown as Db;

const appointment = () => tables.appointments[0];
const waiting = () => tables.message_outbox ?? [];
const later = (minutes: number) =>
  vi.setSystemTime(Date.now() + minutes * MINUTE);
const email = {
  kind: "email_confirmed",
  workspaceId: "w1",
  appointmentId: "a1",
  data: {},
  origin: "https://salon.rs",
} as const;

beforeEach(() => {
  vi.useFakeTimers({ now: Date.UTC(2026, 11, 22, 9) });
  vi.stubEnv("VERCEL_ENV", "production");
  vi.clearAllMocks();
  mocks.real.mockResolvedValue(true);
  mocks.telegram.mockResolvedValue("sent");
  tables = {
    appointments: [
      {
        id: "a1",
        workspace_id: "w1",
        client_name: "Mila",
        phone: "+38160",
        email: "mila@gmail.com",
        service_id: "s1",
        staff_id: "ana",
        start_time: new Date(Date.now() + 30 * 60 * MINUTE).toISOString(),
        end_time: new Date(Date.now() + 31 * 60 * MINUTE).toISOString(),
        note: "",
        status: "confirmed",
        manage_token: "token",
        reminder_sent_at: null,
      },
    ],
  };
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("a message about an appointment", () => {
  it("is written down before it is sent, without anybody's data", async () => {
    const send = await queueMessage(db, email);
    expect(waiting()).toHaveLength(1);
    expect(JSON.stringify(waiting())).not.toMatch(/Mila|mila@|38160/);
    mocks.confirmed.mockResolvedValue("sent");
    await send();
    expect(waiting()).toHaveLength(0);
    expect(mocks.event).not.toHaveBeenCalled();
  });

  it("goes out on a later run, as the same email", async () => {
    mocks.confirmed.mockResolvedValueOnce("failed").mockResolvedValue("sent");
    await deliverMessage(db, email);
    expect(waiting()).toHaveLength(1);
    // Not due yet.
    expect(await sendWaitingMessages(db)).toMatchObject({ due: 0 });
    later(10);
    expect(await sendWaitingMessages(db)).toEqual({
      due: 1,
      sent: 1,
      failed: 0,
    });
    expect(waiting()).toHaveLength(0);
    const [first, second] = mocks.confirmed.mock.calls;
    expect(second[2]).toEqual(first[2]);
    expect(second[3]).toEqual(first[3]);
  });

  it("goes out when the run that was sending it is cut off", async () => {
    await queueMessage(db, email);
    mocks.confirmed.mockResolvedValue("sent");
    expect(await sendWaitingMessages(db)).toMatchObject({ due: 0 });
    later(6);
    expect(await sendWaitingMessages(db)).toMatchObject({ sent: 1 });
  });

  it("is dropped when it no longer holds or the appointment has begun", async () => {
    mocks.confirmed.mockResolvedValue("failed");
    await deliverMessage(db, email);
    appointment().status = "cancelled";
    later(10);
    await sendWaitingMessages(db);
    expect(waiting()).toHaveLength(0);

    appointment().status = "confirmed";
    await deliverMessage(db, email);
    later(31 * 60);
    await sendWaitingMessages(db);
    expect(waiting()).toHaveLength(0);
    expect(mocks.confirmed).toHaveBeenCalledTimes(2);
  });

  it("tells the salon once: at the third failure, or of a bad address", async () => {
    mocks.confirmed.mockResolvedValue("failed");
    await deliverMessage(db, email);
    for (let run = 0; run < 4; run += 1) {
      later(60);
      await sendWaitingMessages(db);
    }
    expect(mocks.event).toHaveBeenCalledTimes(1);
    expect(mocks.event.mock.calls[0][3]).toBe("email_failed");

    tables.message_outbox = [];
    mocks.confirmed.mockResolvedValue("rejected");
    await deliverMessage(db, email);
    expect(waiting()).toHaveLength(0);
    expect(mocks.event).toHaveBeenLastCalledWith(
      db,
      "w1",
      "a1",
      "email_failed",
      { meta: { badAddress: true } },
    );
  });

  it("is kept when the database fails in the middle", async () => {
    mocks.real.mockRejectedValue(new Error("down"));
    await deliverMessage(db, email);
    expect(waiting()).toHaveLength(1);
    expect(mocks.report).toHaveBeenCalled();
  });

  it("tells the salon on Telegram how the booking stands now", async () => {
    mocks.telegram.mockResolvedValueOnce("failed");
    appointment().status = "pending";
    await deliverMessage(db, { ...email, kind: "telegram_booking" });
    expect(mocks.telegram.mock.calls[0][2]).toContain("čeka potvrdu");
    appointment().status = "confirmed";
    later(10);
    await sendWaitingMessages(db);
    expect(mocks.telegram.mock.calls[1][2]).toContain("potvrđena");
    expect(waiting()).toHaveLength(0);
    // Telegram failing is not the client's email failing.
    expect(mocks.event).not.toHaveBeenCalled();
  });

  it("is never left to the live site by a development machine", async () => {
    vi.stubEnv("VERCEL_ENV", "");
    mocks.confirmed.mockResolvedValue("failed");
    expect(await deliverMessage(db, email)).toBe("failed");
    expect(waiting()).toHaveLength(0);
    expect(mocks.event).not.toHaveBeenCalled();
  });
});

describe("a reminder whose run was cut off", () => {
  it("is free to be sent again, but only that same claim", async () => {
    const claimedAt = "2026-12-22T08:00:00.000Z";
    const note = {
      id: "n1",
      workspace_id: "w1",
      appointment_id: "a1",
      kind: "claim",
      data: { column: "reminder_sent_at", claimedAt },
      next_try_at: "2026-12-22T08:09:00.000Z",
    };
    appointment().reminder_sent_at = claimedAt;
    tables.message_outbox = [{ ...note }];
    await sendWaitingMessages(db);
    expect(appointment().reminder_sent_at).toBeNull();
    expect(waiting()).toHaveLength(0);

    appointment().reminder_sent_at = "2026-12-22T08:30:00.000Z";
    tables.message_outbox = [{ ...note }];
    await sendWaitingMessages(db);
    expect(appointment().reminder_sent_at).not.toBeNull();
  });
});

describe("the rules", () => {
  const failed = {
    kind: "email_moved",
    outcome: "failed",
    createdAtMs: 0,
  } as const;

  it("gives up after a day", () => {
    const day = 24 * 60 * MINUTE;
    expect(
      afterAttempt({ ...failed, attempts: 9, nowMs: day / 2 }).tryAgain,
    ).toBe(true);
    expect(afterAttempt({ ...failed, attempts: 25, nowMs: day }).tryAgain).toBe(
      false,
    );
  });

  it("tries every run at first, then once an hour", () => {
    expect(retryAfterMs(1)).toBeLessThan(10 * MINUTE);
    expect(retryAfterMs(3)).toBeGreaterThan(50 * MINUTE);
  });

  it("changes the key only after three failures", () => {
    expect(emailKey("m", 0)).toBe(emailKey("m", 2));
    expect(emailKey("m", 2)).not.toBe(emailKey("m", 3));
  });
});
