import { beforeEach, expect, it, vi } from "vitest";

const tellBrowserError = vi.hoisted(() => vi.fn());
vi.mock("@/lib/browser-errors", () => ({ tellBrowserError }));

import { errorText, OFFLINE_TEXT, ShownError } from "@/lib/error-text";

beforeEach(() => tellBrowserError.mockReset());

it("shows only what was written for people", () => {
  expect(errorText(new ShownError("Termin više nije slobodan."), "Nije uspelo.")).toBe(
    "Termin više nije slobodan.",
  );
  expect(tellBrowserError).not.toHaveBeenCalled();
  expect(errorText(new Error("x is not a function"), "Nije uspelo.")).toBe("Nije uspelo.");
  expect(tellBrowserError).toHaveBeenCalledTimes(1);
});

it("says so when the connection is gone", () => {
  for (const message of ["Failed to fetch", "Load failed", "NetworkError when attempting to fetch resource."]) {
    expect(errorText(new TypeError(message), "Nije uspelo.")).toBe(OFFLINE_TEXT);
  }
});
