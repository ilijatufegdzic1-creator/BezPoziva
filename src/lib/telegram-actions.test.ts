import { describe, expect, it } from "vitest";
import {
  adminPendingUrl,
  appointmentCallbackData,
  appointmentNoticeTitle,
  callbackToast,
  cancelStepKeyboard,
  parseAppointmentCallback,
  pendingKeyboard,
  telegramWebhookFix,
} from "@/lib/telegram-actions";

const ID = "3f2b8c1e-7a4d-4e9b-9c55-0d1e2f3a4b5c";

describe("appointment callback data", () => {
  it("round-trips every action", () => {
    for (const action of ["confirm", "cancel", "cancel-yes", "back"] as const) {
      expect(
        parseAppointmentCallback(appointmentCallbackData(action, ID)),
      ).toEqual({ action, appointmentId: ID });
    }
  });

  it("fits Telegram's 64-byte limit", () => {
    for (const action of ["confirm", "cancel", "cancel-yes", "back"] as const) {
      expect(
        new TextEncoder().encode(appointmentCallbackData(action, ID)).length,
      ).toBeLessThanOrEqual(64);
    }
  });

  it("rejects anything that is not one of ours", () => {
    expect(parseAppointmentCallback("")).toBeNull();
    expect(parseAppointmentCallback(ID)).toBeNull();
    expect(parseAppointmentCallback(`delete:${ID}`)).toBeNull();
    expect(parseAppointmentCallback("ok:not-an-id")).toBeNull();
    expect(parseAppointmentCallback(`ok:${ID} or 1=1`)).toBeNull();
    expect(parseAppointmentCallback(`:${ID}`)).toBeNull();
  });
});

describe("adminPendingUrl", () => {
  it("links to the waiting reservations on a public https address", () => {
    expect(adminPendingUrl("https://luna.bezpoziva.rs")).toBe(
      "https://luna.bezpoziva.rs/admin/rezervacije",
    );
    expect(adminPendingUrl("https://mojsalon.rs/")).toBe(
      "https://mojsalon.rs/admin/rezervacije",
    );
  });

  it("gives nothing where Telegram would refuse the link", () => {
    expect(adminPendingUrl("")).toBe("");
    expect(adminPendingUrl("http://luna.bezpoziva.rs")).toBe("");
    expect(adminPendingUrl("http://localhost:3000")).toBe("");
    expect(adminPendingUrl("https://localhost:3000")).toBe("");
    expect(adminPendingUrl("https://luna.localhost:3000")).toBe("");
  });
});

describe("keyboards", () => {
  it("offers confirm and cancel, plus the admin link when there is one", () => {
    expect(pendingKeyboard(ID)).toEqual([
      [
        { text: "✅ Potvrdi", data: `ok:${ID}` },
        { text: "✖️ Otkaži", data: `no:${ID}` },
      ],
    ]);
    expect(pendingKeyboard(ID, "https://luna.bezpoziva.rs")[1]).toEqual([
      {
        text: "Otvori u adminu",
        url: "https://luna.bezpoziva.rs/admin/rezervacije",
      },
    ]);
    expect(pendingKeyboard(ID, "http://localhost:3000")).toHaveLength(1);
  });

  it("asks before cancelling", () => {
    expect(cancelStepKeyboard(ID)).toEqual([
      [
        { text: "Da, otkaži", data: `no!:${ID}` },
        { text: "Nazad", data: `back:${ID}` },
      ],
    ]);
  });
});

describe("appointmentNoticeTitle", () => {
  it("names the state the reservation is in", () => {
    expect(appointmentNoticeTitle("pending", false)).toBe(
      "Nova rezervacija — čeka potvrdu",
    );
    expect(appointmentNoticeTitle("pending", true)).toBe(
      "Zahtev za promenu termina",
    );
    expect(appointmentNoticeTitle("confirmed", false)).toBe("✅ Potvrđeno");
    expect(appointmentNoticeTitle("cancelled", true)).toBe("✖️ Otkazano");
    expect(appointmentNoticeTitle("no_show", false)).toBe("Klijent nije došao");
    expect(appointmentNoticeTitle("completed", false)).toBe("Termin je završen");
  });
});

describe("callbackToast", () => {
  it("keeps a short text and cuts a long one at 200 characters", () => {
    expect(callbackToast("  Potvrđeno.  ")).toBe("Potvrđeno.");
    const long = callbackToast("a".repeat(500));
    expect(long).toHaveLength(200);
    expect(long.endsWith("…")).toBe(true);
  });
});

describe("telegramWebhookFix", () => {
  const site = "https://www.bezpoziva.rs/";
  const url = "https://www.bezpoziva.rs/api/telegram/webhook";

  it("leaves a webhook that already delivers taps", () => {
    expect(
      telegramWebhookFix(
        { url, allowed_updates: ["message", "callback_query"] },
        site,
      ),
    ).toBeNull();
    // No list means Telegram's default set, which has both.
    expect(telegramWebhookFix({ url }, site)).toBeNull();
  });

  it("registers again when taps are not delivered, keeping the address", () => {
    expect(
      telegramWebhookFix({ url, allowed_updates: ["message"] }, site),
    ).toEqual({ url });
    expect(
      telegramWebhookFix(
        { url: "https://other.example/hook", allowed_updates: [] },
        site,
      ),
    ).toEqual({ url: "https://other.example/hook" });
  });

  it("points a bot without a webhook at our site", () => {
    expect(telegramWebhookFix({ url: "" }, site)).toEqual({ url });
    expect(telegramWebhookFix({}, site)).toEqual({ url });
  });
});
