import type { Metadata, Viewport } from "next";
import { redirect } from "next/navigation";
import { preloadSalonFonts } from "@/app/site-fonts";
import { RootTheme, themeColorFor } from "@/components/RootTheme";
import { fetchPublicSiteAppearance } from "@/lib/site-appearance";
import { fontCssVars } from "@/lib/fonts";
import { getAppOrigin } from "@/lib/manage-token";
import { MARKETING_SITE_URL } from "@/lib/marketing";
import { getSiteWorkspace, isStraySalonHost } from "@/lib/tenant";
import { themeCssVars } from "@/lib/theme";

export async function generateMetadata(): Promise<Metadata> {
  const [{ salonName }, origin, site] = await Promise.all([
    fetchPublicSiteAppearance(),
    getAppOrigin(),
    getSiteWorkspace(),
  ]);
  const name = salonName || "Salon Demo";
  const description = `Online zakazivanje za ${name}`;
  return {
    // Every salon lives on its own host, so links and share images are
    // built from the host of this request.
    metadataBase: new URL(origin),
    title: { default: name, template: `%s | ${name}` },
    description,
    applicationName: name,
    openGraph: {
      title: name,
      description,
      type: "website",
      locale: "sr_RS",
      siteName: name,
    },
    twitter: { card: "summary_large_image", title: name, description },
    ...(site.status === "ended"
      ? { robots: { index: false, follow: false } }
      : {}),
  };
}

export async function generateViewport(): Promise<Viewport> {
  const { theme } = await fetchPublicSiteAppearance();
  return { themeColor: themeColorFor(theme) };
}

export default async function SalonLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const site = await getSiteWorkspace();
  // A mistyped address under our domain belongs to no salon.
  if (isStraySalonHost(site)) redirect(MARKETING_SITE_URL);

  const appearance = await fetchPublicSiteAppearance();
  preloadSalonFonts(appearance.headingFont, appearance.bodyFont);

  return (
    <div
      id="appearance-root"
      className="flex min-h-full flex-1 flex-col"
      data-hero-url={appearance.heroUrl}
      style={{
        ...themeCssVars(appearance.theme),
        ...fontCssVars(appearance.headingFont, appearance.bodyFont),
      }}
    >
      <RootTheme theme={appearance.theme} />
      {site.status === "ended" ? (
        <main className="flex min-h-dvh flex-col items-center justify-center bg-background px-6 text-center text-foreground">
          <h1 className="font-display text-4xl font-semibold">
            {appearance.salonName || "Salon"}
          </h1>
          <p className="mt-4 max-w-sm text-muted">
            Ovaj sajt trenutno nije aktivan.
          </p>
        </main>
      ) : (
        children
      )}
    </div>
  );
}
