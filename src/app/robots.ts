import type { MetadataRoute } from "next";
import { getAppOrigin } from "@/lib/manage-token";

export default async function robots(): Promise<MetadataRoute.Robots> {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/teren", "/termin", "/api"],
    },
    sitemap: `${await getAppOrigin()}/sitemap.xml`,
  };
}
