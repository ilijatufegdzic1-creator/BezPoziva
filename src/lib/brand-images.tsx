import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cache } from "react";
import { ImageResponse } from "next/og";
import { MARKETING_HERO, marketingTheme } from "@/lib/marketing";
import type { ThemeColors } from "@/lib/theme";

export const ICON_SIZE = { width: 48, height: 48 };
export const APPLE_ICON_SIZE = { width: 180, height: 180 };
export const OG_SIZE = { width: 1200, height: 630 };

/**
 * These images are drawn per request, because the salon comes from the host.
 * Without a cache header every visit ran the function again for the favicon.
 * Browsers keep one for an hour, the CDN for a day (and serves the old one
 * while it fetches a new one), so a changed salon name or colour shows within
 * a day. The CDN keeps a separate copy per host.
 */
const IMAGE_CACHE_HEADERS = {
  "Cache-Control":
    "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
};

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
    { width: size, height: size, fonts: [font], headers: IMAGE_CACHE_HEADERS },
  );
};

const loadSharePhone = cache(async () => {
  const data = await readFile(
    join(process.cwd(), "src/components/site/shots/klijent-usluge.png"),
  );
  return `data:image/png;base64,${data.toString("base64")}`;
});

/** The picture shown when a link to the site is shared: headline, promises, the booking screen. */
export const brandShareImage = async () => {
  const [font, phone] = await Promise.all([loadFraunces(), loadSharePhone()]);
  const { background, accent, foreground, muted, glow, surface } = marketingTheme;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background,
          fontFamily: "Fraunces",
          fontWeight: 800,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: 760,
            padding: "64px 0 64px 72px",
          }}
        >
          <div style={{ display: "flex", fontSize: 40, letterSpacing: -1, color: foreground }}>
            Bez<span style={{ color: accent }}>Poziva</span>
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 70,
              lineHeight: 1.06,
              letterSpacing: -2,
              color: foreground,
            }}
          >
            {MARKETING_HERO.title}
          </div>
          <div style={{ display: "flex", fontSize: 25, color: muted }}>
            {MARKETING_HERO.assurances.join("  ·  ")}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            width: 440,
            height: "100%",
          }}
        >
          <div
            style={{
              position: "absolute",
              top: 96,
              left: 45,
              width: 350,
              height: 600,
              borderRadius: 56,
              background: glow,
            }}
          />
          <div
            style={{
              display: "flex",
              marginTop: 56,
              width: 300,
              height: 640,
              border: `11px solid ${surface}`,
              borderRadius: 50,
              overflow: "hidden",
              background: surface,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
            <img src={phone} width={278} height={603} style={{ borderRadius: 38 }} />
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: [font], headers: IMAGE_CACHE_HEADERS },
  );
};

const salonInitial = (name: string) =>
  [...name.trim()].find((letter) => /\p{L}|\p{N}/u.test(letter))?.toUpperCase() ??
  "S";

/** Icon of a client's salon: its first letter on its own accent colour. */
export const salonIconImage = async (
  size: number,
  salonName: string,
  theme: ThemeColors,
) => {
  const font = await loadFraunces();
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: theme.accent,
          color: theme.onAccent,
          fontFamily: "Fraunces",
          fontSize: Math.round(size * 0.62),
          fontWeight: 800,
        }}
      >
        {salonInitial(salonName)}
      </div>
    ),
    { width: size, height: size, fonts: [font], headers: IMAGE_CACHE_HEADERS },
  );
};

/** Picture shown when a client's salon link is shared: its name in its colours. */
export const salonShareImage = async (
  salonName: string,
  theme: ThemeColors,
) => {
  const font = await loadFraunces();
  const name = salonName.trim() || "Salon";
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          background: theme.background,
          fontFamily: "Fraunces",
          fontWeight: 800,
        }}
      >
        <div
          style={{
            display: "flex",
            width: 96,
            height: 12,
            borderRadius: 6,
            background: theme.accent,
          }}
        />
        <div
          style={{
            display: "flex",
            fontSize: name.length > 22 ? 84 : 112,
            lineHeight: 1.05,
            letterSpacing: -3,
            color: theme.foreground,
          }}
        >
          {name}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            fontSize: 38,
            color: theme.onAccent,
          }}
        >
          <div
            style={{
              display: "flex",
              padding: "18px 40px",
              borderRadius: 999,
              background: theme.accent,
            }}
          >
            Zakažite termin online
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: [font], headers: IMAGE_CACHE_HEADERS },
  );
};
