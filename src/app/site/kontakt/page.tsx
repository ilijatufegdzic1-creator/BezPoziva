import type { Metadata } from "next";
import { CheckIcon } from "@/components/site/CheckIcon";
import { SITE_CONTAINER } from "@/components/site/Section";
import { Wave } from "@/components/site/Wave";
import { QuickContact } from "@/components/site/QuickContact";
import { SiteContactForm } from "@/components/site/SiteContactForm";
import {
  BRAND_NAME,
  MARKETING_CONTACT,
  MARKETING_HERO,
  MARKETING_SHARE_IMAGE,
} from "@/lib/marketing";

const title = `Kontakt | ${BRAND_NAME}`;
const description =
  "Javite nam se za sajt salona sa online zakazivanjem. Odgovaramo u najkraćem roku.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/kontakt" },
  openGraph: {
    title,
    description,
    type: "website",
    locale: "sr_RS",
    url: "/kontakt",
    siteName: BRAND_NAME,
    images: [MARKETING_SHARE_IMAGE],
  },
};

export default function KontaktPage() {
  return (
    <main className="flex-1">
      <div
        className={`${SITE_CONTAINER} grid gap-x-16 gap-y-8 py-12 md:py-20 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:grid-rows-[auto_1fr]`}
      >
        <div>
          <p className="site-eyebrow text-muted">{MARKETING_CONTACT.eyebrow}</p>
          <h1 className="site-h2 font-display mt-3 max-w-xl">{MARKETING_CONTACT.title}</h1>
          <p className="site-lead mt-4 max-w-xl text-foreground/85">{MARKETING_CONTACT.lead}</p>
          <QuickContact where="kontakt" className="mt-8" />
        </div>

        <div className="site-panel self-start p-6 md:p-8 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <SiteContactForm />
        </div>

        <div className="lg:col-start-1">
          <h2 className="site-h3">{MARKETING_CONTACT.stepsTitle}</h2>
          <ol className="mt-5 space-y-4">
            {MARKETING_CONTACT.steps.map((step, index) => (
              <li key={step} className="site-body flex items-start gap-4">
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-foreground font-display text-lg font-semibold text-background"
                >
                  {index + 1}
                </span>
                <span className="pt-1">{step}</span>
              </li>
            ))}
          </ol>

          <ul className="mt-10 flex flex-wrap gap-x-5 gap-y-2 text-base text-foreground/85">
            {MARKETING_HERO.assurances.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <CheckIcon className="h-5 w-5 text-foreground" />
                {item}
              </li>
            ))}
          </ul>

        </div>
      </div>
      <div className="site-tone-plum">
        <Wave />
      </div>
    </main>
  );
}
