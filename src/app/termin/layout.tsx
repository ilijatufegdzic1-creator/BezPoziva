import type { Metadata } from "next";
import { fetchPublicSiteAppearance } from "@/lib/site-appearance";

export async function generateMetadata(): Promise<Metadata> {
  const { salonName } = await fetchPublicSiteAppearance();
  const name = salonName || "Salon";
  const title = `Vaš termin | ${name}`;
  const description = `Vaš termin u salonu ${name}`;
  return {
    title: { default: title, template: `%s | ${name}` },
    description,
    applicationName: name,
    openGraph: { title, description, siteName: name, locale: "sr_RS" },
    twitter: { card: "summary_large_image", title, description },
    robots: { index: false, follow: false },
  };
}

export default function TerminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
