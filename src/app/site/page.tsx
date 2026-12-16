import { CompareSection } from "@/components/site/CompareSection";
import { DemoSection } from "@/components/site/DemoSection";
import { FaqSection } from "@/components/site/FaqSection";
import { FeaturesSection } from "@/components/site/FeaturesSection";
import { HeroSection } from "@/components/site/HeroSection";
import { PricingSection } from "@/components/site/PricingSection";
import { SiteFinalCta } from "@/components/site/SiteFinalCta";
import { StepsSection } from "@/components/site/StepsSection";
import {
  BRAND_NAME,
  MARKETING_FAQ,
  MARKETING_FOOTER_TAGLINE,
  MARKETING_META_DESCRIPTION,
  MARKETING_SITE_URL,
} from "@/lib/marketing";
import { OFFER_MONTHLY_PRICE, OFFER_YEARLY_PRICE } from "@/lib/offer";

const offer = (name: string, price: string) => ({
  "@type": "Offer",
  name,
  price: Number.parseInt(price, 10),
  priceCurrency: "EUR",
});

// What search engines read: who offers the service, at what price, and the FAQ.
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${MARKETING_SITE_URL}#organization`,
      name: BRAND_NAME,
      url: MARKETING_SITE_URL,
      description: MARKETING_META_DESCRIPTION,
    },
    {
      "@type": "Service",
      name: `${BRAND_NAME}: aplikacija za online zakazivanje termina`,
      serviceType: "Softver za zakazivanje termina za salone",
      description: `${MARKETING_FOOTER_TAGLINE} ${MARKETING_META_DESCRIPTION}`,
      provider: { "@id": `${MARKETING_SITE_URL}#organization` },
      areaServed: "RS",
      offers: [
        offer("Mesečno", OFFER_MONTHLY_PRICE),
        offer("Godišnje", OFFER_YEARLY_PRICE),
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: MARKETING_FAQ.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a },
      })),
    },
  ],
};

export default function SiteHomePage() {
  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <HeroSection />
      <CompareSection />
      <FeaturesSection />
      <DemoSection />
      <StepsSection />
      <PricingSection />
      <FaqSection />
      <SiteFinalCta />
    </main>
  );
}
