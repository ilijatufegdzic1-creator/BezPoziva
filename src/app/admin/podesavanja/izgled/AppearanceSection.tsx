"use client";

import Image from "next/image";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  type SiteAdminData,
  updateSiteTheme,
  uploadHeroImage,
} from "@/app/admin/actions/site";
import { SaveButton } from "@/components/SaveButton";
import {
  UnsavedBar,
  unsavedBarGhostButton,
  unsavedBarPrimaryButton,
} from "@/components/UnsavedBar";
import {
  APPEARANCE_PRESETS,
  matchingAppearancePreset,
  type AppearancePreset,
  type AppearancePresetId,
} from "@/lib/appearance-presets";
import {
  FONT_PAIRS,
  applyFontsToDocument,
  fontCssVars,
  fontFamilyVar,
  fontLabel,
  matchingFontPair,
  type FontPair,
} from "@/lib/fonts";
import {
  DEFAULT_ACCENT,
  DEFAULT_BACKGROUND,
  HERO_IMAGE_SIZE,
  HERO_MIME_TYPES,
  MAX_HERO_BYTES,
  applyThemeToDocument,
  deriveTheme,
  normalizeHex,
  themeCssVars,
} from "@/lib/theme";

type AppearanceInitial = SiteAdminData["appearance"];

const sameColor = (a: string, b: string) =>
  (normalizeHex(a) ?? a.trim().toLowerCase()) ===
  (normalizeHex(b) ?? b.trim().toLowerCase());

const uniqueColors = (pick: (preset: AppearancePreset) => string) =>
  APPEARANCE_PRESETS.map((preset) => ({
    color: pick(preset),
    label: preset.label,
  })).filter(
    (item, index, list) =>
      list.findIndex((other) => other.color === item.color) === index,
  );

const BACKGROUND_SWATCHES = uniqueColors((preset) => preset.background);
const ACCENT_SWATCHES = uniqueColors((preset) => preset.accent);

// Six cards across from md up, three below; the photo is a bit narrower.
const PREVIEW_PHOTO_SIZES = "(min-width: 768px) 160px, 30vw";

const isUnoptimizedSrc = (src: string) =>
  src.startsWith("blob:") ||
  src.startsWith("data:") ||
  /\.svg(?:$|\?)/i.test(src);

const cardClass = (selected: boolean) =>
  `relative rounded-2xl border text-left transition ${
    selected
      ? "border-accent ring-1 ring-accent"
      : "border-accent-muted/30 hover:border-accent-muted/60"
  }`;

function SelectedMark() {
  return (
    <span
      aria-hidden
      className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-accent text-on-accent"
    >
      <svg viewBox="0 0 16 16" fill="none" className="size-3">
        <path
          d="M3 8.5 6.5 12 13 4.5"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/** The salon's home page in a preset's colours, fonts and photo, in small. */
function StylePreview({
  preset,
  salonName,
}: {
  preset: AppearancePreset;
  salonName: string;
}) {
  const style = useMemo(
    () =>
      ({
        ...themeCssVars(deriveTheme(preset.background, preset.accent)),
        ...fontCssVars(preset.headingFont, preset.bodyFont),
        // Sizes inside are in cqw, so the page keeps its proportions at any width.
        containerType: "inline-size",
      }) as CSSProperties,
    [preset],
  );

  return (
    <span
      aria-hidden
      style={style}
      className="block overflow-hidden rounded-xl border border-accent-muted/25"
    >
      <span className="flex aspect-[9/16] flex-col items-center bg-[radial-gradient(circle_at_top,var(--glow)_0%,var(--background)_50%)] px-[7cqw] pb-[6cqw] pt-[9cqw] text-foreground">
        <span className="font-display max-w-full truncate text-[11cqw] font-semibold leading-tight">
          {salonName}
        </span>
        <span className="relative my-[6cqw] block w-full flex-1 overflow-hidden rounded-[7cqw] border border-accent-muted/25 bg-surface">
          {/* The card is small, so it asks for a small copy of the photo. */}
          <Image
            src={preset.heroSrc}
            alt=""
            fill
            sizes={PREVIEW_PHOTO_SIZES}
            quality={70}
            // The cards open the page, so the photos must not wait to be scrolled to.
            loading="eager"
            className="object-cover"
          />
          <span className="absolute inset-0 bg-gradient-to-t from-background/80 via-transparent to-transparent" />
        </span>
        <span className="font-display grid w-full grid-cols-2 gap-[2.5cqw] text-[5.2cqw] font-medium">
          <span className="rounded-full border border-accent-muted/40 py-[4cqw] text-center">
            O nama
          </span>
          <span className="rounded-full bg-accent py-[4cqw] text-center text-on-accent">
            Rezerviši
          </span>
        </span>
      </span>
    </span>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-accent-muted/20 bg-background p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="text-base font-semibold">{title}</h2>
        {hint ? <p className="text-xs text-muted">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

function ColorField({
  label,
  hint,
  value,
  fallback,
  swatches,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string;
  fallback: string;
  swatches: { color: string; label: string }[];
  onChange: (next: string) => void;
}) {
  return (
    <div className="grid gap-2 text-sm">
      <p>
        {label}
        {hint ? <span className="text-muted"> {hint}</span> : null}
      </p>
      <div className="flex flex-wrap gap-2">
        {swatches.map((swatch) => {
          const selected = sameColor(swatch.color, value);
          return (
            <button
              key={swatch.color}
              type="button"
              aria-label={`${label}: ${swatch.label}`}
              aria-pressed={selected}
              title={swatch.label}
              onClick={() => onChange(swatch.color)}
              className={`size-9 rounded-full border transition ${
                selected
                  ? "border-accent ring-2 ring-accent ring-offset-2 ring-offset-background"
                  : "border-foreground/25 hover:border-foreground/60"
              }`}
              style={{ backgroundColor: swatch.color }}
            />
          );
        })}
      </div>
      <div className="flex gap-2">
        <input
          type="color"
          aria-label={`${label}: svoja boja`}
          value={normalizeHex(value) ?? fallback}
          onChange={(event) => onChange(event.target.value)}
          className="h-11 w-14 cursor-pointer rounded-lg border border-accent-muted/30 bg-background"
        />
        <input
          type="text"
          aria-label={`${label}: hex kod`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="min-w-0 flex-1 rounded-xl border border-accent-muted/30 bg-background p-3"
        />
      </div>
    </div>
  );
}

function FontPairCard({
  label,
  headingFont,
  bodyFont,
  salonName,
  selected,
  onClick,
}: {
  label: string;
  headingFont: string;
  bodyFont: string;
  salonName: string;
  selected: boolean;
  onClick?: () => void;
}) {
  const fonts =
    headingFont === bodyFont
      ? fontLabel(headingFont)
      : `${fontLabel(headingFont)} + ${fontLabel(bodyFont)}`;
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`${cardClass(selected)} min-w-0 px-3 py-2.5`}
    >
      <span
        className="block truncate text-lg font-semibold leading-tight"
        style={{ fontFamily: fontFamilyVar(headingFont) }}
      >
        {salonName}
      </span>
      <span
        className="mt-0.5 block truncate text-xs text-muted"
        style={{ fontFamily: fontFamilyVar(bodyFont) }}
      >
        Zakažite termin
      </span>
      <span className="mt-2 block text-sm font-medium">{label}</span>
      <span className="block text-[11px] leading-snug text-muted">{fonts}</span>
      {selected ? <SelectedMark /> : null}
    </button>
  );
}

export function AppearanceSection({ initial }: { initial: AppearanceInitial }) {
  const [background, setBackground] = useState(initial.background);
  const [accent, setAccent] = useState(initial.accent);
  const [headingFont, setHeadingFont] = useState(initial.headingFont);
  const [bodyFont, setBodyFont] = useState(initial.bodyFont);
  const [heroUrl, setHeroUrl] = useState(initial.heroUrl);
  // Neither is saved until the bar's button: a preset's own photo, or a file.
  const [pendingHeroPresetId, setPendingHeroPresetId] =
    useState<AppearancePresetId | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const objectUrlRef = useRef<string | null>(null);

  const salonName = initial.salonName.trim() || "Vaš salon";

  const releaseObjectUrl = () => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = null;
  };

  useEffect(() => {
    applyThemeToDocument(initial.theme);
    applyFontsToDocument(initial.headingFont, initial.bodyFont);
    // Leaving with a look tried out but not saved puts the admin back as it was.
    return () => {
      applyThemeToDocument(initial.theme);
      applyFontsToDocument(initial.headingFont, initial.bodyFont);
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, [initial]);

  const savedPreset = matchingAppearancePreset(initial);
  const selectedPreset = matchingAppearancePreset({
    background: normalizeHex(background) ?? background,
    accent: normalizeHex(accent) ?? accent,
    headingFont,
    bodyFont,
  });
  const selectedPair = matchingFontPair(headingFont, bodyFont);

  const dirty =
    !sameColor(background, initial.background) ||
    !sameColor(accent, initial.accent) ||
    headingFont !== initial.headingFont ||
    bodyFont !== initial.bodyFont ||
    pendingHeroPresetId !== null ||
    pendingFile !== null;

  const previewTheme = (nextBackground: string, nextAccent: string) => {
    setBackground(nextBackground);
    setAccent(nextAccent);
    const parsedBackground = normalizeHex(nextBackground);
    const parsedAccent = normalizeHex(nextAccent);
    if (parsedBackground && parsedAccent) {
      applyThemeToDocument(deriveTheme(parsedBackground, parsedAccent));
    }
  };

  const previewFonts = (nextHeading: string, nextBody: string) => {
    setHeadingFont(nextHeading);
    setBodyFont(nextBody);
    applyFontsToDocument(nextHeading, nextBody);
  };

  const discard = () => {
    releaseObjectUrl();
    setBackground(initial.background);
    setAccent(initial.accent);
    setHeadingFont(initial.headingFont);
    setBodyFont(initial.bodyFont);
    setHeroUrl(initial.heroUrl);
    setPendingHeroPresetId(null);
    setPendingFile(null);
    setError("");
    applyThemeToDocument(initial.theme);
    applyFontsToDocument(initial.headingFont, initial.bodyFont);
  };

  const applyPreset = (preset: AppearancePreset) => {
    // Back to the saved style is the same as dropping what was tried out.
    if (savedPreset?.id === preset.id) {
      discard();
      return;
    }
    releaseObjectUrl();
    setPendingFile(null);
    setPendingHeroPresetId(preset.id);
    setHeroUrl(preset.heroSrc);
    setError("");
    previewTheme(preset.background, preset.accent);
    previewFonts(preset.headingFont, preset.bodyFont);
  };

  const applyPair = (pair: FontPair) => {
    previewFonts(pair.headingFont, pair.bodyFont);
  };

  const chooseFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_HERO_BYTES) {
      setError("Slika može imati najviše 2 MB.");
      return;
    }
    if (!HERO_MIME_TYPES.includes(file.type as (typeof HERO_MIME_TYPES)[number])) {
      setError("Dozvoljeni formati: JPG, PNG, WEBP, SVG.");
      return;
    }
    releaseObjectUrl();
    objectUrlRef.current = URL.createObjectURL(file);
    setHeroUrl(objectUrlRef.current);
    setPendingFile(file);
    setPendingHeroPresetId(null);
    setError("");
  };

  const save = async () => {
    setError("");
    if (pendingFile) {
      const formData = new FormData();
      formData.append("file", pendingFile);
      const uploaded = await uploadHeroImage(formData);
      if (!uploaded.ok) {
        setError(uploaded.error);
        return false;
      }
      // The photo is in; a failure below must not send it a second time.
      releaseObjectUrl();
      setPendingFile(null);
      setHeroUrl(uploaded.appearance.heroUrl);
    }
    const result = await updateSiteTheme({
      background,
      accent,
      headingFont,
      bodyFont,
      heroPresetId: pendingHeroPresetId ?? undefined,
    });
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    window.location.reload();
    return true;
  };

  const pendingPreset =
    pendingHeroPresetId && selectedPreset?.id === pendingHeroPresetId
      ? selectedPreset
      : null;

  return (
    <div id="izgled" className="grid scroll-mt-24 gap-4 lg:scroll-mt-6">
      <div className="grid grid-cols-3 gap-2 md:grid-cols-6 md:gap-3">
        {APPEARANCE_PRESETS.map((preset) => {
          const selected = selectedPreset?.id === preset.id;
          const saved = !selected && savedPreset?.id === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={selected}
              onClick={() => applyPreset(preset)}
              className={`${cardClass(selected)} min-w-0 p-1.5 md:p-2`}
            >
              <StylePreview preset={preset} salonName={salonName} />
              <span className="mt-2 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-sm font-medium">
                {preset.label}
                {saved ? (
                  <span className="rounded-full border border-accent-muted/40 px-1.5 text-[10px] font-normal text-muted">
                    Trenutni
                  </span>
                ) : null}
              </span>
              <span className="mt-0.5 hidden text-center text-[11px] text-muted md:block">
                {preset.note}
              </span>
              {selected ? <SelectedMark /> : null}
            </button>
          );
        })}
      </div>

      <Section title="Fontovi" hint="Gotovi parovi: naslov i tekst">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
          {FONT_PAIRS.map((pair) => (
            <FontPairCard
              key={pair.id}
              label={pair.label}
              headingFont={pair.headingFont}
              bodyFont={pair.bodyFont}
              salonName={salonName}
              selected={selectedPair?.id === pair.id}
              onClick={() => applyPair(pair)}
            />
          ))}
          {selectedPair ? null : (
            // A combination from before the pairs stays until another is picked.
            <FontPairCard
              label="Vaša kombinacija"
              headingFont={headingFont}
              bodyFont={bodyFont}
              salonName={salonName}
              selected
            />
          )}
        </div>
      </Section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <Section title="Boje" hint="Tekst se sam prilagođava da ostane čitljiv">
          <div className="grid gap-5 md:grid-cols-2">
            <ColorField
              label="Pozadina"
              value={background}
              fallback={DEFAULT_BACKGROUND}
              swatches={BACKGROUND_SWATCHES}
              onChange={(next) => previewTheme(next, accent)}
            />
            <ColorField
              label="Akcent"
              hint="(dugmad i detalji)"
              value={accent}
              fallback={DEFAULT_ACCENT}
              swatches={ACCENT_SWATCHES}
              onChange={(next) => previewTheme(background, next)}
            />
          </div>
        </Section>

        <Section title="Početna slika" hint={HERO_IMAGE_SIZE}>
          <div className="flex items-start gap-3">
            <span className="relative block h-28 w-[5.25rem] shrink-0 overflow-hidden rounded-lg border border-accent-muted/30">
              <Image
                src={heroUrl}
                alt="Početna slika"
                fill
                sizes="84px"
                quality={70}
                // A photo just picked from the device, or an SVG, is shown as it is.
                unoptimized={isUnoptimizedSrc(heroUrl)}
                className="object-cover"
              />
            </span>
            <div className="grid min-w-0 gap-2">
              <label className="inline-flex cursor-pointer items-center justify-center rounded-full bg-accent px-4 py-2 text-sm font-medium text-on-accent transition hover:bg-accent-hover">
                Izaberite sliku
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/svg+xml"
                  onChange={(event) => {
                    chooseFile(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                  className="sr-only"
                />
              </label>
              <p className="break-words text-xs text-muted">
                {pendingFile
                  ? pendingFile.name
                  : "Uspravna slika, do 2 MB."}
              </p>
            </div>
          </div>
        </Section>
      </div>

      {dirty || error ? (
        <UnsavedBar
          error={error}
          message={
            pendingPreset
              ? `Izabran je stil „${pendingPreset.label}” — još nije sačuvan`
              : "Imate nesačuvane izmene"
          }
        >
          {dirty ? (
            <>
              <button
                type="button"
                onClick={discard}
                className={unsavedBarGhostButton}
              >
                Odbaci
              </button>
              <SaveButton onClick={save} className={unsavedBarPrimaryButton} />
            </>
          ) : null}
        </UnsavedBar>
      ) : null}
    </div>
  );
}
