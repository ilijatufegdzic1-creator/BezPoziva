import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cache } from "react";
import { ImageResponse } from "next/og";
import { BRAND_NAME, marketingTheme } from "@/lib/marketing";

export const ICON_SIZE = { width: 48, height: 48 };
export const APPLE_ICON_SIZE = { width: 180, height: 180 };
export const OG_SIZE = { width: 1200, height: 630 };

const loadFraunces = cache(async () => {
  const data = await readFile(join(process.cwd(), "src/lib/Fraunces-800.ttf"));
  return {
    name: "Fraunces",
    data,
    style: "normal" as const,
    weight: 800 as const,
  };
});

export const brandIconImage = async (size: number) => {
  const font = await loadFraunces();
  const { accent, onAccent } = marketingTheme;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: accent,
          color: onAccent,
          fontFamily: "Fraunces",
          fontSize: Math.round(size * 0.48),
          fontWeight: 800,
          letterSpacing: size >= 64 ? -2 : -1,
        }}
      >
        BP
      </div>
    ),
    { width: size, height: size, fonts: [font] },
  );
};

export const brandShareImage = async () => {
  const font = await loadFraunces();
  const { background, accent, muted } = marketingTheme;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "80px 72px",
          background,
        }}
      >
        <div
          style={{
            display: "flex",
            fontFamily: "Fraunces",
            fontSize: 80,
            fontWeight: 800,
            letterSpacing: -2,
            lineHeight: 1.05,
            color: accent,
          }}
        >
          {BRAND_NAME}.rs
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 22,
            fontFamily: "Fraunces",
            fontSize: 32,
            fontWeight: 800,
            color: muted,
            textAlign: "center",
            justifyContent: "center",
          }}
        >
          Olakšajte zakazivanje Vama i Vašim klijentima
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: [font] },
  );
};
