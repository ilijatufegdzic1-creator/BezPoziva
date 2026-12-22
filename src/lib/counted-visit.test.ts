import { afterEach, describe, expect, it, vi } from "vitest";
import { isCountedVisit } from "@/lib/counted-visit";

const CHROME =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
const visit = (agent: string) =>
  new Request("https://demo.example/api/visit", {
    method: "POST",
    headers: { "user-agent": agent },
  });

describe("which visits count", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("counts people on the published site", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    expect(isCountedVisit(visit(CHROME))).toBe(true);
  });

  it("leaves out search engines and headless browsers", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    expect(
      isCountedVisit(
        visit(
          `${CHROME} (compatible; Googlebot/2.1; +http://www.google.com/bot.html)`,
        ),
      ),
    ).toBe(false);
    expect(
      isCountedVisit(visit(CHROME.replace("Chrome/", "HeadlessChrome/"))),
    ).toBe(false);
  });

  it("leaves out localhost and previews", () => {
    vi.stubEnv("VERCEL_ENV", "");
    expect(isCountedVisit(visit(CHROME))).toBe(false);
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(isCountedVisit(visit(CHROME))).toBe(false);
  });
});
