import { describe, expect, it } from "vitest";
import { mapsUrl } from "@/lib/maps";
import { parsePreselect, rebookPath } from "@/lib/rebook";

describe("booking again", () => {
  it("carries the services and the employee through the address", () => {
    const path = rebookPath(["a", "b"], "e1");
    expect(path).toBe("/?rezervisi=1&usluge=a,b&zaposleni=e1");
    const params = Object.fromEntries(new URLSearchParams(path.slice(2)));
    expect(parsePreselect(params)).toEqual({
      serviceIds: ["a", "b"],
      staffId: "e1",
    });
  });

  it("chooses nothing without services", () => {
    expect(rebookPath([], null)).toBe("/?rezervisi=1");
    expect(parsePreselect({ zaposleni: "e1" })).toBeNull();
    expect(parsePreselect({ usluge: " , " })).toBeNull();
    expect(parsePreselect({ usluge: ["a,a", "b"] })).toEqual({
      serviceIds: ["a"],
      staffId: null,
    });
  });

  it("asks the map for the salon at its address", () => {
    expect(mapsUrl(" Kneza Mihaila 30 ", "Šiš & Co")).toBe(
      "https://www.google.com/maps/search/?api=1&query=%C5%A0i%C5%A1%20%26%20Co%2C%20Kneza%20Mihaila%2030",
    );
  });
});
