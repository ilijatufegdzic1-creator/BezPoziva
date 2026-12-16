import { describe, expect, it } from "vitest";
import { toDateTime } from "@/lib/booking";
import {
  closingTimeOn,
  FALLBACK_CLOSING_TIME,
  pendingReviewDays,
  reviewDueAt,
} from "@/lib/review-timing";

// 2026-12-16 is a Wednesday (3), 2026-12-20 a Sunday (0).
const hours = [
  { day: 3, enabled: true, start_time: "09:00:00", end_time: "18:00:00" },
  { day: 6, enabled: true, start_time: "09:00:00", end_time: "15:00:00" },
  { day: 0, enabled: false, start_time: "09:00:00", end_time: "17:00:00" },
];

describe("closingTimeOn", () => {
  it("reads the closing time for the weekday", () => {
    expect(closingTimeOn("2026-12-16", hours, [])).toBe("18:00");
    expect(closingTimeOn("2026-12-19", hours, [])).toBe("15:00");
  });

  it("is null on a day switched off or marked closed", () => {
    expect(closingTimeOn("2026-12-20", hours, [])).toBeNull();
    expect(closingTimeOn("2026-12-16", hours, ["2026-12-16"])).toBeNull();
  });

  it("falls back when the salon sets no hours for the day", () => {
    expect(closingTimeOn("2026-12-17", hours, [])).toBe(FALLBACK_CLOSING_TIME);
  });
});

describe("reviewDueAt", () => {
  it("is ten minutes after closing", () => {
    expect(reviewDueAt("2026-12-16", "18:00").getTime()).toBe(
      toDateTime("2026-12-16", "18:10").getTime(),
    );
  });

  it("waits for an appointment that runs past closing", () => {
    const lastEnd = toDateTime("2026-12-16", "18:45").toISOString();
    expect(reviewDueAt("2026-12-16", "18:00", lastEnd).getTime()).toBe(
      toDateTime("2026-12-16", "18:55").getTime(),
    );
  });

  it("ignores an appointment that ends before closing", () => {
    const lastEnd = toDateTime("2026-12-16", "16:30").toISOString();
    expect(reviewDueAt("2026-12-16", "18:00", lastEnd).getTime()).toBe(
      toDateTime("2026-12-16", "18:10").getTime(),
    );
  });

  it("closes a day off once it is over", () => {
    expect(reviewDueAt("2026-12-20", null).getTime()).toBe(
      toDateTime("2026-12-21", "00:00").getTime(),
    );
  });
});

describe("pendingReviewDays", () => {
  it("is today after yesterday's review", () => {
    expect(pendingReviewDays("2026-12-16", "2026-12-15")).toEqual(["2026-12-16"]);
  });

  it("is nothing once today is done", () => {
    expect(pendingReviewDays("2026-12-16", "2026-12-16")).toEqual([]);
  });

  it("catches up a missed yesterday first", () => {
    expect(pendingReviewDays("2026-12-16", "2026-12-12")).toEqual([
      "2026-12-15",
      "2026-12-16",
    ]);
  });

  it("does not go back for a salon that never had a review", () => {
    expect(pendingReviewDays("2026-12-16", "")).toEqual(["2026-12-16"]);
  });
});
