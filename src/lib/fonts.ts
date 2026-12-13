import type { CSSProperties } from "react";
import { applyCssVars } from "@/lib/theme";

export type FontOption = {
  id: string;
  label: string;
  cssVar: string;
};

export const DEFAULT_HEADING_FONT = "cinzel";
export const DEFAULT_BODY_FONT = "dm-sans";

export const HEADING_FONTS: FontOption[] = [
  { id: "cinzel", label: "Cinzel", cssVar: "--font-cinzel" },
  { id: "playfair", label: "Playfair Display", cssVar: "--font-playfair" },
  { id: "cormorant", label: "Cormorant Garamond", cssVar: "--font-cormorant" },
  { id: "oswald", label: "Oswald", cssVar: "--font-oswald" },
  { id: "philosopher", label: "Philosopher", cssVar: "--font-philosopher" },
];

export const BODY_FONTS: FontOption[] = [
  { id: "dm-sans", label: "DM Sans", cssVar: "--font-dm-sans" },
  { id: "inter", label: "Inter", cssVar: "--font-inter" },
  { id: "source-sans", label: "Source Sans 3", cssVar: "--font-source-sans" },
  { id: "nunito-sans", label: "Nunito Sans", cssVar: "--font-nunito-sans" },
  { id: "lora", label: "Lora", cssVar: "--font-lora" },
];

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
    "--font-heading": `var(${cssVarFor(HEADING_FONTS, resolveHeadingFont(headingFont), "--font-cinzel")})`,
    "--font-body": `var(${cssVarFor(BODY_FONTS, resolveBodyFont(bodyFont), "--font-dm-sans")})`,
  }) as CSSProperties;

export const applyFontsToDocument = (headingFont: string, bodyFont: string) => {
  applyCssVars(fontCssVars(headingFont, bodyFont));
};
