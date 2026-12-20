import { describe, expect, it } from "vitest";
import type { SalonEvent } from "@/lib/salon-events";
import {
  TELEGRAM_KINDS,
  TELEGRAM_KIND_INFO,
  isTelegramKind,
  telegramChoices,
  telegramEventKind,
  telegramEventNotice,
  telegramKindsShown,
} from "@/lib/telegram-notify";

const event = (patch: Partial<SalonEvent> = {}): SalonEvent => ({
  id: "1",
  type: "salon_cancelled",
  appointmentId: "a",
  clientName: "Marija Petrović",
  serviceName: "Šišanje",
  staffName: "Ana",
  // 14:00 in Belgrade (winter time).
  startTime: "2026-12-23T13:00:00.000Z",
  actorName: "Ana",
  meta: {},
  createdAt: "2026-12-20T12:00:00.000Z",
  ...patch,
});

describe("telegramChoices", () => {
  it("keeps what every salon got before the choice existed", () => {
    const choices = telegramChoices({});
    expect(choices.bookings).toBe(true);
    expect(choices.changes).toBe(true);
    expect(choices.cancellations).toBe(true);
    expect(choices.staff_pick).toBe(true);
    expect(choices.daily_review).toBe(true);
  });

  it("leaves the new messages off until asked for", () => {
    const choices = telegramChoices(null);
    expect(choices.reviews).toBe(false);
    expect(choices.staff_actions).toBe(false);
  });

  it("puts the owner's switches over the defaults", () => {
    const choices = telegramChoices({ daily_review: false, reviews: true });
    expect(choices.daily_review).toBe(false);
    expect(choices.reviews).toBe(true);
    expect(choices.bookings).toBe(true);
  });

  it("ignores anything that is not a known switch", () => {
    expect(telegramChoices({ bookings: "no", other: false })).toEqual(
      telegramChoices({}),
    );
    expect(telegramChoices([false])).toEqual(telegramChoices({}));
    expect(telegramChoices("x")).toEqual(telegramChoices({}));
  });

  it("has a switch, a name and an explanation for every kind", () => {
    const choices = telegramChoices({});
    for (const kind of TELEGRAM_KINDS) {
      expect(typeof choices[kind]).toBe("boolean");
      expect(TELEGRAM_KIND_INFO[kind].label).not.toBe("");
      expect(TELEGRAM_KIND_INFO[kind].info).toMatch(/^Stiže /);
      expect(isTelegramKind(kind)).toBe(true);
    }
    expect(isTelegramKind("nothing")).toBe(false);
  });
});

describe("telegramKindsShown", () => {
  it("shows the employee reminder only where the owner picks the employee", () => {
    const off = { autoConfirm: false, manualStaffChoice: false };
    expect(telegramKindsShown(off)).not.toContain("staff_pick");
    expect(
      telegramKindsShown({ autoConfirm: true, manualStaffChoice: false }),
    ).not.toContain("staff_pick");
    // The second switch means nothing while the first is off.
    expect(
      telegramKindsShown({ autoConfirm: false, manualStaffChoice: true }),
    ).not.toContain("staff_pick");
    expect(
      telegramKindsShown({ autoConfirm: true, manualStaffChoice: true }),
    ).toEqual([...TELEGRAM_KINDS]);
    expect(telegramKindsShown(off)).toHaveLength(TELEGRAM_KINDS.length - 1);
  });
});

describe("telegramEventKind", () => {
  it("is a rating whoever gave it", () => {
    expect(telegramEventKind("review", "")).toBe("reviews");
  });

  it("is an employee's action only when an employee did it", () => {
    expect(telegramEventKind("salon_cancelled", "Ana")).toBe("staff_actions");
    expect(telegramEventKind("salon_moved", "Ana")).toBe("staff_actions");
    expect(telegramEventKind("salon_added", "Ana")).toBe("staff_actions");
    expect(telegramEventKind("no_show", "Ana")).toBe("staff_actions");
    // The owner's own actions need no message to the owner.
    expect(telegramEventKind("salon_cancelled", "")).toBeNull();
    expect(telegramEventKind("salon_cancelled", "  ")).toBeNull();
  });

  it("leaves alone what already has its own message", () => {
    expect(telegramEventKind("booked", "")).toBeNull();
    expect(telegramEventKind("client_cancelled", "")).toBeNull();
    expect(telegramEventKind("daily_review", "")).toBeNull();
    expect(telegramEventKind("confirmed", "Ana")).toBeNull();
  });
});

describe("telegramEventNotice", () => {
  it("names the employee and the appointment", () => {
    expect(telegramEventNotice(event())).toEqual({
      title: "Termin je otkazan (zaposleni: Ana)",
      lines: [
        "Klijent: Marija Petrović",
        "Usluga: Šišanje",
        "Termin: sre 23. dec u 14:00",
      ],
    });
  });

  it("says where a moved appointment stood", () => {
    const notice = telegramEventNotice(
      event({
        type: "salon_moved",
        meta: { previousStart: "2026-12-22T09:00:00.000Z" },
      }),
    );
    expect(notice.lines).toContain("Ranije: uto 22. dec u 10:00");
  });

  it("carries a rating with its comment", () => {
    expect(
      telegramEventNotice(
        event({
          type: "review",
          actorName: "",
          meta: { rating: 5, comment: " Sve pohvale. " },
        }),
      ),
    ).toEqual({
      title: "⭐ Nova ocena: 5/5",
      lines: [
        "Zaposleni: Ana",
        "Klijent: Marija Petrović",
        "Usluga: Šišanje",
        "Komentar: Sve pohvale.",
      ],
    });
  });

  it("leaves out what is not known", () => {
    const notice = telegramEventNotice(
      event({ type: "review", actorName: "", staffName: "", meta: { rating: 4 } }),
    );
    expect(notice.lines).toEqual(["Klijent: Marija Petrović", "Usluga: Šišanje"]);
  });
});
