import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const later = vi.hoisted(() => [] as Array<() => unknown>);
vi.mock("next/server", () => ({
  after: (task: () => unknown) => void later.push(task),
}));
const mocks = vi.hoisted(() => ({
  record: vi.fn(),
  deliver: vi.fn(),
  queue: vi.fn(async () => vi.fn()),
  expire: vi.fn(),
}));
vi.mock("@/lib/salon-events-data", () => ({ recordAppointmentEvent: mocks.record }));
vi.mock("@/lib/expire-pending", () => ({
  expireUnconfirmedAppointments: mocks.expire,
}));
vi.mock("@/lib/outbox", () => ({
  deliverMessage: mocks.deliver,
  queueMessage: mocks.queue,
}));
vi.mock("@/lib/appointment-services", () => ({
  linkedServiceIds: async () => ["service"],
  serviceNamesByIds: async () => "Šišanje",
}));

import { CHANGE_EXPIRED_ERROR } from "@/lib/appointment-change";
import {
  confirmPendingAppointment,
  NOT_PENDING_ERROR,
  rejectPendingAppointment,
  SAME_START_ERROR,
  staffWriteError,
} from "@/lib/confirm-appointment";
import { SAVE_FAILED } from "@/lib/refused";

const HOUR = 3_600_000;
const inHours = (hours: number) =>
  new Date(Date.now() + hours * HOUR).toISOString();

type Call = { table: string; steps: Array<[string, unknown[]]> };

/** A database that answers each request by looking at how it was built. */
const fakeDb = (answer: (call: Call) => unknown, accepted: unknown = "original") => {
  const calls: Call[] = [];
  const rpc = vi.fn(async () => ({ data: accepted, error: null }));
  const from = (table: string) => {
    const call: Call = { table, steps: [] };
    calls.push(call);
    const builder: unknown = new Proxy(
      {},
      {
        get: (_target, name: string) =>
          name === "then"
            ? (done: (value: unknown) => unknown) =>
                Promise.resolve({ data: answer(call), error: null }).then(done)
            : (...args: unknown[]) => {
                call.steps.push([name, args]);
                return builder;
              },
      },
    );
    return builder;
  };
  return { calls, rpc, db: { from, rpc } as never };
};

const did = (call: Call, name: string) =>
  call.steps.some(([step]) => step === name);
const isFor = (call: Call, id: string) =>
  call.steps.some(([step, args]) => step === "eq" && args[1] === id);

const change = (patch: Record<string, unknown> = {}) => ({
  id: "change",
  client_name: "Mila",
  phone: "",
  email: "mila@example.com",
  service_id: "service",
  staff_id: "ana",
  start_time: inHours(30),
  end_time: inHours(31),
  note: "",
  status: "pending",
  manage_token: null,
  change_of: "original",
  change_from: inHours(28),
  change_expires_at: inHours(26),
  ...patch,
});

const salon =
  (row: Record<string, unknown>, original: Record<string, unknown> = {}) =>
  (call: Call) => {
    if (call.table === "employee_services") {
      return [{ employee_id: "ana", service_id: "service" }];
    }
    if (call.table === "employees") return { id: "ana" };
    if (isFor(call, "change")) return row;
    if (isFor(call, "original")) {
      return { staff_id: "ana", manage_token: "token", ...original };
    }
    return [];
  };

beforeEach(() => {
  later.length = 0;
  vi.clearAllMocks();
});

describe("confirming a request for another time", () => {
  it("moves the appointment itself and tells where it stood", async () => {
    const row = change();
    const { db, rpc, calls } = fakeDb(salon(row));
    const result = await confirmPendingAppointment(db, "salon", "change", {
      sendEmail: true,
    });
    expect(result).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledWith("accept_appointment_change", {
      p_change_id: "change",
      p_workspace_id: "salon",
      p_staff_id: "ana",
      p_allow_overlap: false,
    });
    // The request's own row is never confirmed beside the appointment.
    expect(calls.some((call) => did(call, "update"))).toBe(false);
    expect(mocks.record).toHaveBeenCalledWith(
      db,
      "salon",
      "original",
      "confirmed",
      expect.objectContaining({ meta: { previousStart: row.change_from } }),
    );
    // The email is about the appointment, not about the request.
    expect(mocks.queue).toHaveBeenCalledWith(
      db,
      expect.objectContaining({
        kind: "email_confirmed",
        appointmentId: "original",
      }),
    );
    expect(later).toHaveLength(1);
  });

  it("does not count the appointment's own old time as an overlap", async () => {
    const { db, calls } = fakeDb(salon(change()));
    await confirmPendingAppointment(db, "salon", "change", { sendEmail: false });
    const excluded = calls
      .flatMap((call) => call.steps)
      .find(([step, args]) => step === "not" && args[0] === "id");
    expect(excluded?.[1][2]).toBe("(change,original)");
  });

  it("keeps the employee picked after the request was sent", async () => {
    const { db, rpc } = fakeDb(salon(change({ staff_id: null })));
    await confirmPendingAppointment(db, "salon", "change", {
      sendEmail: false,
      withoutStaff: true,
    });
    expect(rpc).toHaveBeenCalledWith(
      "accept_appointment_change",
      expect.objectContaining({ p_staff_id: "ana" }),
    );
  });

  it("refuses after the time to answer has passed", async () => {
    const { db, rpc } = fakeDb(salon(change({ change_expires_at: inHours(-1) })));
    const result = await confirmPendingAppointment(db, "salon", "change", {
      sendEmail: true,
    });
    expect(result).toEqual({ ok: false, error: CHANGE_EXPIRED_ERROR });
    expect(mocks.expire).toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("says whose appointment got in the way at the last moment", async () => {
    const row = change();
    let looks = 0;
    const { db, rpc } = fakeDb((call) => {
      if (!did(call, "lt")) return salon(row)(call);
      // Free at the first look; a client booked before the write.
      looks += 1;
      return looks === 1
        ? []
        : [
            {
              id: "other",
              client_name: "Vera",
              start_time: new Date(
                new Date(row.start_time).getTime() + HOUR / 2,
              ).toISOString(),
              end_time: row.end_time,
            },
          ];
    });
    rpc.mockResolvedValueOnce({
      data: null,
      error: { code: "P0001", message: "overlap" },
    } as never);
    const result = await confirmPendingAppointment(db, "salon", "change", {
      sendEmail: true,
    });
    expect(result).toEqual({
      ok: false,
      conflict: true,
      error: "Preklapa se sa: Vera (30 min).",
    });
    expect(mocks.record).not.toHaveBeenCalled();
    expect(later).toHaveLength(0);
  });

  it("says so when somebody answered first", async () => {
    const { db } = fakeDb(salon(change()), null);
    const result = await confirmPendingAppointment(db, "salon", "change", {
      sendEmail: true,
    });
    expect(result).toEqual({ ok: false, error: NOT_PENDING_ERROR });
    expect(mocks.record).not.toHaveBeenCalled();
    expect(later).toHaveLength(0);
  });
});

describe("confirming a waiting reservation", () => {
  const booking = () =>
    change({ id: "booking", change_of: null, change_from: null, change_expires_at: null });
  const answer = (row: Record<string, unknown>) => (call: Call) =>
    isFor(call, "booking") ? row : salon(row)(call);

  it("is written by the database, which looks for an overlap again", async () => {
    const { db, rpc, calls } = fakeDb(answer(booking()), "saved");
    const result = await confirmPendingAppointment(db, "salon", "booking", {
      sendEmail: false,
    });
    expect(result).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledWith(
      "confirm_appointment",
      expect.objectContaining({
        p_id: "booking",
        p_staff_id: "ana",
        p_allow_overlap: false,
      }),
    );
    expect(calls.some((call) => did(call, "update"))).toBe(false);
  });

  it("offers to confirm anyway when the overlap is new", async () => {
    const { db } = fakeDb(answer(booking()), "overlap");
    const result = await confirmPendingAppointment(db, "salon", "booking", {
      sendEmail: true,
    });
    expect(result).toMatchObject({ ok: false, conflict: true });
    expect(mocks.record).not.toHaveBeenCalled();
    expect(later).toHaveLength(0);
  });

  it("passes on that the salon accepted the overlap", async () => {
    const { db, rpc } = fakeDb(answer(booking()), "saved");
    await confirmPendingAppointment(db, "salon", "booking", {
      sendEmail: false,
      allowOverlap: true,
    });
    expect(rpc).toHaveBeenCalledWith(
      "confirm_appointment",
      expect.objectContaining({ p_allow_overlap: true }),
    );
  });
});

describe("turning down a request for another time", () => {
  it("removes only the request and writes that the old time stands", async () => {
    const requestedStart = inHours(30);
    const { db, calls } = fakeDb((call) =>
      did(call, "delete")
        ? [{ change_of: "original", start_time: requestedStart }]
        : [],
    );
    const result = await rejectPendingAppointment(db, "salon", "change", {
      sendEmail: true,
    });
    expect(result).toEqual({ ok: true });
    expect(calls.some((call) => did(call, "update"))).toBe(false);
    expect(mocks.record).toHaveBeenCalledWith(
      db,
      "salon",
      "original",
      "change_declined",
      expect.objectContaining({ meta: { requestedStart } }),
    );
    await Promise.all(later.map((task) => task()));
    expect(mocks.deliver).toHaveBeenCalledWith(
      db,
      expect.objectContaining({
        kind: "email_change_not_made",
        appointmentId: "original",
        data: { reason: "declined", requestedStart },
      }),
    );
  });

  it("deletes nothing but a waiting request", async () => {
    const { db, calls } = fakeDb(() => []);
    await rejectPendingAppointment(db, "salon", "booking", { sendEmail: false });
    const removal = calls.find((call) => did(call, "delete"));
    expect(removal?.steps).toEqual(
      expect.arrayContaining([
        ["eq", ["id", "booking"]],
        ["eq", ["workspace_id", "salon"]],
        ["eq", ["status", "pending"]],
        ["not", ["change_of", "is", null]],
      ]),
    );
  });
});

describe("what the salon is told when the database refuses", () => {
  it("names the reason instead of the database's own words", () => {
    expect(staffWriteError({ code: "23505", message: "duplicate key" })).toBe(
      SAME_START_ERROR,
    );
    expect(staffWriteError({ code: "P0001", message: "slot_taken" })).toBe(
      "Taj zaposleni više nije u salonu. Izaberite drugog.",
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(staffWriteError({ message: "timeout" })).toBe(SAVE_FAILED);
    expect(console.error).toHaveBeenCalled();
  });
});
