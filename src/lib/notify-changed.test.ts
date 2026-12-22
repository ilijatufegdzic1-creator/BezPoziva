import { describe, expect, it } from "vitest";
import { formatCancelledGuestEmail, formatMovedGuestEmail } from "@/lib/notify";

const base = {
  serviceName: "Manikir",
  startTime: "2026-03-16T09:00:00.000Z",
};

describe("formatCancelledGuestEmail", () => {
  it("names the appointment and how to book another", () => {
    const text = formatCancelledGuestEmail({
      ...base,
      staffName: "Mila",
      bookingUrl: "https://luna.example/?rezervisi=1",
      salonPhone: "+381 62 345 6789",
    });
    expect(text).toContain("salon je otkazao Vaš termin");
    expect(text).toContain("Usluga: Manikir");
    expect(text).toContain("10:00");
    expect(text).toContain("Zaposleni: Mila");
    expect(text).toContain("https://luna.example/?rezervisi=1");
    expect(text).toContain("Telefon salona: +381 62 345 6789");
  });
});

describe("formatMovedGuestEmail", () => {
  it("gives the new time first, then the one it replaces", () => {
    const text = formatMovedGuestEmail({
      ...base,
      previousStart: "2026-03-14T13:30:00.000Z",
      manageUrl: "https://luna.example/termin/abc",
    });
    const lines = text.split("\n");
    const now = lines.findIndex((line) => line.startsWith("Novi termin: "));
    const before = lines.findIndex((line) => line.startsWith("Ranije: "));
    expect(lines[now]).toContain("10:00");
    expect(lines[before]).toContain("14:30");
    expect(now).toBeLessThan(before);
    expect(text).toContain("https://luna.example/termin/abc");
  });

  it("leaves out what is not known", () => {
    const text = formatMovedGuestEmail({
      ...base,
      previousStart: "2026-03-14T13:30:00.000Z",
    });
    expect(text).not.toContain("Zaposleni");
    expect(text).not.toContain("ne odgovara");
    expect(text).not.toContain("Telefon salona");
  });
});
