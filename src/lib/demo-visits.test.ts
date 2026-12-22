import { describe, expect, it } from "vitest";
import { demoVisitsText, isDemoVisitsHour } from "@/lib/demo-visits";

describe("daily visits of the demo salons", () => {
  it("lists every demo, also one nobody opened", () => {
    expect(
      demoVisitsText("2026-12-21", [
        { name: "Barber Studio", visits: 13 },
        { name: "Nokti & <Co>", visits: 0 },
      ]),
    ).toBe(
      "<b>Posete demo salonima, 21. decembar</b>\nBarber Studio: 13\nNokti &amp; &lt;Co&gt;: 0",
    );
  });

  it("reports once a day, in winter and in summer", () => {
    const reports = (day: string) =>
      ["21:50", "22:50"].filter((time) =>
        isDemoVisitsHour(new Date(`${day}T${time}:00Z`)),
      );
    expect(reports("2026-12-22")).toEqual(["22:50"]);
    expect(reports("2027-07-01")).toEqual(["21:50"]);
    // The days the clock changes.
    expect(reports("2027-03-28")).toEqual(["21:50"]);
    expect(reports("2027-10-31")).toEqual(["22:50"]);
  });
});
