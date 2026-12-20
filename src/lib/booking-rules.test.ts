import { describe, expect, it } from "vitest";
import {
  BOOKING_RULES_DEFAULT,
  averageRating,
  bookingRulesFromRow,
  cancelLimitMessage,
  clientPhoneKey,
  isBookingPaused,
  isCancelLimitReached,
  isReviewRequestDue,
  monthStartIso,
  parseRating,
  parseRuleNumber,
  reviewSettingsFromRow,
} from "@/lib/booking-rules";

const HOUR = 60 * 60 * 1000;
const now = Date.UTC(2026, 11, 21, 12, 0);

describe("bookingRulesFromRow", () => {
  it("keeps every rule off for a salon that set nothing", () => {
    expect(bookingRulesFromRow(null)).toEqual(BOOKING_RULES_DEFAULT);
    expect(bookingRulesFromRow({})).toEqual(BOOKING_RULES_DEFAULT);
  });

  it("reads the salon's switches and numbers, and ignores the old ones", () => {
    expect(
      bookingRulesFromRow({
        cancel_deadline_enabled: true,
        cancel_deadline_hours: 24,
        cancel_limit_enabled: true,
        cancel_limit_per_month: 2,
        no_show_pause_enabled: true,
        no_show_pause_after: 1,
        client_manage_enabled: false,
      }),
    ).toEqual({
      cancelLimitEnabled: true,
      cancelLimitPerMonth: 2,
      noShowPauseEnabled: true,
      noShowPauseAfter: 1,
    });
  });

  it("falls back to the default for a number out of range", () => {
    expect(
      bookingRulesFromRow({ cancel_limit_per_month: 0 }).cancelLimitPerMonth,
    ).toBe(3);
    expect(parseRuleNumber("cancelLimitPerMonth", 11)).toBeNull();
    expect(parseRuleNumber("noShowPauseAfter", "2")).toBe(2);
    expect(parseRuleNumber("noShowPauseAfter", 2.5)).toBeNull();
  });
});

describe("cancelling through the link", () => {
  const rules = {
    ...BOOKING_RULES_DEFAULT,
    cancelLimitEnabled: true,
    cancelLimitPerMonth: 2,
  };

  it("is never limited while the rule is off", () => {
    expect(isCancelLimitReached(BOOKING_RULES_DEFAULT, 9)).toBe(false);
  });

  it("stops once the monthly limit is used up", () => {
    expect(isCancelLimitReached(rules, 1)).toBe(false);
    expect(isCancelLimitReached(rules, 2)).toBe(true);
  });

  it("tells the client what to do instead", () => {
    expect(cancelLimitMessage(rules, "0641234567")).toBe(
      "Ovog meseca ste već iskoristili dozvoljena otkazivanja (2). Pozovite salon: 0641234567.",
    );
    expect(cancelLimitMessage(rules)).toBe(
      "Ovog meseca ste već iskoristili dozvoljena otkazivanja (2). Pozovite salon.",
    );
  });
});

describe("pause after no-shows", () => {
  it("pauses only with the rule on and the count reached", () => {
    const on = { ...BOOKING_RULES_DEFAULT, noShowPauseEnabled: true };
    expect(isBookingPaused(on, 2)).toBe(false);
    expect(isBookingPaused(on, 3)).toBe(true);
    expect(isBookingPaused(BOOKING_RULES_DEFAULT, 10)).toBe(false);
  });
});

describe("helpers", () => {
  it("groups a phone the way the database does", () => {
    expect(clientPhoneKey("+381 64 123 4567")).toBe("0641234567");
    expect(clientPhoneKey("064/123-4567")).toBe("0641234567");
    expect(clientPhoneKey(" abc ")).toBe("abc");
  });

  it("starts the month at the salon's midnight", () => {
    // 21 Dec 2026 in Belgrade is UTC+1.
    expect(monthStartIso(new Date(now))).toBe("2026-11-30T23:00:00.000Z");
  });
});

describe("ratings", () => {
  it("is off with a one hour delay by default", () => {
    expect(reviewSettingsFromRow(null)).toEqual({ enabled: false, delayHours: 1 });
    expect(
      reviewSettingsFromRow({ reviews_enabled: true, review_delay_hours: 24 }),
    ).toEqual({ enabled: true, delayHours: 24 });
    expect(reviewSettingsFromRow({ review_delay_hours: 5 }).delayHours).toBe(1);
  });

  it("asks once the delay has passed, and not long after", () => {
    const due = (hoursAgo: number, delayHours: 1 | 2 | 24) =>
      isReviewRequestDue({ endMs: now - hoursAgo * HOUR, nowMs: now, delayHours });
    expect(due(0.5, 1)).toBe(false);
    expect(due(1, 1)).toBe(true);
    expect(due(6.9, 1)).toBe(true);
    expect(due(7, 1)).toBe(false);
    expect(due(23, 24)).toBe(false);
    expect(due(25, 24)).toBe(true);
  });

  it("accepts whole stars from one to five", () => {
    expect(parseRating(5)).toBe(5);
    expect(parseRating("3")).toBe(3);
    expect(parseRating(0)).toBeNull();
    expect(parseRating(4.5)).toBeNull();
  });

  it("averages to one decimal", () => {
    expect(averageRating([])).toBeNull();
    expect(averageRating([5, 4, 4])).toBe(4.3);
  });
});
