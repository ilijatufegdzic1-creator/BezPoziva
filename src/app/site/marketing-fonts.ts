import { Fraunces, Source_Sans_3 } from "next/font/google";

export const marketingHeading = Fraunces({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
  variable: "--font-fraunces",
  weight: ["700", "800", "900"],
});

export const marketingBody = Source_Sans_3({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
  variable: "--font-marketing-body",
  weight: ["400", "500", "600", "700"],
});
