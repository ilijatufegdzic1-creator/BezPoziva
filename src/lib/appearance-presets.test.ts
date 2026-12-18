import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  APPEARANCE_PRESETS,
  DEFAULT_APPEARANCE_PRESET,
  matchingAppearancePreset,
  presetHeroForColors,
} from "@/lib/appearance-presets";
import {
  DEFAULT_BODY_FONT,
  DEFAULT_HEADING_FONT,
  FONT_PAIRS,
  isBodyFont,
  isHeadingFont,
  matchingFontPair,
} from "@/lib/fonts";
import { SALON_FONT_FILES } from "@/lib/salon-font-files";
import {
  DEFAULT_ACCENT,
  DEFAULT_BACKGROUND,
  DEFAULT_HERO_SRC,
} from "@/lib/theme";

describe("appearance presets", () => {
  it("starts with the default look, Bordo", () => {
    expect(APPEARANCE_PRESETS[0]).toBe(DEFAULT_APPEARANCE_PRESET);
    expect(DEFAULT_APPEARANCE_PRESET).toMatchObject({
      id: "bordo",
      label: "Bordo",
      background: DEFAULT_BACKGROUND,
      accent: DEFAULT_ACCENT,
      headingFont: DEFAULT_HEADING_FONT,
      bodyFont: DEFAULT_BODY_FONT,
      heroSrc: DEFAULT_HERO_SRC,
    });
  });

  it("uses fonts the site can load and a photo that exists", () => {
    for (const preset of APPEARANCE_PRESETS) {
      expect(isHeadingFont(preset.headingFont)).toBe(true);
      expect(isBodyFont(preset.bodyFont)).toBe(true);
      const file = path.join(process.cwd(), "public", preset.heroSrc);
      expect(existsSync(file), preset.heroSrc).toBe(true);
    }
  });

  it("tells every preset apart by its colours and fonts", () => {
    for (const preset of APPEARANCE_PRESETS) {
      expect(matchingAppearancePreset(preset)?.id).toBe(preset.id);
    }
  });
});

describe("presetHeroForColors", () => {
  it("keeps the gold photo for a salon on the gold colours", () => {
    expect(presetHeroForColors("#0F0F10", "#D7B867")).toBe("/hero.jpg");
  });

  it("falls back to the default photo for colours of no preset", () => {
    expect(presetHeroForColors("#123456", "#abcdef")).toBe(DEFAULT_HERO_SRC);
  });
});

describe("font pairs", () => {
  it("offers six pairs of fonts the site can load", () => {
    expect(FONT_PAIRS).toHaveLength(6);
    for (const pair of FONT_PAIRS) {
      expect(isHeadingFont(pair.headingFont)).toBe(true);
      expect(isBodyFont(pair.bodyFont)).toBe(true);
      expect(SALON_FONT_FILES[pair.headingFont]).toBeDefined();
      expect(SALON_FONT_FILES[pair.bodyFont]).toBeDefined();
    }
  });

  it("gives every preset one of the pairs", () => {
    expect(APPEARANCE_PRESETS).toHaveLength(6);
    for (const preset of APPEARANCE_PRESETS) {
      expect(
        matchingFontPair(preset.headingFont, preset.bodyFont),
        preset.id,
      ).toBeDefined();
    }
  });
});
