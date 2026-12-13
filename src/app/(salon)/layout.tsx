import type { Metadata } from "next";
import { publicFontVariableClass } from "@/app/site-fonts";
import { fetchPublicSiteAppearance } from "@/lib/site-appearance";
import { fontCssVars } from "@/lib/fonts";
import { themeCssVars } from "@/lib/theme";

export async function generateMetadata(): Promise<Metadata> {
  const { salonName } = await fetchPublicSiteAppearance();
  const name = salonName || "Salon Demo";
  const description = `Online zakazivanje za ${name}`;
  return {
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
  };
}

export default async function SalonLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const appearance = await fetchPublicSiteAppearance();

  return (
    <div
      id="appearance-root"
      className={`${publicFontVariableClass(appearance.headingFont, appearance.bodyFont)} flex min-h-full flex-1 flex-col`}
      data-hero-url={appearance.heroUrl}
      style={{
        ...themeCssVars(appearance.theme),
        ...fontCssVars(appearance.headingFont, appearance.bodyFont),
      }}
    >
      {children}
    </div>
  );
}
