import { describe, expect, it } from "vitest";
import {
  type SalonEvent,
  SALON_EVENT_TYPES,
  eventDayLabel,
  eventTimeLabel,
  formatEventWhen,
  groupEventsByDay,
  salonEventDetail,
  salonEventExtra,
  salonEventFilterTypes,
  salonEventHref,
  salonEventTitle,
  unseenSince,
} from "@/lib/salon-events";

const event = (patch: Partial<SalonEvent> = {}): SalonEvent => ({
  id: "1",
  type: "booked",
  appointmentId: "a",
  clientName: "Marija Petrović",
  serviceName: "Šišanje",
  staffName: "Ana",
  // 14:00 in Belgrade (winter time).
  startTime: "2026-12-23T13:00:00.000Z",
  actorName: "",
  meta: {},
  createdAt: "2026-12-20T12:00:00.000Z",
  ...patch,
});

describe("salon event wording", () => {
  it("writes the appointment's time in salon time", () => {
    expect(formatEventWhen("2026-12-23T13:00:00.000Z")).toBe("sre 23. dec u 14:00");
  });

  it("puts who, what, when and with whom on the second line", () => {
    expect(salonEventDetail(event())).toBe(
      "Marija Petrović · Šišanje · sre 23. dec u 14:00 · Ana",
    );
  });

  it("leaves out what is not known", () => {
    expect(salonEventDetail(event({ staffName: "", serviceName: "" }))).toBe(
      "Marija Petrović · sre 23. dec u 14:00",
    );
  });

  it("names the employee who did it from their own page", () => {
    expect(salonEventTitle(event({ type: "salon_cancelled" }))).toBe(
      "Termin je otkazan",
    );
    expect(
      salonEventTitle(event({ type: "salon_cancelled", actorName: "Ana" })),
    ).toBe("Termin je otkazan (zaposleni: Ana)");
  });

  it("shows a rating with its comment", () => {
    const review = event({
      type: "review",
      meta: { rating: 5, comment: " Odlično ", staffId: "s1" },
    });
    expect(salonEventTitle(review)).toBe("Nova ocena: 5/5");
    expect(salonEventDetail(review)).toBe(
      "Zaposleni: Ana · Marija Petrović · Šišanje",
    );
    expect(salonEventExtra(review)).toBe("„Odlično“");
    expect(salonEventHref(review)).toBe("/admin/zaposleni/s1");
  });

  it("tells where a moved appointment stood before", () => {
    expect(
      salonEventExtra(
        event({
          type: "salon_moved",
          meta: { previousStart: "2026-12-22T11:00:00.000Z" },
        }),
      ),
    ).toBe("Ranije: uto 22. dec u 12:00");
  });

  it("says which time holds while a change waits and after it is answered", () => {
    const previousStart = "2026-12-22T11:00:00.000Z";
    expect(
      salonEventExtra(
        event({ type: "client_move_request", meta: { previousStart } }),
      ),
    ).toBe("Sadašnji termin: uto 22. dec u 12:00");
    expect(
      salonEventTitle(event({ type: "confirmed", meta: { previousStart } })),
    ).toBe("Promena termina je potvrđena");
    expect(
      salonEventExtra(
        event({
          type: "change_declined",
          meta: { requestedStart: "2026-12-24T11:00:00.000Z" },
        }),
      ),
    ).toBe("Traženo vreme: čet 24. dec u 12:00");
  });

  it("sums up the day", () => {
    expect(
      salonEventDetail(
        event({
          type: "daily_review",
          meta: { completed: 9, noShow: 1, earnings: "31.500 RSD" },
        }),
      ),
    ).toBe("Završeno: 9 · Nisu došli: 1 · Zarada: 31.500 RSD");
  });

  it("has a title for every kind", () => {
    for (const type of SALON_EVENT_TYPES) {
      expect(salonEventTitle(event({ type }))).not.toBe("");
    }
  });
});

describe("salon event lists", () => {
  it("puts every kind but the day's review under one filter at most", () => {
    const filtered = [
      ...salonEventFilterTypes("bookings")!,
      ...salonEventFilterTypes("cancellations")!,
      ...salonEventFilterTypes("reviews")!,
    ];
    expect(new Set(filtered).size).toBe(filtered.length);
    expect(
      SALON_EVENT_TYPES.filter((type) => !filtered.includes(type)),
    ).toEqual(["daily_review"]);
    expect(salonEventFilterTypes("all")).toBeNull();
  });

  it("cuts the list into salon days", () => {
    const groups = groupEventsByDay([
      event({ id: "1", createdAt: "2026-12-20T12:00:00.000Z" }),
      // 00:30 on the 20th in Belgrade, still the 19th in UTC.
      event({ id: "2", createdAt: "2026-12-19T23:30:00.000Z" }),
      event({ id: "3", createdAt: "2026-12-19T10:00:00.000Z" }),
    ]);
    expect(groups.map((group) => [group.dateKey, group.events.length])).toEqual([
      ["2026-12-20", 2],
      ["2026-12-19", 1],
    ]);
  });

  it("names today and yesterday", () => {
    expect(eventDayLabel("2026-12-20", "2026-12-20")).toBe("Danas");
    expect(eventDayLabel("2026-12-19", "2026-12-20")).toBe("Juče");
    expect(eventDayLabel("2026-12-18", "2026-12-20")).toBe("Petak, 18. decembar");
  });

  it("counts minutes for the last hour and shows the time after it", () => {
    const at = "2026-12-20T12:00:00.000Z";
    const ms = new Date(at).getTime();
    expect(eventTimeLabel(at, ms + 20_000)).toBe("sada");
    expect(eventTimeLabel(at, ms + 5 * 60_000)).toBe("pre 5 min");
    expect(eventTimeLabel(at, ms + 60 * 60_000)).toBe("13:00");
    expect(eventTimeLabel(at, Number.POSITIVE_INFINITY)).toBe("13:00");
  });
});

describe("what counts as not seen", () => {
  const now = new Date("2026-12-20T12:00:00.000Z").getTime();

  it("goes back two days on a device that never opened the page", () => {
    expect(unseenSince(null, now)).toBe("2026-12-18T12:00:00.000Z");
    expect(unseenSince("nonsense", now)).toBe("2026-12-18T12:00:00.000Z");
  });

  it("starts where the page was last opened", () => {
    expect(unseenSince("2026-12-20T09:00:00.000Z", now)).toBe(
      "2026-12-20T09:00:00.000Z",
    );
  });

  it("never reaches further back than two days", () => {
    expect(unseenSince("2026-12-01T09:00:00.000Z", now)).toBe(
      "2026-12-18T12:00:00.000Z",
    );
  });
});
