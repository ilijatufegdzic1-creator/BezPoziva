import { describe, expect, it } from "vitest";
import {
  adminCalendarUrl,
  adminPendingUrl,
  appointmentCallbackData,
  appointmentNoticeTitle,
  callbackToast,
  calendarLinkKeyboard,
  cancelStepKeyboard,
  matchesStaffKey,
  parseAppointmentCallback,
  pendingKeyboard,
  staffCallbackData,
  staffChoiceKeyboard,
  telegramWebhookFix,
} from "@/lib/telegram-actions";

const ID = "3f2b8c1e-7a4d-4e9b-9c55-0d1e2f3a4b5c";
const ANA = "a1b2c3d4-0000-4000-8000-000000000001";
const MAJA = "e5f6a7b8-0000-4000-8000-000000000002";

describe("appointment callback data", () => {
  it("round-trips every action", () => {
    for (const action of ["confirm", "cancel", "cancel-yes", "back"] as const) {
      expect(
        parseAppointmentCallback(appointmentCallbackData(action, ID)),
      ).toEqual({ action, appointmentId: ID });
    }
  });

  it("names a request for another time by the start of its id", () => {
    for (const action of ["confirm", "cancel", "cancel-yes", "back"] as const) {
      const data = appointmentCallbackData(action, ID, MAJA);
      expect(parseAppointmentCallback(data)).toEqual({
        action,
        appointmentId: ID,
        changeKey: "e5f6a7b8",
      });
      expect(new TextEncoder().encode(data).length).toBeLessThanOrEqual(64);
    }
    expect(parseAppointmentCallback(`ok:${ID}:`)).toBeNull();
    expect(parseAppointmentCallback(`ok:${ID}:zzzzzzzz`)).toBeNull();
    expect(parseAppointmentCallback(`ok:${ID}:e5f6a7b8:x`)).toBeNull();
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

describe("employee choice callback data", () => {
  it("names the appointment and the employee by the start of their id", () => {
    const data = staffCallbackData(ID, ANA);
    expect(data).toBe(`st:${ID}:a1b2c3d4`);
    expect(parseAppointmentCallback(data)).toEqual({
      action: "staff",
      appointmentId: ID,
      staffKey: "a1b2c3d4",
    });
    expect(new TextEncoder().encode(data).length).toBeLessThanOrEqual(64);
  });

  it("tells which employee a key means", () => {
    expect(matchesStaffKey(ANA, "a1b2c3d4")).toBe(true);
    expect(matchesStaffKey(ANA, "A1B2C3D4")).toBe(true);
    expect(matchesStaffKey(MAJA, "a1b2c3d4")).toBe(false);
  });

  it("rejects a malformed choice", () => {
    expect(parseAppointmentCallback(`st:${ID}`)).toBeNull();
    expect(parseAppointmentCallback(`st:${ID}:`)).toBeNull();
    expect(parseAppointmentCallback(`st:${ID}:a1b2`)).toBeNull();
    expect(parseAppointmentCallback(`st:${ID}:a1b2c3d4:x`)).toBeNull();
    expect(parseAppointmentCallback(`st:not-an-id:a1b2c3d4`)).toBeNull();
    expect(parseAppointmentCallback(`st:${ID}:zzzzzzzz`)).toBeNull();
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

  it("turns a change down instead of cancelling", () => {
    expect(pendingKeyboard(ID, "", MAJA)).toEqual([
      [
        { text: "✅ Potvrdi", data: `ok:${ID}:e5f6a7b8` },
        { text: "✖️ Odbij", data: `no:${ID}:e5f6a7b8` },
      ],
    ]);
    expect(cancelStepKeyboard(ID, MAJA)[0]?.[0]).toEqual({
      text: "Da, odbij",
      data: `no!:${ID}:e5f6a7b8`,
    });
  });

  it("offers an employee per button, two in a row, plus the admin link", () => {
    const team = [
      { id: ANA, name: "Ana" },
      { id: MAJA, name: "Maja" },
      { id: "0c0c0c0c-0000-4000-8000-000000000003", name: "Sara" },
    ];
    expect(staffChoiceKeyboard(ID, team, "https://luna.bezpoziva.rs")).toEqual([
      [
        { text: "Ana", data: `st:${ID}:a1b2c3d4` },
        { text: "Maja", data: `st:${ID}:e5f6a7b8` },
      ],
      [{ text: "Sara", data: `st:${ID}:0c0c0c0c` }],
      [
        {
          text: "Otvori u adminu",
          url: "https://luna.bezpoziva.rs/admin/rezervacije",
        },
      ],
    ]);
    expect(staffChoiceKeyboard(ID, [], "http://localhost:3000")).toEqual([]);
  });

  it("links a confirmed booking to the calendar", () => {
    expect(adminCalendarUrl("https://luna.bezpoziva.rs")).toBe(
      "https://luna.bezpoziva.rs/admin/termini",
    );
    expect(calendarLinkKeyboard("https://luna.bezpoziva.rs")).toEqual([
      [{ text: "Otvori u adminu", url: "https://luna.bezpoziva.rs/admin/termini" }],
    ]);
    expect(calendarLinkKeyboard("http://localhost:3000")).toEqual([]);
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
    expect(appointmentNoticeTitle("confirmed", false, false)).toBe(
      "✅ Potvrđeno — izaberite zaposlenog",
    );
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
