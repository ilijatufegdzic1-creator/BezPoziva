import type { Metadata, Viewport } from "next";
import { cache } from "react";
import { themeColorFor } from "@/components/RootTheme";
import { SalonFrame } from "@/components/SalonFrame";
import { loadReviewView } from "@/lib/appointment-review";
import { reportError } from "@/lib/report-error";
import { fetchSalonOptions } from "@/lib/salon-options-data";
import {
  fetchPublicSiteAppearance,
  fetchSiteAppearanceByWorkspace,
} from "@/lib/site-appearance";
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
    if (!result.ok) {
      return {
        result,
        appearance: await fetchPublicSiteAppearance(),
        googleReviewUrl: "",
      };
    }
    const [appearance, googleReviewUrl] = await Promise.all([
      fetchSiteAppearanceByWorkspace(result.workspaceId),
      fetchSalonOptions(result.workspaceId)
        .then((options) => options.links.googleReviewUrl)
        .catch(() => ""),
    ]);
    return { result, appearance, googleReviewUrl };
  } catch (error) {
    reportError("[ocena] load", error);
    return {
      result: { ok: false as const, error: "Greška pri učitavanju." },
      appearance: await fetchPublicSiteAppearance(),
      googleReviewUrl: "",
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
  const { result, appearance, googleReviewUrl } = await loadPage(token);

  return (
    <SalonFrame appearance={appearance}>
      <ReviewPage
        token={token}
        initial={result.ok ? result.review : null}
        initialError={result.ok ? "" : result.error}
        salonName={appearance.salonName}
        salonPhone={appearance.contactPhone}
        googleReviewUrl={googleReviewUrl}
      />
    </SalonFrame>
  );
}
