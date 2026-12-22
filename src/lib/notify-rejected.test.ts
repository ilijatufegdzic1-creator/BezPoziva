import { describe, expect, it } from "vitest";
import { formatRejectedGuestEmail } from "@/lib/notify";

describe("formatRejectedGuestEmail", () => {
  const base = {
    serviceName: "Manikir",
    startTime: "2026-03-16T09:00:00.000Z",
  };

  it("names the request and how to ask for another time", () => {
    const text = formatRejectedGuestEmail({
      ...base,
      staffName: "Mila",
      bookingUrl: "https://luna.example/?rezervisi=1",
      salonPhone: "+381 62 345 6789",
    });
    expect(text).toContain("ne može da prihvati Vaš zahtev");
    expect(text).toContain("Usluga: Manikir");
    expect(text).toContain("10:00");
    expect(text).toContain("Zaposleni: Mila");
    expect(text).toContain("https://luna.example/?rezervisi=1");
    expect(text).toContain("Telefon salona: +381 62 345 6789");
  });

  it("leaves out what the salon has not given", () => {
    const text = formatRejectedGuestEmail(base);
    expect(text).not.toContain("Zaposleni");
    expect(text).not.toContain("Izaberite drugi termin");
    expect(text).not.toContain("Telefon salona");
  });
});
