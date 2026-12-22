import { beforeEach, expect, it, vi } from "vitest";

const sendGuestEmail = vi.hoisted(() => vi.fn());
const db = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("@/lib/notify", () => ({
  sendGuestEmail,
  formatReminderGuestEmail: () => "",
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => db.client }));
vi.mock("@/lib/claim-lease", () => ({ holdClaim: async () => async () => {} }));
vi.mock("@/lib/appointment-services", () => ({
  linkedServiceIds: async () => ["s1"],
  serviceNamesByIds: async () => "Šišanje",
}));

import { sendDueClientReminders } from "@/lib/send-client-reminders";

type Row = {
  id: string;
  workspace_id: string;
  email: string;
  start_time: string;
  reminder_sent_at: string | null;
};

const HOUR = 60 * 60 * 1000;
const row = (id: string, email: string, hours: number): Row => ({
  id,
  workspace_id: "w1",
  email,
  start_time: new Date(Date.now() + hours * HOUR).toISOString(),
  reminder_sent_at: null,
});

/** One active client salon with these appointments. */
const salonWith = (rows: Row[], reminder = "24h") => {
  const tables: Record<string, unknown[]> = {
    demo_workspaces: [{ id: "w1" }],
    salon_accounts: [{ workspace_id: "w1" }],
    site_settings: [
      { workspace_id: "w1", client_reminder: reminder, salon_name: "Salon" },
    ],
    workspace_hosts: [{ workspace_id: "w1", host: "salon.rs", is_primary: true }],
  };
  db.client = {
    from: (table: string) => {
      if (table !== "appointments") {
        const answer = Promise.resolve({ data: tables[table], error: null });
        const query = Object.assign(answer, {
          select: () => query,
          eq: () => query,
          in: () => query,
        });
        return query;
      }
      let patch: { reminder_sent_at: string | null } | null = null;
      let found = rows;
      let window: [number, number] = [0, 999];
      const query = {
        select: () => query,
        update: (next: typeof patch) => {
          patch = next;
          return query;
        },
        in: () => query,
        gt: () => query,
        lte: () => query,
        order: () => query,
        eq: (column: string, value: string) => {
          if (column === "id" || column === "reminder_sent_at") {
            found = found.filter((item) => item[column] === value);
          }
          return query;
        },
        neq: (column: "email", value: string) => {
          found = found.filter((item) => item[column] !== value);
          return query;
        },
        is: () => {
          found = found.filter((item) => item.reminder_sent_at === null);
          return query;
        },
        range: (from: number, to: number) => {
          window = [from, to];
          return query;
        },
        then: (done: (value: unknown) => unknown) => {
          const data = found.slice(window[0], window[1] + 1).map((item) => ({ ...item }));
          for (const item of found) if (patch) Object.assign(item, patch);
          return Promise.resolve({ data, error: null }).then(done);
        },
      };
      return query;
    },
  };
};

beforeEach(() => sendGuestEmail.mockReset());

it("does not try a bad address again, but does try after a failure", async () => {
  const bad = row("bad", "bad@gmail.com", 3);
  const later = row("later", "later@gmail.com", 4);
  salonWith([bad, later]);
  sendGuestEmail.mockImplementation(async ({ to }) =>
    to.startsWith("bad") ? "rejected" : "failed",
  );
  expect(await sendDueClientReminders()).toEqual({
    due: 2,
    sent: 0,
    failed: 1,
    rejected: 1,
  });
  expect(bad.reminder_sent_at).not.toBeNull();
  expect(later.reminder_sent_at).toBeNull();

  sendGuestEmail.mockResolvedValue("sent");
  expect(await sendDueClientReminders()).toMatchObject({ due: 1, sent: 1 });
});

it("reaches the last of many appointments, whoever has no email", async () => {
  const quiet = Array.from({ length: 700 }, (_, index) => row(`q${index}`, "", 1));
  // Inside the longest lead, but this salon reminds two hours before.
  const early = Array.from({ length: 1200 }, (_, index) =>
    row(`e${index}`, "early@gmail.com", 12),
  );
  salonWith([...quiet, ...early, row("last", "last@gmail.com", 1)], "2h");
  sendGuestEmail.mockResolvedValue("sent");
  expect(await sendDueClientReminders()).toMatchObject({ due: 1, sent: 1 });
  expect(sendGuestEmail.mock.calls[0][0].to).toBe("last@gmail.com");
});
