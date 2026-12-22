import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const later = vi.hoisted(() => [] as Array<() => unknown>);
vi.mock("next/server", () => ({
  after: (task: () => unknown) => void later.push(task),
}));
vi.mock("@/lib/expire-pending", () => ({
  expireUnconfirmedAppointments: vi.fn(),
}));
vi.mock("@/lib/staff-choice", () => ({ pickFreeStaff: vi.fn() }));
const confirmPendingAppointment = vi.hoisted(() => vi.fn());
vi.mock("@/lib/confirm-appointment", () => ({ confirmPendingAppointment }));

import { confirmWaitingReservations } from "@/lib/confirm-waiting";

type Db = Parameters<typeof confirmWaitingReservations>[0];

const dbWith = (ids: string[]) => {
  const builder = {
    select: () => builder,
    eq: () => builder,
    order: async () => ({ data: ids.map((id) => ({ id })), error: null }),
  };
  return { from: () => builder } as unknown as Db;
};

beforeEach(() => {
  later.length = 0;
});

it("sends the emails after the answer, one at a time", async () => {
  let running = 0;
  let most = 0;
  let sent = 0;
  confirmPendingAppointment.mockImplementation(
    async (_db, _salon, _id, options) => {
      options.emailQueue.push(async () => {
        running += 1;
        most = Math.max(most, running);
        await Promise.resolve();
        running -= 1;
        sent += 1;
      });
      return { ok: true };
    },
  );
  const result = await confirmWaitingReservations(dbWith(["a", "b", "c"]), "w1", {
    manualStaffChoice: false,
    sendEmail: true,
  });
  expect(result).toEqual({ confirmed: 3, left: 0 });
  expect(sent).toBe(0);
  await Promise.all(later.map((task) => task()));
  expect(sent).toBe(3);
  expect(most).toBe(1);
});
