import { describe, expect, it } from "vitest";
import {
  contrastRatio,
  deriveTheme,
  parseHex,
  statusColors,
  themeCssVars,
} from "@/lib/theme";

// Dark and light ones; a mid-grey background cannot carry readable text at all.
const BACKGROUNDS = ["#0f0f10", "#0f0a0d", "#1d3557", "#2b2b2b", "#f3ebe1", "#e6d5c3", "#ffffff"];

describe("statusColors", () => {
  it("reads on dark, light and mid-tone backgrounds", () => {
    for (const background of BACKGROUNDS) {
      const bg = parseHex(background)!;
      for (const color of Object.values(statusColors(background))) {
        expect(contrastRatio(parseHex(color)!, bg)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("keeps the usual shades on the default dark theme", () => {
    expect(statusColors("#0f0f10")).toEqual({
      danger: "#f87171",
      success: "#22c55e",
      warning: "#e0a23a",
    });
  });
});

describe("deriveTheme text colour", () => {
  it("uses a dark accent for text on a light background", () => {
    const theme = deriveTheme("#F5E8CC", "#55263D");
    expect(theme.foreground).toBe("#55263d");
    const bg = parseHex(theme.background)!;
    expect(contrastRatio(parseHex(theme.muted)!, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps secondary text dark on light backgrounds", () => {
    for (const [background, accent] of [
      ["#f3ebe1", "#8b5e3c"],
      ["#ffffff", "#d7b867"],
      ["#f5e8cc", "#55263d"],
    ]) {
      const theme = deriveTheme(background, accent);
      const bg = parseHex(background)!;
      expect(contrastRatio(parseHex(theme.muted)!, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(parseHex(theme.foreground)!, bg)).toBeGreaterThanOrEqual(7);
    }
  });

  it("keeps neutral text when the accent is not dark enough", () => {
    expect(deriveTheme("#f3ebe1", "#8b5e3c").foreground).toBe(
      deriveTheme("#f3ebe1", "#d7b867").foreground,
    );
  });

  it("keeps light text on a dark background, even with a light accent", () => {
    expect(deriveTheme("#0f0a0d", "#f499a1").foreground).toBe(
      deriveTheme("#0f0a0d", "#d7b867").foreground,
    );
  });
});

describe("themeCssVars", () => {
  it("carries the status colours along with the salon's own", () => {
    const vars = themeCssVars(deriveTheme("#f3ebe1", "#8b5e3c")) as Record<string, string>;
    expect(vars["--danger"]).toBe(statusColors("#f3ebe1").danger);
    expect(vars["--background"]).toBe("#f3ebe1");
  });

  it("tells the browser whether the site is dark or light", () => {
    expect(themeCssVars(deriveTheme("#0f0f10", "#d7b867")).colorScheme).toBe("dark");
    expect(themeCssVars(deriveTheme("#f3ebe1", "#8b5e3c")).colorScheme).toBe("light");
  });
});
