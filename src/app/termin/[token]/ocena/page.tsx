import type { Metadata, Viewport } from "next";
import { cache } from "react";
import { preloadSalonFonts } from "@/app/site-fonts";
import { RootTheme, themeColorFor } from "@/components/RootTheme";
import { loadReviewView } from "@/lib/appointment-review";
import { fontCssVars } from "@/lib/fonts";
import {
  appearanceFromRow,
  fetchSiteAppearanceByWorkspace,
} from "@/lib/site-appearance";
import { themeCssVars } from "@/lib/theme";
import { ReviewPage } from "./review-page";

type PageProps = {
  params: Promise<{ token: string }>;
};

export const metadata: Metadata = {
  title: "Ocenite uslugu",
  robots: { index: false, follow: false },
};

/** The appointment to rate and its salon's look, in one lookup per request. */
const loadPage = cache(async (token: string) => {
  try {
    const result = await loadReviewView(token);
    const appearance = result.ok
      ? await fetchSiteAppearanceByWorkspace(result.workspaceId)
      : appearanceFromRow(null);
    return { result, appearance };
  } catch (error) {
    console.error("[ocena] load", error);
    return {
      result: { ok: false as const, error: "Greška pri učitavanju." },
      appearance: appearanceFromRow(null),
    };
  }
});

export async function generateViewport({
  params,
}: PageProps): Promise<Viewport> {
  const { token } = await params;
  const { appearance } = await loadPage(token);
  return { themeColor: themeColorFor(appearance.theme) };
}

export default async function ReviewTerminPage({ params }: PageProps) {
  const { token } = await params;
  const { result, appearance } = await loadPage(token);
  preloadSalonFonts(appearance.headingFont, appearance.bodyFont);

  return (
    <div
      id="appearance-root"
      className="flex min-h-full flex-1 flex-col bg-[radial-gradient(circle_at_top_right,var(--glow)_0%,var(--background)_45%)]"
      style={{
        ...themeCssVars(appearance.theme),
        ...fontCssVars(appearance.headingFont, appearance.bodyFont),
      }}
    >
      <RootTheme theme={appearance.theme} />
      <ReviewPage
        token={token}
        initial={result.ok ? result.review : null}
        initialError={result.ok ? "" : result.error}
      />
    </div>
  );
}
