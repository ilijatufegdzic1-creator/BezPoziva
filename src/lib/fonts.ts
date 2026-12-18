import type { CSSProperties } from "react";
import { applyCssVars } from "@/lib/theme";

export type FontOption = {
  id: string;
  label: string;
  cssVar: string;
};

export const DEFAULT_HEADING_FONT = "playfair";
export const DEFAULT_BODY_FONT = "nunito-sans";

export const HEADING_FONTS: FontOption[] = [
  { id: "cinzel", label: "Cinzel", cssVar: "--font-cinzel" },
  { id: "playfair", label: "Playfair Display", cssVar: "--font-playfair" },
  { id: "cormorant", label: "Cormorant Garamond", cssVar: "--font-cormorant" },
  { id: "oswald", label: "Oswald", cssVar: "--font-oswald" },
  { id: "philosopher", label: "Philosopher", cssVar: "--font-philosopher" },
  // A sans for headings too, for the pair that uses one font throughout.
  { id: "dm-sans", label: "DM Sans", cssVar: "--font-dm-sans" },
];

export const BODY_FONTS: FontOption[] = [
  { id: "dm-sans", label: "DM Sans", cssVar: "--font-dm-sans" },
  { id: "inter", label: "Inter", cssVar: "--font-inter" },
  { id: "source-sans", label: "Source Sans 3", cssVar: "--font-source-sans" },
  { id: "nunito-sans", label: "Nunito Sans", cssVar: "--font-nunito-sans" },
  { id: "lora", label: "Lora", cssVar: "--font-lora" },
];

export type FontPair = {
  id: string;
  label: string;
  headingFont: string;
  bodyFont: string;
};

/** The combinations the admin offers; a salon picks one instead of two fonts. */
export const FONT_PAIRS: FontPair[] = [
  { id: "elegantan", label: "Elegantan", headingFont: "playfair", bodyFont: "nunito-sans" },
  { id: "klasican", label: "Klasičan", headingFont: "cinzel", bodyFont: "dm-sans" },
  { id: "nezan", label: "Nežan", headingFont: "cormorant", bodyFont: "source-sans" },
  { id: "cist", label: "Čist", headingFont: "dm-sans", bodyFont: "dm-sans" },
  { id: "moderan", label: "Moderan", headingFont: "oswald", bodyFont: "inter" },
  { id: "topao", label: "Topao", headingFont: "philosopher", bodyFont: "nunito-sans" },
];

export const matchingFontPair = (headingFont: string, bodyFont: string) =>
  FONT_PAIRS.find(
    (pair) => pair.headingFont === headingFont && pair.bodyFont === bodyFont,
  );

export const fontLabel = (id: string) =>
  [...HEADING_FONTS, ...BODY_FONTS].find((item) => item.id === id)?.label ?? id;

export const fontFamilyVar = (id: string) => {
  const cssVar = [...HEADING_FONTS, ...BODY_FONTS].find(
    (item) => item.id === id,
  )?.cssVar;
  return cssVar ? `var(${cssVar})` : undefined;
};

export const isHeadingFont = (value: string) =>
  HEADING_FONTS.some((item) => item.id === value);

export const isBodyFont = (value: string) =>
  BODY_FONTS.some((item) => item.id === value);

export const resolveHeadingFont = (value?: string | null) =>
  isHeadingFont(value ?? "") ? (value as string) : DEFAULT_HEADING_FONT;

export const resolveBodyFont = (value?: string | null) =>
  isBodyFont(value ?? "") ? (value as string) : DEFAULT_BODY_FONT;

const cssVarFor = (list: FontOption[], id: string, fallback: string) =>
  list.find((item) => item.id === id)?.cssVar ?? fallback;

export const fontCssVars = (
  headingFont: string,
  bodyFont: string,
): CSSProperties =>
  ({
    "--font-heading": `var(${cssVarFor(HEADING_FONTS, resolveHeadingFont(headingFont), "--font-playfair")})`,
    "--font-body": `var(${cssVarFor(BODY_FONTS, resolveBodyFont(bodyFont), "--font-nunito-sans")})`,
  }) as CSSProperties;

export const applyFontsToDocument = (headingFont: string, bodyFont: string) => {
  applyCssVars(fontCssVars(headingFont, bodyFont));
};
