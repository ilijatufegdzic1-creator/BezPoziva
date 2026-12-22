import { describe, expect, it } from "vitest";
import { browserErrorOf } from "@/lib/browser-errors";

describe("browserErrorOf", () => {
  it("sends the message, the place in the code and only the first part of the address", () => {
    const error = new TypeError("x is undefined");
    error.stack = "TypeError\n at a (https://salon.rs/_next/static/chunks/0ab.js:1:23)";
    expect(browserErrorOf(error, "/termin/k3Jd9sLq0aZ")).toEqual({
      message: "TypeError: x is undefined",
      at: "0ab.js:1:23",
      page: "/termin",
    });
    expect(browserErrorOf(error, "/")?.page).toBe("/");
  });

  it("leaves out what the server knows and what is not ours", () => {
    const fromServer = Object.assign(new Error("hidden"), { digest: "123" });
    const extension = new Error("boom");
    extension.stack = "at chrome-extension://abc/x.js:1:1";
    for (const error of [
      fromServer,
      extension,
      new TypeError("Failed to fetch"),
      new TypeError("Load failed"),
      "Script error.",
      undefined,
      { some: "object" },
    ]) {
      expect(browserErrorOf(error, "/")).toBeNull();
    }
  });
});
