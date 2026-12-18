import { describe, expect, it } from "vitest";
import { clientCardPath, clientKeyFromSegment } from "./client-path";
import { agoLabel, plural } from "./client-text";

const segmentOf = (phoneKey: string) =>
  clientCardPath(phoneKey).split("/").pop() ?? "";

describe("client card address", () => {
  it("keeps a digits-only phone readable", () => {
    expect(clientCardPath("0641234567")).toBe("/admin/klijenti/0641234567");
    expect(clientKeyFromSegment("0641234567")).toBe("0641234567");
  });

  it("carries a phone without digits through the address unchanged", () => {
    for (const key of ["nema", "+ / ?", "bez broja", "šđč %2F", "x6162"]) {
      const segment = segmentOf(key);
      expect(segment).toMatch(/^x[0-9a-f]+$/);
      expect(clientKeyFromSegment(segment)).toBe(key);
    }
  });

  it("brings a hand-typed phone to the key the list uses", () => {
    expect(clientKeyFromSegment("%2B381%2064%20123%2045%2067")).toBe(
      "0641234567",
    );
    expect(clientKeyFromSegment("+381 64 123 45 67")).toBe("0641234567");
    expect(clientKeyFromSegment("381641234567")).toBe("0641234567");
    expect(clientKeyFromSegment("064/123-45-67")).toBe("0641234567");
  });

  it("does not throw on a broken address", () => {
    expect(() => clientKeyFromSegment("%E0%A4%A")).not.toThrow();
    expect(clientKeyFromSegment("xff")).toBe("");
  });
});

describe("client wording", () => {
  it("picks the Serbian plural", () => {
    const visits = (n: number) => plural(n, "dolazak", "dolaska", "dolazaka");
    expect([0, 1, 2, 5, 11, 12, 21, 22, 25, 111, 112].map(visits)).toEqual([
      "dolazaka",
      "dolazak",
      "dolaska",
      "dolazaka",
      "dolazaka",
      "dolazaka",
      "dolazak",
      "dolaska",
      "dolazaka",
      "dolazaka",
      "dolazaka",
    ]);
  });

  it("says how long ago", () => {
    expect(agoLabel(0)).toBe("danas");
    expect(agoLabel(1)).toBe("juče");
    expect(agoLabel(5)).toBe("pre 5 dana");
    expect(agoLabel(21)).toBe("pre 21 dan");
  });
});
