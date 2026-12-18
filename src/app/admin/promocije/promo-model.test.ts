import { describe, expect, it } from "vitest";
import type { Service } from "@/lib/booking";
import {
  type SavedPromo,
  dealsMissingPrice,
  draftFromSaved,
  expiryChoices,
  formatPromoDate,
  isDraftEmpty,
  largestSaving,
  parsePromoStep,
  parseStoredDraft,
  priceIsNotLower,
  promoStatus,
  remainingText,
  rowsFromDraft,
  rowsFromSaved,
  sameDraft,
  weekdaysShortLabel,
} from "./promo-model";

const service = (id: string, price: string, sortOrder = 0): Service => ({
  id,
  name: `Usluga ${id}`,
  duration: 30,
  price,
  sortOrder,
  category: "",
  details: "",
});

const services = [
  service("a", "1.500 RSD"),
  service("b", "2.200 RSD", 1),
  service("c", "20 EUR", 2),
];

const saved: SavedPromo = {
  imageUrl: null,
  text: "Praznična ponuda",
  deals: [
    { serviceId: "b", price: "1.800 RSD", weekdays: [2, 1] },
    { serviceId: "gone", price: "500 RSD", weekdays: [] },
    { serviceId: "a", price: "1.200 RSD", weekdays: [] },
  ],
  expiresOn: "2026-12-31",
  hasContent: true,
  paused: false,
};

describe("promotion status", () => {
  it("counts the days left and names the last day", () => {
    const status = promoStatus("2026-12-31", "2026-12-18");
    expect(status).toEqual({
      kind: "active",
      daysLeft: 13,
      until: "31. decembra",
    });
    if (status.kind !== "active") throw new Error("not active");
    expect(remainingText(status)).toBe("Traje još 13 dana, do 31. decembra");
  });

  it("keeps the promotion running on its last day", () => {
    const status = promoStatus("2026-12-18", "2026-12-18");
    if (status.kind !== "active") throw new Error("not active");
    expect(remainingText(status)).toBe("Danas je poslednji dan (18. decembra)");
  });

  it("says dan for 1 and 21, dana for 11", () => {
    const text = (until: string) => {
      const status = promoStatus(until, "2026-12-01");
      if (status.kind !== "active") throw new Error("not active");
      return remainingText(status);
    };
    expect(text("2026-12-02")).toContain("još 1 dan,");
    expect(text("2026-12-12")).toContain("još 11 dana,");
    expect(text("2026-12-22")).toContain("još 21 dan,");
  });

  it("is expired the day after, open without a date", () => {
    expect(promoStatus("2026-12-17", "2026-12-18")).toEqual({
      kind: "expired",
      until: "17. decembra",
    });
    expect(promoStatus("", "2026-12-18")).toEqual({ kind: "open" });
  });

  it("adds the year when it is not this one", () => {
    expect(formatPromoDate("2027-01-05", "2026-12-18")).toBe(
      "5. januara 2027.",
    );
  });
});

describe("quick expiry choices", () => {
  it("offers a week, thirty days and the end of the month", () => {
    expect(expiryChoices("2026-12-18").map((item) => item.value)).toEqual([
      "2026-12-25",
      "2027-01-17",
      "2026-12-31",
    ]);
    expect(expiryChoices("2028-02-10")[2]?.value).toBe("2028-02-29");
  });
});

describe("draft", () => {
  it("follows the price list and drops deals whose service is gone", () => {
    expect(draftFromSaved(saved, services)).toEqual({
      deals: [
        { serviceId: "a", amount: "1.200", weekdays: [] },
        { serviceId: "b", amount: "1.800", weekdays: [1, 2] },
      ],
      expiresOn: "2026-12-31",
      text: "Praznična ponuda",
    });
  });

  it("compares what would be saved, not how it was typed", () => {
    const base = draftFromSaved(saved, services);
    expect(
      sameDraft(base, {
        ...base,
        text: "Praznična ponuda ",
        deals: [...base.deals].reverse(),
      }),
    ).toBe(true);
    expect(sameDraft(base, { ...base, expiresOn: "" })).toBe(false);
    expect(
      sameDraft(base, {
        ...base,
        deals: base.deals.map((deal) => ({ ...deal, weekdays: [1] })),
      }),
    ).toBe(false);
  });

  it("reads a stored draft and ignores what does not fit", () => {
    const raw = JSON.stringify({
      deals: [
        { serviceId: "a", amount: "1.000", weekdays: [0, 9, "2"] },
        { serviceId: "a", amount: "900", weekdays: [] },
        { serviceId: "gone", amount: "1", weekdays: [] },
        null,
      ],
      expiresOn: "31.12.2026",
      text: 5,
    });
    expect(parseStoredDraft(raw, services)).toEqual({
      deals: [{ serviceId: "a", amount: "1.000", weekdays: [2, 0] }],
      expiresOn: "",
      text: "",
    });
    expect(parseStoredDraft("{not json", services)).toBeNull();
    expect(parseStoredDraft(null, services)).toBeNull();
  });

  it("knows a missing price and an empty promotion", () => {
    const empty = { deals: [], expiresOn: "", text: " " };
    expect(isDraftEmpty(empty, null)).toBe(true);
    expect(isDraftEmpty(empty, "https://example.test/promo.jpg")).toBe(false);
    expect(
      dealsMissingPrice([{ serviceId: "a", amount: " ", weekdays: [] }]),
    ).toBe(true);
  });
});

describe("rows of the card", () => {
  it("shows the stored promotion in the order of the price list", () => {
    expect(rowsFromSaved(saved.deals, services)).toEqual([
      {
        serviceId: "a",
        name: "Usluga a",
        original: "1.500 RSD",
        price: "1.200 RSD",
        daysLabel: "Svim danima",
        discount: "Popust 20%",
      },
      {
        serviceId: "b",
        name: "Usluga b",
        original: "2.200 RSD",
        price: "1.800 RSD",
        daysLabel: "Ponedeljkom i utorkom",
        discount: "Popust 18%",
      },
    ]);
  });

  it("gives the same rows for the draft of that promotion", () => {
    const draft = draftFromSaved(saved, services);
    expect(rowsFromDraft(draft.deals, services)).toEqual(
      rowsFromSaved(saved.deals, services),
    );
  });

  it("leaves out a deal without a price and a price that did not change", () => {
    const rows = rowsFromDraft(
      [
        { serviceId: "a", amount: "", weekdays: [] },
        { serviceId: "b", amount: "2.200", weekdays: [] },
      ],
      services,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.original).toBeNull();
    expect(rows[0]?.discount).toBeNull();
  });

  it("shortens weekdays from Monday", () => {
    expect(weekdaysShortLabel([0, 2, 1])).toBe("Pon, Uto, Ned");
  });
});

describe("largest saving", () => {
  it("takes the biggest difference", () => {
    expect(
      largestSaving(
        [
          { serviceId: "a", amount: "1.200", weekdays: [] },
          { serviceId: "b", amount: "1800", weekdays: [] },
        ],
        services,
      ),
    ).toBe("400 RSD");
  });

  it("is not told for two currencies, no saving or no number", () => {
    expect(
      largestSaving(
        [
          { serviceId: "a", amount: "1.200", weekdays: [] },
          { serviceId: "c", amount: "15", weekdays: [] },
        ],
        services,
      ),
    ).toBeNull();
    expect(
      largestSaving([{ serviceId: "a", amount: "1.600", weekdays: [] }], services),
    ).toBeNull();
    expect(
      largestSaving([{ serviceId: "a", amount: "po dogovoru", weekdays: [] }], services),
    ).toBeNull();
    expect(largestSaving([], services)).toBeNull();
  });

  it("notices a new price that is not lower", () => {
    const [a] = services;
    if (!a) throw new Error("no service");
    expect(priceIsNotLower({ serviceId: "a", amount: "1.500", weekdays: [] }, a)).toBe(true);
    expect(priceIsNotLower({ serviceId: "a", amount: "1.499", weekdays: [] }, a)).toBe(false);
    expect(priceIsNotLower({ serviceId: "a", amount: "", weekdays: [] }, a)).toBe(false);
  });
});

describe("step in the address", () => {
  it("accepts 1 to 4 only", () => {
    expect(parsePromoStep("3")).toBe(3);
    expect(parsePromoStep("5")).toBeNull();
    expect(parsePromoStep("abc")).toBeNull();
    expect(parsePromoStep(null)).toBeNull();
  });
});
