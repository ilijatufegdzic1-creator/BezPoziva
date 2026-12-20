import { describe, expect, it } from "vitest";
import {
  BOOKING_RULES_DEFAULT,
  averageRating,
  bookingRulesFromRow,
  bookingRulesSummary,
  cancelBlock,
  changeBlock,
  clientPhoneKey,
  isBookingPaused,
  isReviewRequestDue,
  manageBlockMessage,
  monthStartIso,
  parseRating,
  parseRuleNumber,
  reviewSettingsFromRow,
} from "@/lib/booking-rules";

const HOUR = 60 * 60 * 1000;
const now = Date.UTC(2026, 11, 21, 12, 0);

describe("bookingRulesFromRow", () => {
  it("keeps every rule off and the link on for a salon that set nothing", () => {
    expect(bookingRulesFromRow(null)).toEqual(BOOKING_RULES_DEFAULT);
    expect(bookingRulesFromRow({})).toEqual(BOOKING_RULES_DEFAULT);
  });

  it("reads the salon's switches and numbers", () => {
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
      cancelDeadlineEnabled: true,
      cancelDeadlineHours: 24,
      cancelLimitEnabled: true,
      cancelLimitPerMonth: 2,
      noShowPauseEnabled: true,
      noShowPauseAfter: 1,
      clientManageEnabled: false,
    });
  });

  it("falls back to the default for a number out of range", () => {
    expect(
      bookingRulesFromRow({ cancel_deadline_hours: 0 }).cancelDeadlineHours,
    ).toBe(12);
    expect(parseRuleNumber("cancelLimitPerMonth", 11)).toBeNull();
    expect(parseRuleNumber("noShowPauseAfter", "2")).toBe(2);
    expect(parseRuleNumber("noShowPauseAfter", 2.5)).toBeNull();
  });
});

describe("cancelling and moving through the link", () => {
  const rules = {
    ...BOOKING_RULES_DEFAULT,
    cancelDeadlineEnabled: true,
    cancelDeadlineHours: 12,
    cancelLimitEnabled: true,
    cancelLimitPerMonth: 2,
  };

  it("allows everything while the rules are off", () => {
    expect(
      cancelBlock({
        rules: BOOKING_RULES_DEFAULT,
        startMs: now + HOUR,
        nowMs: now,
        cancelsThisMonth: 9,
      }),
    ).toBeNull();
  });

  it("stops both once the deadline has passed", () => {
    const late = { rules, startMs: now + 11 * HOUR, nowMs: now };
    expect(changeBlock(late)).toBe("deadline");
    expect(cancelBlock({ ...late, cancelsThisMonth: 0 })).toBe("deadline");
    const early = { rules, startMs: now + 12 * HOUR, nowMs: now };
    expect(changeBlock(early)).toBeNull();
    expect(cancelBlock({ ...early, cancelsThisMonth: 0 })).toBeNull();
  });

  it("counts the monthly limit for cancelling only", () => {
    const early = { rules, startMs: now + 48 * HOUR, nowMs: now };
    expect(cancelBlock({ ...early, cancelsThisMonth: 1 })).toBeNull();
    expect(cancelBlock({ ...early, cancelsThisMonth: 2 })).toBe("limit");
    expect(changeBlock(early)).toBeNull();
  });

  it("closes the link when the salon switched it off", () => {
    const off = { ...BOOKING_RULES_DEFAULT, clientManageEnabled: false };
    const input = { rules: off, startMs: now + 48 * HOUR, nowMs: now };
    expect(changeBlock(input)).toBe("disabled");
    expect(cancelBlock({ ...input, cancelsThisMonth: 0 })).toBe("disabled");
  });

  it("tells the client what to do instead", () => {
    expect(manageBlockMessage("deadline", rules, "0641234567")).toBe(
      "Termin se preko ovog linka može otkazati ili pomeriti najkasnije 12 sati pre početka. Pozovite salon: 0641234567.",
    );
    expect(manageBlockMessage("limit", rules)).toBe(
      "Ovog meseca ste već iskoristili dozvoljena otkazivanja (2). Pozovite salon.",
    );
    expect(manageBlockMessage("disabled", rules, "011 123")).toBe(
      "Za otkazivanje ili promenu termina pozovite salon: 011 123.",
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

  it("names the rules that are on", () => {
    expect(bookingRulesSummary(BOOKING_RULES_DEFAULT)).toBe(
      "Sva pravila su isključena",
    );
    expect(
      bookingRulesSummary({
        ...BOOKING_RULES_DEFAULT,
        cancelDeadlineEnabled: true,
        noShowPauseEnabled: true,
      }),
    ).toBe("Rok 12 h · pauza posle 3 nedolaska");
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
