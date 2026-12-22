import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const sendSalonChangeEmail = vi.hoisted(() => vi.fn());
const recordAppointmentEvent = vi.hoisted(() => vi.fn());
vi.mock("@/lib/change-emails", () => ({
  sendSalonChangeEmail,
  guestEmailContext: vi.fn(),
}));
vi.mock("@/lib/salon-events-data", () => ({ recordAppointmentEvent }));

import { setAppointmentStatus } from "@/lib/appointments-write";

type Db = Parameters<typeof setAppointmentStatus>[0];

/** One appointments row, with the filters this action puts on it. */
const dbWith = (row: { status: string; start_time: string } | null) => {
  const query = () => {
    let patch: { status?: string } | null = null;
    let hit = Boolean(row);
    const builder = {
      select: () => builder,
      update: (next: { status?: string }) => {
        patch = next;
        return builder;
      },
      eq: () => builder,
      neq: (column: string, value: string) => {
        if (column === "status" && row?.status === value) hit = false;
        return builder;
      },
      in: (column: string, values: string[]) => {
        if (column === "status" && row && !values.includes(row.status)) hit = false;
        return builder;
      },
      maybeSingle: async () => ({ data: row && { id: "a1", ...row }, error: null }),
      then: (done: (value: unknown) => unknown) => {
        if (hit && row && patch?.status) row.status = patch.status;
        return Promise.resolve({
          data: hit && row ? [{ id: "a1", start_time: row.start_time }] : [],
          error: null,
        }).then(done);
      },
    };
    return builder;
  };
  return { from: query } as unknown as Db;
};

const inHours = (hours: number) =>
  new Date(Date.now() + hours * 60 * 60_000).toISOString();

describe("setAppointmentStatus", () => {
  beforeEach(() => vi.clearAllMocks());
  const cancel = (db: Db, sendEmail = true) =>
    setAppointmentStatus(db, "w1", "a1", "cancelled", { sendEmail });

  it("emails the client once, however many times it is cancelled", async () => {
    const db = dbWith({ status: "confirmed", start_time: inHours(5) });
    expect(await cancel(db)).toEqual({ ok: true });
    expect(await cancel(db)).toEqual({ ok: true });
    expect(sendSalonChangeEmail).toHaveBeenCalledTimes(1);
    expect(recordAppointmentEvent).toHaveBeenCalledTimes(1);
  });

  it("does not write about an appointment that has passed", async () => {
    await cancel(dbWith({ status: "confirmed", start_time: inHours(-5) }));
    expect(recordAppointmentEvent).toHaveBeenCalledTimes(1);
    expect(sendSalonChangeEmail).not.toHaveBeenCalled();
  });

  it("emails nobody from a demo, nor about a no-show", async () => {
    await cancel(dbWith({ status: "confirmed", start_time: inHours(5) }), false);
    await setAppointmentStatus(
      dbWith({ status: "confirmed", start_time: inHours(-1) }),
      "w1",
      "a1",
      "no_show",
      { sendEmail: true },
    );
    expect(sendSalonChangeEmail).not.toHaveBeenCalled();
  });

  it("says so when there is no such appointment", async () => {
    expect((await cancel(dbWith(null))).ok).toBe(false);
  });
});
