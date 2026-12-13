import {
  Cinzel,
  Cormorant_Garamond,
  DM_Sans,
  Inter,
  Lora,
  Nunito_Sans,
  Oswald,
  Philosopher,
  Playfair_Display,
  Source_Sans_3,
} from "next/font/google";
import { resolveBodyFont, resolveHeadingFont } from "@/lib/fonts";

const cinzel = Cinzel({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
  variable: "--font-cinzel",
  weight: ["400", "500", "600", "700"],
});
const playfair = Playfair_Display({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
  variable: "--font-playfair",
  weight: ["400", "500", "600", "700"],
});
const cormorant = Cormorant_Garamond({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
  variable: "--font-cormorant",
  weight: ["400", "500", "600", "700"],
});
const oswald = Oswald({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
  variable: "--font-oswald",
  weight: ["400", "500", "600", "700"],
});
const philosopher = Philosopher({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
  variable: "--font-philosopher",
  weight: ["400", "700"],
});
const dmSans = DM_Sans({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
  variable: "--font-dm-sans",
  weight: ["400", "500", "600", "700"],
});
const inter = Inter({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
  variable: "--font-inter",
  weight: ["400", "500", "600", "700"],
});
const sourceSans = Source_Sans_3({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
  variable: "--font-source-sans",
  weight: ["400", "500", "600", "700"],
});
const nunitoSans = Nunito_Sans({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
  variable: "--font-nunito-sans",
  weight: ["400", "500", "600", "700"],
});
const lora = Lora({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
  variable: "--font-lora",
  weight: ["400", "500", "600", "700"],
});

const SITE_FONTS = {
  cinzel,
  playfair,
  cormorant,
  oswald,
  philosopher,
  "dm-sans": dmSans,
  inter,
  "source-sans": sourceSans,
  "nunito-sans": nunitoSans,
  lora,
} as const;

export const allFontVariableClass = Object.values(SITE_FONTS)
  .map((font) => font.variable)
  .join(" ");

export const publicFontVariableClass = (headingFont: string, bodyFont: string) => {
  const heading = SITE_FONTS[resolveHeadingFont(headingFont) as keyof typeof SITE_FONTS];
  const body = SITE_FONTS[resolveBodyFont(bodyFont) as keyof typeof SITE_FONTS];
  return `${heading.variable} ${body.variable}`;
};
