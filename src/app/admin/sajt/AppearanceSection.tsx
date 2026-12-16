"use client";

import { useEffect, useState } from "react";
import {
  type SiteAdminData,
  updateSiteTheme,
  uploadHeroImage,
} from "@/app/admin/actions/site";
import { SaveButton } from "@/components/SaveButton";
import { FontSelect } from "@/components/FontSelect";
import {
  APPEARANCE_PRESETS,
  matchingAppearancePreset,
  type AppearancePreset,
  type AppearancePresetId,
} from "@/lib/appearance-presets";
import {
  BODY_FONTS,
  DEFAULT_BODY_FONT,
  DEFAULT_HEADING_FONT,
  HEADING_FONTS,
  applyFontsToDocument,
} from "@/lib/fonts";
import {
  DEFAULT_ACCENT,
  DEFAULT_BACKGROUND,
  DEFAULT_HERO_SRC,
  HERO_IMAGE_SIZE,
  applyThemeToDocument,
  deriveTheme,
  normalizeHex,
} from "@/lib/theme";

type AppearanceInitial = SiteAdminData["appearance"];

export function AppearanceSection({
  initial,
  onMessage,
}: {
  initial?: AppearanceInitial | null;
  onMessage: (message: string) => void;
}) {
  const [background, setBackground] = useState(
    initial?.background ?? DEFAULT_BACKGROUND,
  );
  const [accent, setAccent] = useState(initial?.accent ?? DEFAULT_ACCENT);
  const [heroUrl, setHeroUrl] = useState(initial?.heroUrl ?? DEFAULT_HERO_SRC);
  const [heroFileName, setHeroFileName] = useState("");
  const [editingAppearance, setEditingAppearance] = useState(false);
  const [headingFont, setHeadingFont] = useState(
    initial?.headingFont ?? DEFAULT_HEADING_FONT,
  );
  const [bodyFont, setBodyFont] = useState(
    initial?.bodyFont ?? DEFAULT_BODY_FONT,
  );
  const [selectedPresetId, setSelectedPresetId] =
    useState<AppearancePresetId | null>(
      initial
        ? (matchingAppearancePreset({
            background: initial.background,
            accent: initial.accent,
            headingFont: initial.headingFont,
            bodyFont: initial.bodyFont,
          })?.id ?? null)
        : "zlatni",
    );
  const [pendingHeroPresetId, setPendingHeroPresetId] =
    useState<AppearancePresetId | null>(null);

  useEffect(() => {
    if (!initial) return;
    applyThemeToDocument(initial.theme);
    applyFontsToDocument(initial.headingFont, initial.bodyFont);
  }, [initial]);

  const previewTheme = (nextBackground: string, nextAccent: string) => {
    setBackground(nextBackground);
    setAccent(nextAccent);
    const parsedBackground = normalizeHex(nextBackground);
    const parsedAccent = normalizeHex(nextAccent);
    if (parsedBackground && parsedAccent) {
      applyThemeToDocument(deriveTheme(parsedBackground, parsedAccent));
    }
  };

  const handleSaveTheme = async () => {
    const result = await updateSiteTheme({
      background,
      accent,
      headingFont,
      bodyFont,
      heroPresetId: pendingHeroPresetId ?? undefined,
    });
    if (!result.ok) {
      onMessage(result.error);
      return false;
    }
    window.location.reload();
    return true;
  };

  const applyAppearancePreset = (preset: AppearancePreset) => {
    setSelectedPresetId(preset.id);
    setPendingHeroPresetId(preset.id);
    setBackground(preset.background);
    setAccent(preset.accent);
    setHeadingFont(preset.headingFont);
    setBodyFont(preset.bodyFont);
    setHeroUrl(preset.heroSrc);
    setHeroFileName("");
    applyThemeToDocument(deriveTheme(preset.background, preset.accent));
    applyFontsToDocument(preset.headingFont, preset.bodyFont);
  };

  const handleHeroUpload = async (file: File | undefined) => {
    if (!file) return;
    setHeroFileName(file.name);
    const formData = new FormData();
    formData.append("file", file);
    const result = await uploadHeroImage(formData);
    if (!result.ok) {
      onMessage(result.error);
      return;
    }
    setHeroUrl(result.appearance.heroUrl);
    setSelectedPresetId(null);
    setPendingHeroPresetId(null);
    onMessage("Slika sačuvana.");
  };

  const previewFonts = (nextHeading: string, nextBody: string) => {
    setHeadingFont(nextHeading);
    setBodyFont(nextBody);
    applyFontsToDocument(nextHeading, nextBody);
  };

  return (
    <div id="izgled" className="order-1 scroll-mt-24 lg:scroll-mt-6">
      <div className="rounded-2xl border border-accent-muted/20 bg-background/40 p-4">
        <div
          className={`flex flex-wrap items-center justify-between gap-3 ${editingAppearance ? "mb-3" : ""}`}
        >
          <div className="flex min-w-0 items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={heroUrl}
              alt="Početna slika"
              className="h-12 w-12 shrink-0 rounded-lg border border-accent-muted/30 object-cover"
            />
            <div>
              <h2 className="text-lg font-semibold">Izgled</h2>
              <p className="mt-1 text-sm text-muted">
                Boje, fontovi i početna slika.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setEditingAppearance((open) => !open)}
            className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
          >
            {editingAppearance ? "Zatvori" : "Izmeni"}
          </button>
        </div>

        {editingAppearance ? (
          <div className="grid gap-6 overflow-visible rounded-xl border border-accent-muted/20 bg-background p-4">
            <div className="grid gap-3">
              <p className="text-sm font-medium">Preseti</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {APPEARANCE_PRESETS.map((preset) => {
                  const selected = selectedPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyAppearancePreset(preset)}
                      className={`rounded-2xl border p-2 text-left transition ${
                        selected
                          ? "border-accent"
                          : "border-accent-muted/30 hover:border-accent-muted/60"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={preset.heroSrc}
                        alt=""
                        className="h-20 w-full rounded-lg object-cover sm:h-16"
                      />
                      <span className="mt-1.5 flex items-center justify-center gap-1.5 text-xs">
                        {/* Two presets can share a photo; the colours tell them apart. */}
                        <span
                          aria-hidden
                          className="flex size-4 items-center justify-center rounded-full border border-accent-muted/40"
                          style={{ backgroundColor: preset.background }}
                        >
                          <span
                            className="size-2 rounded-full"
                            style={{ backgroundColor: preset.accent }}
                          />
                        </span>
                        {preset.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="relative z-10 grid gap-4 overflow-visible md:grid-cols-2">
              <FontSelect
                label="Glavni font"
                value={headingFont}
                options={HEADING_FONTS}
                onChange={(next) => previewFonts(next, bodyFont)}
              />
              <FontSelect
                label="Sporedni font"
                value={bodyFont}
                options={BODY_FONTS}
                onChange={(next) => previewFonts(headingFont, next)}
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="grid gap-2 text-sm">
                <span>Pozadina</span>
                <div className="flex gap-2">
                  <input
                    type="color"
                    value={normalizeHex(background) ?? DEFAULT_BACKGROUND}
                    onChange={(event) =>
                      previewTheme(event.target.value, accent)
                    }
                    className="h-11 w-14 cursor-pointer rounded-lg border border-accent-muted/30 bg-background"
                  />
                  <input
                    type="text"
                    value={background}
                    onChange={(event) =>
                      previewTheme(event.target.value, accent)
                    }
                    className="flex-1 rounded-xl border border-accent-muted/30 bg-background p-3"
                  />
                </div>
              </label>
              <label className="grid gap-2 text-sm">
                <span>Akcent</span>
                <div className="flex gap-2">
                  <input
                    type="color"
                    value={normalizeHex(accent) ?? DEFAULT_ACCENT}
                    onChange={(event) =>
                      previewTheme(background, event.target.value)
                    }
                    className="h-11 w-14 cursor-pointer rounded-lg border border-accent-muted/30 bg-background"
                  />
                  <input
                    type="text"
                    value={accent}
                    onChange={(event) =>
                      previewTheme(background, event.target.value)
                    }
                    className="flex-1 rounded-xl border border-accent-muted/30 bg-background p-3"
                  />
                </div>
              </label>
            </div>
            <div>
              <p className="mb-2 text-sm">Početna slika</p>
              <div className="flex flex-wrap items-start gap-3">
                <div className="shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={heroUrl}
                    alt="Početna slika"
                    className="h-12 w-12 rounded-lg border border-accent-muted/30 object-cover"
                  />
                  <p className="mt-1 text-center text-[11px] leading-none text-muted">
                    {HERO_IMAGE_SIZE}
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center justify-center rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-on-accent transition hover:bg-accent-hover">
                  Izaberite sliku
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/svg+xml"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      void handleHeroUpload(file);
                      event.target.value = "";
                    }}
                    className="sr-only"
                  />
                </label>
              </div>
              <p className="mt-2 text-xs text-muted">
                Upload slike se čuva odmah. Fontove, boje i preset sačuvajte
                dugmetom ispod.
              </p>
              {heroFileName ? (
                <p className="mt-2 text-sm text-muted">{heroFileName}</p>
              ) : null}
            </div>
            <SaveButton
              onClick={() => handleSaveTheme()}
              className="rounded-full bg-accent px-6 py-3 font-medium text-on-accent transition hover:bg-accent-hover"
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
