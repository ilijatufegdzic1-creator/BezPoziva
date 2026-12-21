import { describe, expect, it } from "vitest";
import { isPlaceholderEmail } from "@/lib/notify";

describe("isPlaceholderEmail", () => {
  it("knows the addresses kept for examples", () => {
    expect(isPlaceholderEmail("petar@example.com")).toBe(true);
    expect(isPlaceholderEmail(" Proba@Example.org ")).toBe(true);
    expect(isPlaceholderEmail("a@mail.example.net")).toBe(true);
    expect(isPlaceholderEmail("a@salon.test")).toBe(true);
    expect(isPlaceholderEmail("a@nesto.invalid")).toBe(true);
  });

  it("lets real addresses through", () => {
    expect(isPlaceholderEmail("petar@gmail.com")).toBe(false);
    expect(isPlaceholderEmail("info@example-salon.rs")).toBe(false);
    expect(isPlaceholderEmail("a@myexample.com")).toBe(false);
    expect(isPlaceholderEmail("a@contest.rs")).toBe(false);
  });
});
