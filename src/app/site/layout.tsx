import type { Metadata } from "next";
import "./site.css";
import type { CSSProperties } from "react";
import { marketingBody, marketingHeading } from "@/app/site/marketing-fonts";
import { SiteAnalytics } from "@/components/site/SiteAnalytics";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteNav } from "@/components/site/SiteNav";
import {
  BRAND_NAME,
  MARKETING_META_DESCRIPTION,
  MARKETING_META_TITLE,
  MARKETING_SHARE_IMAGE,
  MARKETING_SITE_URL,
  marketingTheme,
} from "@/lib/marketing";
import { themeCssVars } from "@/lib/theme";

const siteDescription = MARKETING_META_DESCRIPTION;

const shareHeadline = MARKETING_META_TITLE;

export const metadata: Metadata = {
  metadataBase: new URL(MARKETING_SITE_URL),
  title: shareHeadline,
  description: siteDescription,
  applicationName: BRAND_NAME,
  alternates: { canonical: "/" },
  openGraph: {
    title: shareHeadline,
    description: siteDescription,
    type: "website",
    locale: "sr_RS",
    url: "/",
    siteName: BRAND_NAME,
    images: [MARKETING_SHARE_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: shareHeadline,
    description: siteDescription,
    images: [MARKETING_SHARE_IMAGE],
  },
};

export default function SiteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div
      className={`${marketingHeading.variable} ${marketingBody.variable} site-grain flex min-h-dvh flex-col font-sans text-foreground`}
      style={
        {
          ...themeCssVars(marketingTheme),
          "--font-heading": "var(--font-fraunces)",
          "--font-body": "var(--font-marketing-body)",
        } as CSSProperties
      }
    >
      <SiteNav />
      <div className="flex flex-1 flex-col overflow-x-clip">{children}</div>
      <SiteFooter />
      <SiteAnalytics />
    </div>
  );
}
