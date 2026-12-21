import { describe, expect, it } from "vitest";
import {
  type LoyaltySettings,
  formatLoyaltyAmount,
  loyaltyChangeRecounts,
  loyaltyPeriodLabel,
  loyaltyRuleLines,
  loyaltySettingsFromRow,
  parseLoyaltyAmount,
  stampsWord,
} from "@/lib/loyalty";

const TODAY = "2026-12-21";

const settings = (patch: Partial<LoyaltySettings> = {}): LoyaltySettings => ({
  enabled: true,
  startsOn: "2026-12-01",
  endsOn: "",
  moneyPerPoint: 2000,
  currency: "RSD",
  pointsGoal: 10,
  reward: "Besplatna usluga",
  title: "",
  text: "",
  ...patch,
});

describe("stampsWord", () => {
  it("follows the number", () => {
    expect([1, 2, 5, 10, 11, 21].map(stampsWord)).toEqual([
      "pečat",
      "pečata",
      "pečata",
      "pečata",
      "pečata",
      "pečat",
    ]);
  });
});

describe("parseLoyaltyAmount", () => {
  it("reads amounts the way they are written here", () => {
    expect(parseLoyaltyAmount("2000")).toBe(2000);
    expect(parseLoyaltyAmount("2.000")).toBe(2000);
    expect(parseLoyaltyAmount("1 500")).toBe(1500);
    expect(parseLoyaltyAmount("12,5")).toBe(12.5);
    expect(parseLoyaltyAmount("12.5")).toBe(12.5);
    expect(parseLoyaltyAmount("2.000,50")).toBe(2000.5);
  });

  it("tells an empty field from a wrong one", () => {
    expect(parseLoyaltyAmount("  ")).toBeNull();
    expect(parseLoyaltyAmount("dve")).toBeNaN();
  });

  it("reads back what the form writes", () => {
    for (const amount of [5, 12.5, 2000, 2000.5, 1250000]) {
      expect(parseLoyaltyAmount(formatLoyaltyAmount(amount))).toBe(amount);
    }
  });
});

describe("loyaltyRuleLines", () => {
  it("gives the amount, and the end only when there is one", () => {
    expect(loyaltyRuleLines(settings())).toEqual([
      "1 pečat za svakih 2.000 RSD.",
    ]);
    expect(loyaltyRuleLines(settings({ endsOn: "2027-06-30" }))).toEqual([
      "1 pečat za svakih 2.000 RSD.",
      "Program traje do 30. 6. 2027.",
    ]);
  });
});

describe("loyaltySettingsFromRow", () => {
  it("leaves an unwritten title and text empty", () => {
    const row = loyaltySettingsFromRow({ loyalty_enabled: true });
    expect(row.title).toBe("");
    expect(row.text).toBe("");
  });
});

describe("loyaltyPeriodLabel", () => {
  it("says when earlier appointments count too", () => {
    expect(loyaltyPeriodLabel({ startsOn: "", endsOn: "" })).toBe(
      "Sa svim ranijim terminima, dok ga ne isključite",
    );
    expect(
      loyaltyPeriodLabel({ startsOn: "2026-12-21", endsOn: "2027-06-30" }),
    ).toBe("Od 21. 12. 2026. do 30. 6. 2027.");
  });
});

describe("loyaltyChangeRecounts", () => {
  const recounts = (
    before: Partial<LoyaltySettings>,
    after: Partial<LoyaltySettings>,
  ) => loyaltyChangeRecounts(settings(before), settings(after), TODAY);

  it("is true for a new amount, currency or start", () => {
    expect(recounts({}, { moneyPerPoint: 3000 })).toBe(true);
    expect(recounts({}, { currency: "EUR" })).toBe(true);
    expect(recounts({}, { startsOn: "" })).toBe(true);
  });

  it("is false for the goal, the reward and the words", () => {
    expect(
      recounts({}, { pointsGoal: 5, reward: "Poklon", title: "A", text: "B" }),
    ).toBe(false);
  });

  it("minds the end only when appointments already fall after it", () => {
    expect(recounts({}, { endsOn: "2027-06-30" })).toBe(false);
    expect(recounts({}, { endsOn: "2026-12-10" })).toBe(true);
    expect(recounts({ endsOn: "2026-12-10" }, { endsOn: "" })).toBe(true);
  });

  it("covers a program switched back on with new rules", () => {
    expect(recounts({ enabled: false }, { moneyPerPoint: 3000 })).toBe(true);
    expect(recounts({ enabled: false }, {})).toBe(false);
  });

  it("is false the first time and when switching off", () => {
    expect(recounts({ enabled: false, moneyPerPoint: null }, {})).toBe(false);
    expect(recounts({}, { enabled: false, moneyPerPoint: 3000 })).toBe(false);
  });
});
