import { beforeAll, describe, expect, it } from "vitest";
import { dailyVisitorId } from "@/lib/visitor-id";

const VISIT = {
  day: "2026-12-22",
  workspaceId: "00000000-0000-4000-8000-000000000001",
  ip: "203.0.113.7",
  userAgent: "Mozilla/5.0",
};

describe("daily visitor id", () => {
  beforeAll(() => {
    process.env.SESSION_SECRET = "test-secret";
  });

  it("is the same for a repeated visit on one day", () => {
    expect(dailyVisitorId(VISIT)).toBe(dailyVisitorId({ ...VISIT }));
  });

  it("fits the uuid column", () => {
    expect(dailyVisitorId(VISIT)).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it("changes with the day, the salon, the network and the browser", () => {
    const ids = [
      VISIT,
      { ...VISIT, day: "2026-12-23" },
      { ...VISIT, workspaceId: "00000000-0000-4000-8000-000000000002" },
      { ...VISIT, ip: "203.0.113.8" },
      { ...VISIT, userAgent: "Other" },
    ].map(dailyVisitorId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
