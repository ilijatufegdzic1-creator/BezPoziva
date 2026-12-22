import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import SiteLayout from "@/app/site/layout";
import { SalonFrame } from "@/components/SalonFrame";
import { isMarketingHost, MARKETING_SITE_URL } from "@/lib/marketing";
import { fetchPublicSiteAppearance } from "@/lib/site-appearance";
import { getSiteWorkspace, isStraySalonHost } from "@/lib/tenant";

export const metadata: Metadata = {
  title: "Stranica nije pronađena",
  robots: { index: false, follow: false },
};

/** An address no page answers, in the look of the site it was typed on. */
export default async function UnknownAddressLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  if (isMarketingHost((await headers()).get("host") ?? "")) {
    return <SiteLayout>{children}</SiteLayout>;
  }
  if (isStraySalonHost(await getSiteWorkspace())) redirect(MARKETING_SITE_URL);
  return (
    <SalonFrame appearance={await fetchPublicSiteAppearance()}>
      {children}
    </SalonFrame>
  );
}
