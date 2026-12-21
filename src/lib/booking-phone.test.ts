import { describe, expect, it } from "vitest";
import { isValidPhone } from "@/lib/booking";

describe("isValidPhone", () => {
  it("takes the ways people write a number", () => {
    expect(isValidPhone("0612345678")).toBe(true);
    expect(isValidPhone("061 234 5678")).toBe(true);
    expect(isValidPhone("061/234-56-78")).toBe(true);
    expect(isValidPhone("+381 61 234 5678")).toBe(true);
    expect(isValidPhone("(011) 123-4567")).toBe(true);
    expect(isValidPhone("  0612345678  ")).toBe(true);
  });

  it("turns down what nobody could call", () => {
    expect(isValidPhone("")).toBe(false);
    expect(isValidPhone("abc")).toBe(false);
    expect(isValidPhone("06123")).toBe(false);
    expect(isValidPhone("061 234 5678 kuci")).toBe(false);
    expect(isValidPhone("1234567890123456")).toBe(false);
    expect(isValidPhone("+++")).toBe(false);
  });
});
