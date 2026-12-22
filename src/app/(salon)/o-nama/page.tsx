import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AboutPageView } from "@/components/AboutPageView";
import { SalonLoadError } from "@/components/SalonLoadError";
import { fetchPublicAboutPage } from "@/lib/about-page-data";
import { loadPageData } from "@/lib/load-page-data";
import { fetchSalonOptions } from "@/lib/salon-options-data";
import { getPublicWorkspaceId } from "@/lib/workspace";

export const metadata: Metadata = { title: "O nama" };

export default async function AboutPage() {
  const { data, error } = await loadPageData(fetchPublicAboutPage);
  if (!data) return <SalonLoadError message={error} />;
  if (!data.aboutVisible) redirect("/");
  // The page stands without it, so a failed read only leaves the link out.
  const instagramUrl = await getPublicWorkspaceId()
    .then(fetchSalonOptions)
    .then((options) => options.links.instagramUrl)
    .catch(() => "");
  return <AboutPageView data={data} instagramUrl={instagramUrl} />;
}
