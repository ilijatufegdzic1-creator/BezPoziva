import { describe, expect, it } from "vitest";
import {
  displayPrice,
  formatEarningsByCurrency,
  parsePrice,
  promoPriceFor,
  sumPrices,
  type PromoDeal,
  type Service,
} from "@/lib/booking";

const service = (price: string): Service => ({
  id: "svc-1",
  name: "Usluga",
  duration: 30,
  price,
  sortOrder: 0,
  category: "",
  details: "",
});

describe("displayPrice", () => {
  it("writes whole prices like the totals", () => {
    expect(displayPrice("2500 RSD")).toBe("2.500 RSD");
    expect(displayPrice("2500")).toBe("2.500 RSD");
    expect(displayPrice("12000 RSD")).toBe("12.000 RSD");
    expect(displayPrice("2 500 RSD")).toBe("2.500 RSD");
  });

  it("leaves what is already written out, or is not a whole number", () => {
    expect(displayPrice("2.500 RSD")).toBe("2.500 RSD");
    expect(displayPrice("800 RSD")).toBe("800 RSD");
    expect(displayPrice("25 EUR")).toBe("25 EUR");
    expect(displayPrice("12,50 EUR")).toBe("12,50 EUR");
    expect(displayPrice("po dogovoru")).toBe("po dogovoru");
    expect(displayPrice("")).toBe("");
  });

  it("handles a total in two currencies", () => {
    expect(displayPrice("4300 RSD · 25 EUR")).toBe("4.300 RSD · 25 EUR");
  });
});

describe("prices & promo", () => {
  it("parsePrice reads currency suffix and defaults to RSD", () => {
    expect(parsePrice("1.500 RSD")).toEqual({
      amount: "1.500",
      currency: "RSD",
    });
    expect(parsePrice("25 EUR")).toEqual({ amount: "25", currency: "EUR" });
    expect(parsePrice("2000")).toEqual({ amount: "2000", currency: "RSD" });
  });

  it("sumPrices / formatEarningsByCurrency groups by currency", () => {
    expect(sumPrices(["1.500 RSD", "500 RSD"])).toBe("2.000 RSD");
    expect(formatEarningsByCurrency(["10 EUR", "1.000 RSD"])).toBe(
      "1.000 RSD · 10 EUR",
    );
  });

  it("promoPriceFor applies weekday deal only on matching day", () => {
    // 2026-03-16 is Monday (weekday 1)
    const deals: PromoDeal[] = [
      { serviceId: "svc-1", price: "1000 RSD", weekdays: [1] },
    ];
    expect(
      promoPriceFor(service("1500 RSD"), {
        active: true,
        deals,
        dateKey: "2026-03-16",
      }),
    ).toEqual({ current: "1000 RSD", original: "1500 RSD" });

    expect(
      promoPriceFor(service("1500 RSD"), {
        active: true,
        deals,
        dateKey: "2026-03-17",
      }),
    ).toEqual({ current: "1500 RSD", original: null });
  });

  it("promoPriceFor ignores inactive promo", () => {
    const deals: PromoDeal[] = [
      { serviceId: "svc-1", price: "900 RSD", weekdays: [0, 1, 2, 3, 4, 5, 6] },
    ];
    expect(
      promoPriceFor(service("1500 RSD"), {
        active: false,
        deals,
        dateKey: "2026-03-16",
      }),
    ).toEqual({ current: "1500 RSD", original: null });
  });
});
