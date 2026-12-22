import type { Metadata } from "next";
import { PolicySections } from "@/components/PolicySections";
import { SITE_CONTAINER } from "@/components/site/Section";
import { Wave } from "@/components/site/Wave";
import { BRAND_NAME, MARKETING_SHARE_IMAGE } from "@/lib/marketing";
import {
  marketingPolicy,
  PRIVACY_PATH,
  PRIVACY_TITLE,
  PRIVACY_UPDATED,
} from "@/lib/privacy-policy";

const title = `${PRIVACY_TITLE} | ${BRAND_NAME}`;
const description = `Koje podatke ${BRAND_NAME} prikuplja na ovom sajtu, zašto i koliko dugo ih čuva.`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: PRIVACY_PATH },
  openGraph: {
    title,
    description,
    type: "website",
    locale: "sr_RS",
    url: PRIVACY_PATH,
    siteName: BRAND_NAME,
    images: [MARKETING_SHARE_IMAGE],
  },
};

export default function MarketingPrivacyPage() {
  return (
    <main className="flex-1">
      <div className={`${SITE_CONTAINER} py-12 md:py-20`}>
        <div className="max-w-2xl">
          <h1 className="site-h2 font-display">{PRIVACY_TITLE}</h1>
          <p className="site-body mt-3 mb-10 text-muted">
            Poslednja izmena: {PRIVACY_UPDATED}
          </p>
          <PolicySections
            sections={marketingPolicy({
              name: BRAND_NAME,
              phone: process.env.NEXT_PUBLIC_CONTACT_PHONE,
            })}
            headingClassName="site-h3"
            textClassName="site-body text-foreground/85"
          />
        </div>
      </div>
      <div className="site-tone-plum">
        <Wave />
      </div>
    </main>
  );
}
