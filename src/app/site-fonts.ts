import "./salon-fonts.css";

import { preload } from "react-dom";
import { resolveBodyFont, resolveHeadingFont } from "@/lib/fonts";
import { SALON_FONT_FILES } from "@/lib/salon-font-files";

// Weights the public pages render: headings are semibold, body text regular.
const HEADING_WEIGHT = 600;
const BODY_WEIGHT = 400;

const filesFor = (fontId: string, weight: number) => {
  const byWeight = SALON_FONT_FILES[fontId];
  if (!byWeight) return [];
  const nearest = Object.keys(byWeight)
    .map(Number)
    .sort((a, b) => Math.abs(a - weight) - Math.abs(b - weight) || b - a)[0];
  return nearest === undefined ? [] : byWeight[String(nearest)];
};

/**
 * Starts downloading the salon's heading and body fonts with the HTML, before
 * the CSS is parsed, so the first paint already uses them. Call it from a
 * Server Component that renders salon text.
 */
export const preloadSalonFonts = (headingFont: string, bodyFont: string) => {
  const urls = new Set([
    ...filesFor(resolveHeadingFont(headingFont), HEADING_WEIGHT),
    ...filesFor(resolveBodyFont(bodyFont), BODY_WEIGHT),
  ]);
  for (const href of urls) {
    preload(href, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  }
};
