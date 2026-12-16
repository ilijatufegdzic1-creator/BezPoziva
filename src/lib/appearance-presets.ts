import {
  DEFAULT_BODY_FONT,
  DEFAULT_HEADING_FONT,
} from "@/lib/fonts";
import {
  DEFAULT_ACCENT,
  DEFAULT_BACKGROUND,
  DEFAULT_HERO_SRC,
} from "@/lib/theme";

export type AppearancePresetId = "zlatni" | "puder" | "krem" | "sljiva";

export type AppearancePreset = {
  id: AppearancePresetId;
  label: string;
  background: string;
  accent: string;
  headingFont: string;
  bodyFont: string;
  heroSrc: string;
};

export const APPEARANCE_PRESETS: AppearancePreset[] = [
  {
    id: "zlatni",
    label: "Zlatni",
    background: DEFAULT_BACKGROUND,
    accent: DEFAULT_ACCENT,
    headingFont: DEFAULT_HEADING_FONT,
    bodyFont: DEFAULT_BODY_FONT,
    heroSrc: DEFAULT_HERO_SRC,
  },
  {
    id: "puder",
    label: "Puder",
    background: "#0f0a0d",
    accent: "#f499a1",
    headingFont: "playfair",
    bodyFont: "nunito-sans",
    heroSrc: "/presets/hero-puder.jpg",
  },
  {
    id: "krem",
    label: "Krem",
    background: "#f3ebe1",
    accent: "#8b5e3c",
    headingFont: "cormorant",
    bodyFont: "lora",
    heroSrc: "/presets/hero-krem.jpg",
  },
  {
    // The marketing site's cream and plum; the beauty demo's look.
    id: "sljiva",
    label: "Šljiva",
    background: "#f5e8cc",
    accent: "#55263d",
    headingFont: "playfair",
    bodyFont: "nunito-sans",
    heroSrc: "/presets/hero-puder.jpg",
  },
];

export const appearancePresetById = (id: string) =>
  APPEARANCE_PRESETS.find((item) => item.id === id);

export const matchingAppearancePreset = (input: {
  background: string;
  accent: string;
  headingFont: string;
  bodyFont: string;
}) =>
  APPEARANCE_PRESETS.find(
    (item) =>
      item.background.toLowerCase() === input.background.toLowerCase() &&
      item.accent.toLowerCase() === input.accent.toLowerCase() &&
      item.headingFont === input.headingFont &&
      item.bodyFont === input.bodyFont,
  );
