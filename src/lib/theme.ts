import type { CSSProperties } from "react";

export const DEFAULT_BACKGROUND = "#0f0f10";
export const DEFAULT_ACCENT = "#d7b867";
export const DEFAULT_HERO_SRC = "/hero.jpg";
export const SITE_ASSETS_BUCKET = "site-assets";
export const MAX_HERO_BYTES = 2 * 1024 * 1024;
export const HERO_IMAGE_SIZE = "1080×1440";
export const PROMO_IMAGE_SIZE = "1080×1350";

export const HERO_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/svg+xml",
] as const;

export type ThemeColors = {
  background: string;
  accent: string;
  foreground: string;
  accentHover: string;
  accentMuted: string;
  accentText: string;
  surface: string;
  muted: string;
  onAccent: string;
  glow: string;
};

type Rgb = [number, number, number];

const clamp = (value: number) => Math.max(0, Math.min(255, Math.round(value)));

const toHex = ([r, g, b]: Rgb) =>
  `#${[r, g, b]
    .map((channel) => clamp(channel).toString(16).padStart(2, "0"))
    .join("")}`;

export const parseHex = (hex: string): Rgb | null => {
  const cleaned = hex.trim().replace("#", "");
  if (!/^([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(cleaned)) return null;
  const full =
    cleaned.length === 3
      ? cleaned
          .split("")
          .map((char) => `${char}${char}`)
          .join("")
      : cleaned;
  return [
    Number.parseInt(full.slice(0, 2), 16),
    Number.parseInt(full.slice(2, 4), 16),
    Number.parseInt(full.slice(4, 6), 16),
  ];
};

export const normalizeHex = (hex: string) => {
  const rgb = parseHex(hex);
  return rgb ? toHex(rgb) : null;
};

const mix = (from: Rgb, to: Rgb, amount: number): Rgb => [
  from[0] + (to[0] - from[0]) * amount,
  from[1] + (to[1] - from[1]) * amount,
  from[2] + (to[2] - from[2]) * amount,
];

const luminance = ([r, g, b]: Rgb) => {
  const linear = [r, g, b].map((channel) => {
    const scaled = channel / 255;
    return scaled <= 0.03928
      ? scaled / 12.92
      : ((scaled + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
};

const isLight = (bg: Rgb) => luminance(bg) > 0.45;

const cream: Rgb = [245, 239, 227];
const ink: Rgb = [20, 20, 22];

export const contrastRatio = (a: Rgb, b: Rgb) => {
  const lighter = Math.max(luminance(a), luminance(b));
  const darker = Math.min(luminance(a), luminance(b));
  return (lighter + 0.05) / (darker + 0.05);
};

const ensureContrast = (fg: Rgb, bg: Rgb, minRatio: number): Rgb => {
  if (contrastRatio(fg, bg) >= minRatio) return fg;

  const towardLight = cream;
  const towardDark = ink;
  const preferLight = luminance(bg) < 0.45;

  let best = fg;
  let bestRatio = contrastRatio(fg, bg);

  for (const target of preferLight
    ? [towardLight, towardDark]
    : [towardDark, towardLight]) {
    for (let step = 1; step <= 20; step += 1) {
      const candidate = mix(fg, target, step / 20);
      const ratio = contrastRatio(candidate, bg);
      if (ratio > bestRatio) {
        best = candidate;
        bestRatio = ratio;
      }
      if (ratio >= minRatio) return candidate;
    }
  }

  return bestRatio >= minRatio
    ? best
    : luminance(bg) < 0.45
      ? towardLight
      : towardDark;
};

/** Contrast at which the accent is also used for text (WCAG AAA for body text). */
export const ACCENT_AS_TEXT_CONTRAST = 7;

export const deriveTheme = (
  background = DEFAULT_BACKGROUND,
  accent = DEFAULT_ACCENT,
): ThemeColors => {
  const bg = parseHex(background) ?? parseHex(DEFAULT_BACKGROUND)!;
  const ac = parseHex(accent) ?? parseHex(DEFAULT_ACCENT)!;
  const lightBackground = isLight(bg);
  // A dark accent on a light background reads well enough to carry the text
  // too, so the site keeps the accent's hue instead of a neutral dark grey.
  const accentAsText =
    lightBackground && contrastRatio(ac, bg) >= ACCENT_AS_TEXT_CONTRAST;

  const foreground = accentAsText
    ? ac
    : ensureContrast(lightBackground ? mix(bg, ink, 0.95) : cream, bg, 4.5);

  // Secondary text on a light background is a dark grey (or a dark shade of
  // the accent), not a pale one: it must read as clearly as body text.
  const mutedSeed = accentAsText
    ? mix(bg, ac, 0.85)
    : lightBackground
      ? mix(bg, ink, 0.7)
      : mix(cream, bg, 0.38);
  const muted = ensureContrast(mutedSeed, bg, lightBackground ? 4.5 : 3);

  const onAccent = ensureContrast(
    luminance(ac) > 0.45 ? ink : cream,
    ac,
    4.5,
  );

  const accentTextCandidate = ensureContrast(ac, bg, 4.5);
  const accentText =
    contrastRatio(accentTextCandidate, bg) >= 4.5
      ? accentTextCandidate
      : foreground;

  return {
    background: toHex(bg),
    accent: toHex(ac),
    foreground: toHex(foreground),
    muted: toHex(muted),
    accentHover: toHex(mix(ac, cream, 0.28)),
    accentMuted: toHex(mix(ac, bg, 0.38)),
    accentText: toHex(accentText),
    // Cards: a shade lighter than the page on light themes too, so they stand
    // apart from the background and its glow.
    surface: toHex(lightBackground ? mix(bg, [255, 255, 255], 0.5) : mix(bg, cream, 0.045)),
    onAccent: toHex(onAccent),
    glow: toHex(mix(bg, ac, 0.22)),
  };
};

/**
 * Colours with a fixed meaning (error or cancel, done, warning). The hue is
 * not the salon's to pick, but the shade is chosen to read on its background.
 */
export const statusColors = (background: string) => {
  const bg = parseHex(background) ?? parseHex(DEFAULT_BACKGROUND)!;
  const light = isLight(bg);
  const tone = (onDark: Rgb, onLight: Rgb) =>
    toHex(ensureContrast(light ? onLight : onDark, bg, 4.5));
  return {
    danger: tone([248, 113, 113], [185, 28, 28]),
    success: tone([34, 197, 94], [21, 128, 61]),
    warning: tone([224, 162, 58], [180, 83, 9]),
  };
};

export const themeCssVars = (theme: ThemeColors): CSSProperties => {
  const status = statusColors(theme.background);
  const bg = parseHex(theme.background) ?? parseHex(DEFAULT_BACKGROUND)!;
  return {
    // The browser's own parts (select lists, date and time pickers, scrollbars)
    // follow this, so they are dark on a dark site and light on a light one.
    colorScheme: isLight(bg) ? "light" : "dark",
    "--background": theme.background,
    "--foreground": theme.foreground,
    "--accent": theme.accent,
    "--accent-hover": theme.accentHover,
    "--accent-muted": theme.accentMuted,
    "--accent-text": theme.accentText,
    "--surface": theme.surface,
    "--muted": theme.muted,
    "--on-accent": theme.onAccent,
    "--glow": theme.glow,
    "--danger": status.danger,
    "--success": status.success,
    "--warning": status.warning,
  } as CSSProperties;
};

export const applyCssVars = (vars: CSSProperties) => {
  if (typeof document === "undefined") return;
  const roots = [
    document.documentElement,
    document.getElementById("appearance-root"),
  ].filter((node): node is HTMLElement => node instanceof HTMLElement);
  for (const root of roots) {
    for (const [name, value] of Object.entries(vars)) {
      // Custom properties keep their name; the rest are React's camelCase.
      const property = name.startsWith("--")
        ? name
        : name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
      root.style.setProperty(property, String(value));
    }
  }
};

export const applyThemeToDocument = (theme: ThemeColors) => {
  applyCssVars(themeCssVars(theme));
};

/**
 * Uploads get a new file name each time (versionedAssetName), so the path
 * alone identifies the image and needs no cache-busting query string.
 */
export const siteAssetUrl = (
  assetPath: string | null | undefined,
  supabaseUrl: string,
) => {
  if (!assetPath) return null;
  return `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/${SITE_ASSETS_BUCKET}/${assetPath}`;
};

export const heroPublicUrl = (
  heroPath: string | null | undefined,
  supabaseUrl: string,
) => siteAssetUrl(heroPath, supabaseUrl) ?? DEFAULT_HERO_SRC;

export const promoPublicUrl = (
  promoPath: string | null | undefined,
  supabaseUrl: string,
) => siteAssetUrl(promoPath, supabaseUrl);

export const defaultTheme = deriveTheme();
