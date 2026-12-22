import { describe, expect, it } from "vitest";
import { appointmentCalendarFile, calendarFile } from "@/lib/calendar-file";
import { formatConfirmedGuestEmail } from "@/lib/notify";

const visit = {
  id: "a1",
  startTime: "2026-03-16T09:00:00.000Z",
  endTime: "2026-03-16T09:45:00.000Z",
};

describe("calendar file", () => {
  it("holds the time in UTC and escapes the text", () => {
    const file = calendarFile(
      { ...visit, title: "Šišanje; brada, Studio", address: "Ulica 1, Beograd" },
      Date.UTC(2026, 2, 1),
    );
    const lines = file.split("\r\n");
    expect(lines).toContain("UID:a1@bezpoziva.rs");
    expect(lines).toContain("DTSTAMP:20260301T000000Z");
    expect(lines).toContain("DTSTART:20260316T090000Z");
    expect(lines).toContain("DTEND:20260316T094500Z");
    expect(lines).toContain("SUMMARY:Šišanje\\; brada\\, Studio");
    expect(lines).toContain("LOCATION:Ulica 1\\, Beograd");
  });

  it("folds long lines at 75 bytes without losing a letter", () => {
    const file = appointmentCalendarFile({
      ...visit,
      salonName: "Studio",
      serviceName: "Šišanje ćelavih džentlmena i čupavaca ".repeat(6).trim(),
      manageUrl: "https://studio.example/termin/abc",
    });
    for (const line of file.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
    expect(file.replace(/\r\n /g, "")).toContain(
      "Šišanje ćelavih džentlmena i čupavaca ".repeat(6).trim(),
    );
    expect(file.replace(/\r\n /g, "")).toContain(
      "DESCRIPTION:Otkazivanje i promena: https://studio.example/termin/abc",
    );
  });
});

describe("formatConfirmedGuestEmail", () => {
  const base = {
    clientName: "Ana",
    phone: "061",
    serviceName: "Manikir",
    startTime: visit.startTime,
    manageUrl: "https://studio.example/termin/abc",
  };

  it("says where the salon is and how to reach it", () => {
    const text = formatConfirmedGuestEmail({
      ...base,
      salonName: "Studio",
      address: "Ulica 1",
      salonPhone: "+381 62 345 6789",
      calendarUrl: "https://studio.example/termin/abc/kalendar",
    });
    expect(text).toContain("Adresa: Ulica 1");
    expect(text).toContain("query=Studio%2C%20Ulica%201");
    expect(text).toContain("Telefon salona: +381 62 345 6789");
    expect(text).toContain("https://studio.example/termin/abc/kalendar");
  });

  it("leaves out what the salon has not filled in", () => {
    const text = formatConfirmedGuestEmail(base);
    expect(text).not.toContain("Adresa");
    expect(text).not.toContain("Telefon salona");
    expect(text).not.toContain("kalendar");
  });
});
