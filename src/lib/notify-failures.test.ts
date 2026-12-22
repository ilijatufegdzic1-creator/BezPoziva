import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const send = vi.hoisted(() => vi.fn());
vi.mock("resend", () => ({
  Resend: class {
    emails = { send };
  },
}));

import { notifyGuestEmail, sendTelegramMessage } from "@/lib/notify";

const logged = () => JSON.stringify(vi.mocked(console.error).mock.calls);

beforeEach(() => {
  vi.stubEnv("RESEND_API_KEY", "key");
  vi.stubEnv("RESEND_FROM", "salon@bezpoziva.rs");
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "secret-token");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  send.mockReset();
});

describe("notifyGuestEmail", () => {
  const email = { to: "petar@gmail.com", subject: "Termin", text: "Tekst" };

  it("logs why an email was refused, without the address", async () => {
    send.mockResolvedValue({
      error: { statusCode: 429, name: "rate_limit_exceeded", message: "Slow" },
    });
    expect(await notifyGuestEmail(email)).toBe(false);
    expect(logged()).toContain("rate_limit_exceeded");
    expect(logged()).not.toContain("petar@gmail.com");
  });

  it("logs nothing when it was sent", async () => {
    send.mockResolvedValue({ error: null });
    expect(await notifyGuestEmail(email)).toBe(true);
    expect(console.error).not.toHaveBeenCalled();
  });
});

describe("sendTelegramMessage", () => {
  const answer = (status: number, description: string) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ ok: false, description }, { status })),
    );

  it("logs the reason and never the bot's token", async () => {
    answer(403, "Forbidden: bot was blocked by the user");
    expect(await sendTelegramMessage("1", "Zdravo")).toBe(false);
    expect(logged()).toContain("bot was blocked");
    expect(logged()).not.toContain("secret-token");
  });

  it("does not call an unchanged message a failure", async () => {
    answer(400, "Bad Request: message is not modified");
    await sendTelegramMessage("1", "Zdravo");
    expect(console.error).not.toHaveBeenCalled();
  });

  it("gives every call a time limit and survives running out of it", async () => {
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      expect(init.signal).toBeInstanceOf(AbortSignal);
      throw new DOMException("Timed out", "TimeoutError");
    });
    vi.stubGlobal("fetch", fetchMock);
    expect(await sendTelegramMessage("1", "Zdravo")).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(logged()).toContain("TimeoutError");
  });
});
