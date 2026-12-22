import type { Metadata } from "next";
import Link from "next/link";
import { PolicySections } from "@/components/PolicySections";
import { SalonLoadError } from "@/components/SalonLoadError";
import { loadPageData } from "@/lib/load-page-data";
import { fetchPolicyContact } from "@/lib/privacy-contact";
import {
  demoPolicy,
  PRIVACY_TITLE,
  PRIVACY_UPDATED,
  salonPolicy,
} from "@/lib/privacy-policy";
import { getSiteWorkspace } from "@/lib/tenant";

export const metadata: Metadata = { title: PRIVACY_TITLE };

const loadSections = async () => {
  const site = await getSiteWorkspace();
  // The demo salons' own phone and address are made up; ours is given.
  return site.kind === "client"
    ? salonPolicy(await fetchPolicyContact(site.id))
    : demoPolicy({
        name: "",
        phone: process.env.NEXT_PUBLIC_CONTACT_PHONE,
      });
};

export default async function PrivacyPage() {
  const { data, error } = await loadPageData(loadSections);
  if (!data) return <SalonLoadError message={error} />;
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <main className="mx-auto w-full max-w-2xl px-6 py-8 lg:py-12">
        <Link
          href="/"
          className="inline-block rounded-full border border-accent-muted/40 px-3 py-1.5 text-sm text-muted transition hover:border-accent hover:text-accent-text"
        >
          ← Početna
        </Link>
        <h1 className="mt-6 font-display text-3xl font-semibold tracking-wide">
          {PRIVACY_TITLE}
        </h1>
        <p className="mt-2 mb-8 text-sm text-muted">
          Poslednja izmena: {PRIVACY_UPDATED}
        </p>
        <PolicySections
          sections={data}
          headingClassName="font-display text-xl font-semibold"
          textClassName="text-sm leading-relaxed text-muted [overflow-wrap:anywhere] lg:text-base"
        />
      </main>
    </div>
  );
}
