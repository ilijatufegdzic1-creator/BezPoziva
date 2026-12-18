import {
  DEFAULT_BODY_FONT,
  DEFAULT_HEADING_FONT,
} from "@/lib/fonts";
import {
  DEFAULT_ACCENT,
  DEFAULT_BACKGROUND,
  DEFAULT_HERO_SRC,
} from "@/lib/theme";

export type AppearancePresetId =
  | "bordo"
  | "zlatni"
  | "krem"
  | "puder"
  | "zalfija"
  | "grafit";

export type AppearancePreset = {
  id: AppearancePresetId;
  label: string;
  /** A few words under the name: light or dark, and the colours. */
  note: string;
  background: string;
  accent: string;
  headingFont: string;
  bodyFont: string;
  heroSrc: string;
};

/** The look a salon starts with; the first preset in the list. */
export const DEFAULT_APPEARANCE_PRESET_ID: AppearancePresetId = "bordo";

export const APPEARANCE_PRESETS: AppearancePreset[] = [
  {
    // The marketing site's cream and plum; the beauty demo's look.
    id: "bordo",
    label: "Bordo",
    note: "Svetlo · krem i bordo",
    background: DEFAULT_BACKGROUND,
    accent: DEFAULT_ACCENT,
    headingFont: DEFAULT_HEADING_FONT,
    bodyFont: DEFAULT_BODY_FONT,
    heroSrc: DEFAULT_HERO_SRC,
  },
  {
    id: "zlatni",
    label: "Zlatni",
    note: "Tamno · crna i zlato",
    background: "#0f0f10",
    accent: "#d7b867",
    headingFont: "cinzel",
    bodyFont: "dm-sans",
    heroSrc: "/hero.jpg",
  },
  {
    id: "krem",
    label: "Krem",
    note: "Svetlo · krem i braon",
    background: "#f3ebe1",
    accent: "#8b5e3c",
    headingFont: "cormorant",
    bodyFont: "source-sans",
    heroSrc: "/presets/hero-krem.jpg",
  },
  {
    id: "puder",
    label: "Puder",
    note: "Tamno · puder roze",
    background: "#0f0a0d",
    accent: "#f499a1",
    headingFont: "playfair",
    bodyFont: "nunito-sans",
    heroSrc: "/presets/hero-puder.jpg",
  },
  {
    id: "zalfija",
    label: "Žalfija",
    note: "Svetlo · mirna zelena",
    background: "#eef0e7",
    accent: "#2f4a3a",
    headingFont: "dm-sans",
    bodyFont: "dm-sans",
    heroSrc: "/presets/hero-zalfija.jpg",
  },
  {
    id: "grafit",
    label: "Grafit",
    note: "Tamno · crno-belo",
    background: "#15171a",
    accent: "#e9e5dc",
    headingFont: "oswald",
    bodyFont: "inter",
    heroSrc: "/presets/hero-grafit.jpg",
  },
];

export const appearancePresetById = (id: string) =>
  APPEARANCE_PRESETS.find((item) => item.id === id);

export const DEFAULT_APPEARANCE_PRESET = appearancePresetById(
  DEFAULT_APPEARANCE_PRESET_ID,
)!;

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

/**
 * The photo of a salon that has not uploaded its own: the one that belongs to
 * its colours. A salon on the gold preset keeps the gold photo whatever the
 * default look is.
 */
export const presetHeroForColors = (background: string, accent: string) =>
  APPEARANCE_PRESETS.find(
    (item) =>
      item.background.toLowerCase() === background.toLowerCase() &&
      item.accent.toLowerCase() === accent.toLowerCase(),
  )?.heroSrc ?? DEFAULT_HERO_SRC;
