import { describe, expect, it } from "vitest";
import {
  TRIAL_NOTE,
  addDays,
  addMonths,
  commissionTotals,
  onTrial,
  daysUntil,
  formatDateKey,
  formatEur,
  isDateKey,
  monthlyRevenue,
  nextPaidUntil,
  parseEur,
  plural,
  paymentState,
  paymentStateLabel,
} from "@/lib/business";

describe("trial", () => {
  it("adds days across month and year ends", () => {
    expect(addDays("2026-12-16", 30)).toBe("2027-01-15");
    expect(addDays("2027-02-15", 30)).toBe("2027-03-17");
  });

  it("is on trial until a real subscription payment comes in", () => {
    const trial = { kind: "subscription" as const, amountEur: 0, note: TRIAL_NOTE };
    const paid = { kind: "subscription" as const, amountEur: 30, note: "" };
    const domain = { kind: "domain" as const, amountEur: 10, note: "" };
    expect(onTrial([trial])).toBe(true);
    expect(onTrial([trial, domain])).toBe(true);
    expect(onTrial([paid, trial])).toBe(false);
    expect(onTrial([])).toBe(false);
  });
});

describe("dates", () => {
  it("recognises date keys", () => {
    expect(isDateKey("2027-01-31")).toBe(true);
    expect(isDateKey("2027-1-31")).toBe(false);
    expect(isDateKey("2027-13-01")).toBe(false);
    expect(isDateKey(null)).toBe(false);
  });

  it("counts whole days, across a clock change too", () => {
    expect(daysUntil("2027-03-10", "2027-03-10")).toBe(0);
    expect(daysUntil("2027-03-17", "2027-03-10")).toBe(7);
    expect(daysUntil("2027-03-09", "2027-03-10")).toBe(-1);
    expect(daysUntil("2027-03-29", "2027-03-27")).toBe(2);
  });

  it("adds months and clamps to the month's last day", () => {
    expect(addMonths("2027-01-15", 1)).toBe("2027-02-15");
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-15");
    expect(addMonths("2026-12-15", 12)).toBe("2027-12-15");
  });
});

describe("nextPaidUntil", () => {
  it("starts from today for a first or a late payment", () => {
    expect(nextPaidUntil("monthly", null, "2027-03-10")).toBe("2027-04-10");
    expect(nextPaidUntil("monthly", "2027-03-01", "2027-03-10")).toBe(
      "2027-04-10",
    );
    expect(nextPaidUntil("yearly", null, "2027-03-10")).toBe("2028-03-10");
  });

  it("keeps the days already paid for when the payment is early", () => {
    expect(nextPaidUntil("monthly", "2027-03-20", "2027-03-10")).toBe(
      "2027-04-20",
    );
    expect(nextPaidUntil("yearly", "2027-03-20", "2027-03-10")).toBe(
      "2028-03-20",
    );
  });
});

describe("money", () => {
  it("spreads a yearly plan over twelve months", () => {
    expect(monthlyRevenue("monthly", 40)).toBe(40);
    expect(monthlyRevenue("yearly", 400)).toBeCloseTo(33.33, 2);
    expect(monthlyRevenue(null, 40)).toBe(0);
    expect(monthlyRevenue("monthly", 0)).toBe(0);
  });

  it("totals commissions into earned, paid and owed", () => {
    expect(
      commissionTotals([
        { amountEur: 30, paidOn: null },
        { amountEur: 20, paidOn: "2027-03-01" },
        { amountEur: 50, paidOn: null },
      ]),
    ).toEqual({ earned: 100, paid: 20, owed: 80 });
    expect(commissionTotals([])).toEqual({ earned: 0, paid: 0, owed: 0 });
  });

  it("formats euros the Serbian way", () => {
    expect(formatEur(40)).toBe("40 €");
    expect(formatEur(1250)).toBe("1.250 €");
    expect(formatEur(400 / 12)).toBe("33,33 €");
    expect(formatEur(0)).toBe("0 €");
  });

  it("parses amounts typed by a person", () => {
    expect(parseEur("40")).toBe(40);
    expect(parseEur(" 40,5 ")).toBe(40.5);
    expect(parseEur("1.250,00")).toBe(1250);
    expect(parseEur("40.5")).toBe(40.5);
    expect(parseEur("40 €")).toBe(40);
    expect(parseEur("")).toBeNaN();
    expect(parseEur("abc")).toBeNaN();
    expect(parseEur("-5")).toBeNaN();
  });
});

describe("payment state", () => {
  const today = "2027-03-10";

  it("sorts a salon by how close its paid period is to ending", () => {
    expect(paymentState(null, today)).toBe("none");
    expect(paymentState("2027-03-09", today)).toBe("overdue");
    expect(paymentState("2027-03-10", today)).toBe("soon");
    expect(paymentState("2027-03-17", today)).toBe("soon");
    expect(paymentState("2027-03-18", today)).toBe("ok");
  });

  it("says it in words", () => {
    expect(paymentStateLabel(null, today)).toBe("Nije uneto");
    expect(paymentStateLabel("2027-03-05", today)).toBe("Kasni 5 dana");
    expect(paymentStateLabel("2027-03-09", today)).toBe("Kasni 1 dan");
    expect(paymentStateLabel("2027-03-10", today)).toBe("Ističe danas");
    expect(paymentStateLabel("2027-03-11", today)).toBe("Ističe sutra");
    expect(paymentStateLabel("2027-03-20", today)).toBe("Još 10 dana");
    expect(paymentStateLabel("2027-04-10", today)).toBe("Još 31 dan");
    expect(paymentStateLabel("2027-02-17", today)).toBe("Kasni 21 dan");
  });

  it("picks the Serbian plural form", () => {
    const visits = (n: number) => plural(n, "obilazak", "obilaska", "obilazaka");
    expect(visits(1)).toBe("obilazak");
    expect(visits(4)).toBe("obilaska");
    expect(visits(5)).toBe("obilazaka");
    expect(visits(0)).toBe("obilazaka");
    expect(visits(11)).toBe("obilazaka");
    expect(visits(12)).toBe("obilazaka");
    expect(visits(21)).toBe("obilazak");
    expect(visits(22)).toBe("obilaska");
    expect(visits(112)).toBe("obilazaka");
  });

  it("formats a date for reading", () => {
    expect(formatDateKey("2027-03-05")).toBe("5. 3. 2027.");
    expect(formatDateKey(null)).toBe("");
  });
});
