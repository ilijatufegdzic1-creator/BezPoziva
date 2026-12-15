import type { Metadata } from "next";
import { CheckIcon } from "@/components/site/CheckIcon";
import { SITE_CONTAINER } from "@/components/site/Section";
import { SiteButton } from "@/components/site/SiteButton";
import { Wave } from "@/components/site/Wave";
import { BRAND_NAME, MARKETING_CONTACT, MARKETING_HERO } from "@/lib/marketing";

// Shown after the contact form is sent. Its visits are the count of enquiries
// in analytics, so search engines are kept away from it.
export const metadata: Metadata = {
  title: `Upit je poslat | ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function KontaktHvalaPage() {
  return (
    <main className="flex flex-1 flex-col">
      <div className={`${SITE_CONTAINER} flex-1 py-16 text-center md:py-28`}>
        <CheckIcon className="mx-auto h-14 w-14 text-accent" />
        <h1 className="site-h2 font-display mx-auto mt-6 max-w-xl">{MARKETING_CONTACT.sent}</h1>
        <p className="site-lead mx-auto mt-4 max-w-xl text-foreground/85">
          {MARKETING_CONTACT.sentLead}
        </p>
        <div className="mt-9 flex justify-center">
          <SiteButton href="#demo" size="lg" variant="secondary">
            {MARKETING_HERO.secondaryCta}
          </SiteButton>
        </div>
      </div>
      <div className="site-tone-plum">
        <Wave />
      </div>
    </main>
  );
}
