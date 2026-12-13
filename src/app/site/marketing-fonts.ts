import { Fraunces, Source_Sans_3 } from "next/font/google";

// Both are variable fonts: the full weight axis is one file per subset instead of
// one file per weight, which keeps preloading cheap (4 files in total).
// Preloading stops the first paint from switching fonts on www.bezpoziva.rs.
export const marketingHeading = Fraunces({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-fraunces",
  weight: "variable",
});

export const marketingBody = Source_Sans_3({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-marketing-body",
  weight: "variable",
});
