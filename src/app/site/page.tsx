import { CompareSection } from "@/components/site/CompareSection";
import { DemoSection } from "@/components/site/DemoSection";
import { FaqSection } from "@/components/site/FaqSection";
import { FeaturesSection } from "@/components/site/FeaturesSection";
import { HeroSection } from "@/components/site/HeroSection";
import { PricingSection } from "@/components/site/PricingSection";
import { SiteFinalCta } from "@/components/site/SiteFinalCta";
import { StepsSection } from "@/components/site/StepsSection";

export default function SiteHomePage() {
  return (
    <main>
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
