import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const later = vi.hoisted(() => [] as Array<() => Promise<unknown>>);
vi.mock("next/server", () => ({
  after: (task: () => Promise<unknown>) => void later.push(task),
}));
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc }) }));
const telegram = vi.hoisted(() => vi.fn());
const email = vi.hoisted(() => vi.fn());
vi.mock("@/lib/notify", async (original) => ({
  ...(await original<typeof import("@/lib/notify")>()),
  notifyOperatorTelegram: telegram,
  sendGuestEmail: email,
}));

import { alertKey, alertReason, isExpectedError } from "@/lib/error-alert-text";
import { reportError, sendErrorAlert } from "@/lib/report-error";

/** The counter in the database, for one hour. */
const countInDatabase = () => {
  const counts = new Map<string, number>();
  rpc.mockImplementation(async (_name, { p_key, p_limit }) => {
    const count = (counts.get(p_key) ?? 0) + 1;
    counts.set(p_key, count);
    return { data: count <= p_limit, error: null };
  });
};

beforeEach(() => {
  vi.stubEnv("VERCEL_ENV", "production");
  vi.spyOn(console, "error").mockImplementation(() => {});
  countInDatabase();
  telegram.mockResolvedValue(true);
  email.mockResolvedValue("sent");
});

afterEach(() => {
  later.length = 0;
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("what leaves our servers", () => {
  it("names nobody and lets nobody in", () => {
    const text = alertReason(
      new Error(
        "Key (email)=(petar@gmail.com) https://salon.rs/termin/abc /termin/k3Jd9sLq0aZ /admin/klijenti/381641234567 +381 64 123 4567 7b0c8a52-1111-4222-8333-944445555666 mira@salon.rs",
      ),
    );
    for (const secret of ["petar", "mira", "k3Jd9", "64123", "123 4567", "7b0c8a52"]) {
      expect(text).not.toContain(secret);
    }
  });

  it("keeps the names that say what broke", () => {
    expect(
      alertReason({
        code: "23505",
        message: 'violates unique constraint "appointments_email_start_active_key"',
      }),
    ).toBe(
      '23505: violates unique constraint "appointments_email_start_active_key"',
    );
  });

  it("treats one failure of two appointments as the same", () => {
    expect(alertKey("[x]", "row 12 failed")).toBe(alertKey("[x]", "row 7 failed"));
  });
});

describe("isExpectedError", () => {
  it("leaves out steering, ended sessions and closed pages", () => {
    expect(isExpectedError({ digest: "NEXT_REDIRECT;push;/admin" })).toBe(true);
    expect(isExpectedError(new Error("Unauthorized"))).toBe(true);
    expect(isExpectedError(new DOMException("x", "AbortError"))).toBe(true);
    expect(isExpectedError(new Error("JWT issued at future"))).toBe(false);
  });
});

describe("sendErrorAlert", () => {
  it("tells us once an hour about the same failure", async () => {
    await sendErrorAlert("[cron] a", new Error("boom"));
    await sendErrorAlert("[cron] a", new Error("boom"));
    await sendErrorAlert("[cron] b", new Error("boom"));
    expect(telegram).toHaveBeenCalledTimes(2);
  });

  it("stops at a flood of different failures", async () => {
    for (const letter of "abcdefghijklmnopqrstuvwxyz") {
      await sendErrorAlert(`[${letter}]`, new Error("boom"));
    }
    expect(telegram).toHaveBeenCalledTimes(15);
  });

  it("never lets browsers use up the place of our own failures", async () => {
    for (const letter of "abcdefghijklmnopqrstuvwxyz") {
      await sendErrorAlert("[browser] /", new Error(letter.repeat(3)));
    }
    expect(telegram).toHaveBeenCalledTimes(5);
    await sendErrorAlert("[cron] a", new Error("boom"));
    expect(telegram).toHaveBeenCalledTimes(6);
  });

  it("still tells us, once, while the database is down", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "down" } });
    await sendErrorAlert("[db]", new Error("down"));
    await sendErrorAlert("[db]", new Error("down"));
    expect(telegram).toHaveBeenCalledTimes(1);
  });

  it("writes an email when Telegram does not take it", async () => {
    telegram.mockResolvedValue(false);
    await sendErrorAlert("[cron] a", new Error("boom"));
    expect(email).toHaveBeenCalledTimes(1);
  });

  it("says nothing outside production", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    await sendErrorAlert("[cron] a", new Error("boom"));
    expect(telegram).not.toHaveBeenCalled();
  });
});

describe("reportError", () => {
  it("logs at once and tells us after the response", async () => {
    const error = new Error("boom");
    reportError("[cron] a", error);
    expect(console.error).toHaveBeenCalledWith("[cron] a", error);
    expect(telegram).not.toHaveBeenCalled();
    await Promise.all(later.map((task) => task()));
    expect(telegram).toHaveBeenCalledTimes(1);
  });
});
