import { describe, expect, it } from "vitest";
import { isFresh, sentAgoLabel } from "@/lib/sent-ago";

const now = new Date("2026-12-22T12:00:00.000Z").getTime();
const before = (minutes: number) => new Date(now - minutes * 60_000).toISOString();

describe("sentAgoLabel", () => {
  it("counts minutes, hours and days", () => {
    expect(sentAgoLabel(before(0), now)).toBe("upravo sada");
    expect(sentAgoLabel(before(12), now)).toBe("pre 12 min");
    expect(sentAgoLabel(before(60), now)).toBe("pre 1 h");
    expect(sentAgoLabel(before(23 * 60 + 59), now)).toBe("pre 23 h");
    expect(sentAgoLabel(before(24 * 60), now)).toBe("pre 1 dan");
    expect(sentAgoLabel(before(11 * 24 * 60), now)).toBe("pre 11 dana");
    expect(sentAgoLabel(before(21 * 24 * 60), now)).toBe("pre 21 dan");
  });

  it("takes a moment ahead of a rounded clock as now", () => {
    expect(sentAgoLabel(before(-0.4), now)).toBe("upravo sada");
  });

  it("says nothing when the moment is not known", () => {
    expect(sentAgoLabel(undefined, now)).toBe("");
    expect(sentAgoLabel("nije datum", now)).toBe("");
  });
});

describe("isFresh", () => {
  it("holds for the first hour, once the clock is known", () => {
    expect(isFresh(before(59), now)).toBe(true);
    expect(isFresh(before(60), now)).toBe(false);
    expect(isFresh(before(5), null)).toBe(false);
    expect(isFresh(undefined, now)).toBe(false);
  });
});
