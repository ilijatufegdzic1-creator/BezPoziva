import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { getAppOrigin } from "@/lib/manage-token";
import { isMarketingHost, MARKETING_SITE_URL } from "@/lib/marketing";
import { fetchPublicSiteAppearance } from "@/lib/site-appearance";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (isMarketingHost((await headers()).get("host") ?? "")) {
    const base = MARKETING_SITE_URL.replace(/\/$/, "");
    return [{ url: `${base}/` }, { url: `${base}/kontakt` }];
  }

  const origin = await getAppOrigin();
  const { aboutVisible } = await fetchPublicSiteAppearance();
  return [
    { url: `${origin}/` },
    ...(aboutVisible ? [{ url: `${origin}/o-nama` }] : []),
  ];
}
