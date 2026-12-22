import { describe, expect, it } from "vitest";
import { toDateKey, weekdayInSalon } from "@/lib/booking";
import { SALON_EVENT_TYPES } from "@/lib/salon-events";
import {
  DEMO_EVENT_DAYS,
  countDemoSalonEventsSince,
  demoSalonEvents,
} from "@/lib/salon-events-demo";

const DAY = 24 * 60 * 60 * 1000;
// 15:00 in Belgrade (winter time), a Monday.
const now = new Date("2026-12-21T14:00:00.000Z").getTime();

const salon = {
  staff: [
    { id: "s1", name: "Mila" },
    { id: "s2", name: "Sara" },
  ],
  services: [
    { name: "Manikir", price: "1500 RSD" },
    { name: "Feniranje", price: "1200 RSD" },
  ],
};

const list = (nowMs = now) => demoSalonEvents({ nowMs, ...salon });

describe("demoSalonEvents", () => {
  it("gives the same list every time it is asked", () => {
    expect(list()).toEqual(list());
  });

  it("is the same every day, only a day later", () => {
    const today = list();
    const tomorrow = list(now + DAY);
    expect(tomorrow).toHaveLength(today.length);
    tomorrow.forEach((event, index) => {
      const twin = today[index];
      expect(event.type).toBe(twin.type);
      expect(event.clientName).toBe(twin.clientName);
      expect(event.serviceName).toBe(twin.serviceName);
      expect(event.staffName).toBe(twin.staffName);
      expect(new Date(event.createdAt).getTime()).toBe(
        new Date(twin.createdAt).getTime() + DAY,
      );
    });
  });

  it("shows nothing that has not happened yet, newest first", () => {
    const events = list();
    const times = events.map((event) => new Date(event.createdAt).getTime());
    expect(Math.max(...times)).toBeLessThanOrEqual(now);
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });

  it("covers today and the days before it", () => {
    const days = new Set(
      list().map((event) => toDateKey(new Date(event.createdAt))),
    );
    expect(days.size).toBe(DEMO_EVENT_DAYS);
    expect(days.has("2026-12-21")).toBe(true);
    expect(days.has("2026-12-15")).toBe(true);
  });

  it("grows through the day", () => {
    const morning = new Date("2026-12-21T07:30:00.000Z").getTime();
    const night = new Date("2026-12-21T21:30:00.000Z").getTime();
    expect(list(night).length).toBeGreaterThan(list(morning).length);
    // By night the day has ended with its review.
    expect(list(night)[0].type).toBe("daily_review");
  });

  it("uses the salon's own employees and services, and unique ids", () => {
    const events = list();
    const staff = salon.staff.map((item) => item.name);
    const services = salon.services.map((item) => item.name);
    for (const event of events) {
      expect(SALON_EVENT_TYPES).toContain(event.type);
      if (event.type === "daily_review") {
        expect(event.meta.completed).toBeGreaterThan(0);
        expect(event.meta.earnings).toMatch(/RSD$/);
        continue;
      }
      expect(event.clientName).not.toBe("");
      expect(staff).toContain(event.staffName);
      expect(services).toContain(event.serviceName);
      expect(event.startTime).not.toBeNull();
    }
    expect(new Set(events.map((event) => event.id)).size).toBe(events.length);
  });

  it("mixes the kinds of events", () => {
    const kinds = new Set(list().map((event) => event.type));
    expect(kinds.has("booked")).toBe(true);
    expect(kinds.has("confirmed")).toBe(true);
    expect(kinds.has("review")).toBe(true);
    expect(kinds.size).toBeGreaterThanOrEqual(6);
  });

  it("puts no appointment on a day the salon is closed", () => {
    const closed = demoSalonEvents({ nowMs: now, ...salon, closedWeekdays: [0] });
    const sundays = (events: typeof closed) =>
      events.filter(
        (event) =>
          event.type !== "no_show" &&
          event.startTime &&
          weekdayInSalon(toDateKey(new Date(event.startTime))) === 0,
      ).length;
    expect(sundays(list())).toBeGreaterThan(0);
    expect(sundays(closed)).toBe(0);
    // Only the appointments move; what happened and when stays the same.
    expect(closed.map((event) => [event.type, event.createdAt])).toEqual(
      list().map((event) => [event.type, event.createdAt]),
    );
  });

  it("names an employee only with a service of their own", () => {
    const own = demoSalonEvents({
      nowMs: now,
      staff: salon.staff,
      services: [
        { name: "Manikir", price: "1500 RSD", staffIds: ["s1"] },
        { name: "Feniranje", price: "1200 RSD", staffIds: ["s2"] },
      ],
    }).filter((event) => event.staffName && event.serviceName);
    expect(own.length).toBeGreaterThan(10);
    for (const event of own) {
      expect(event.serviceName).toBe(
        event.staffName === "Mila" ? "Manikir" : "Feniranje",
      );
    }
  });

  it("keeps its times whatever the salon's data", () => {
    const bare = demoSalonEvents({ nowMs: now, staff: [], services: [] });
    expect(bare.map((event) => [event.type, event.createdAt])).toEqual(
      list().map((event) => [event.type, event.createdAt]),
    );
  });
});

describe("countDemoSalonEventsSince", () => {
  it("counts what the list shows after the given moment", () => {
    const since = new Date(now - 6 * 60 * 60 * 1000).toISOString();
    const shown = list().filter((event) => event.createdAt > since).length;
    expect(countDemoSalonEventsSince(since, now)).toBe(shown);
    expect(countDemoSalonEventsSince(new Date(now).toISOString(), now)).toBe(0);
  });
});
