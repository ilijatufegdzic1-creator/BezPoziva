import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AboutPageView } from "@/components/AboutPageView";
import { SalonLoadError } from "@/components/SalonLoadError";
import { fetchPublicAboutPage } from "@/lib/about-page-data";
import { loadPageData } from "@/lib/load-page-data";

export const metadata: Metadata = { title: "O nama" };

export default async function AboutPage() {
  const { data, error } = await loadPageData(fetchPublicAboutPage);
  if (!data) return <SalonLoadError message={error} />;
  if (!data.aboutVisible) redirect("/");
  return <AboutPageView data={data} />;
}
