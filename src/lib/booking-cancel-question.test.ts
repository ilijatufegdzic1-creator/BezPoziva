import { describe, expect, it } from "vitest";
import { visitsLine } from "@/app/admin/klijenti/client-text";
import { cancelQuestion } from "./booking";

describe("cancelQuestion", () => {
  it("names the client, the day and the time", () => {
    expect(
      cancelQuestion({
        clientName: "Milica Nikolić",
        // 13:45 in the salon (Belgrade, winter time).
        startTime: "2026-12-23T12:45:00.000Z",
      }),
    ).toBe("Otkazati termin: Milica Nikolić, sre 23. dec u 13:45?");
  });

  it("asks plainly when the appointment is not at hand", () => {
    expect(cancelQuestion(null)).toBe("Otkazati termin?");
    expect(cancelQuestion({ clientName: "Ana", startTime: "nije datum" })).toBe(
      "Otkazati termin?",
    );
  });
});

describe("visitsLine", () => {
  it("declines each word by its number", () => {
    expect(visitsLine({ reserved: 6, showedUp: 3, noShow: 0 })).toBe(
      "6 rezervacija · 3 dolaska · 0 propuštenih",
    );
    expect(visitsLine({ reserved: 1, showedUp: 1, noShow: 1 })).toBe(
      "1 rezervacija · 1 dolazak · 1 propušten",
    );
    expect(visitsLine({ reserved: 22, showedUp: 12, noShow: 2 })).toBe(
      "22 rezervacije · 12 dolazaka · 2 propuštena",
    );
  });
});
