import { SITE_CONTAINER } from "@/components/site/Section";
import { Wave } from "@/components/site/Wave";
import { QuickContact } from "@/components/site/QuickContact";
import { SiteButton } from "@/components/site/SiteButton";
import { MARKETING_CTA_EVENT, MARKETING_FINAL_CTA, MARKETING_HERO } from "@/lib/marketing";

/** The closing call of the home page, on the dark band that runs into the footer. */
export function SiteFinalCta() {
  return (
    <section aria-labelledby="final-cta-title" className="site-tone-plum">
      <Wave />
      <div className="site-band site-on-dark text-background">
        <div className={`${SITE_CONTAINER} pb-20 pt-12 text-center md:pb-28 md:pt-16`}>
          <h2 id="final-cta-title" className="site-h2 site-rise mx-auto max-w-2xl">
            {MARKETING_FINAL_CTA.title}
          </h2>
          <p className="site-lead mx-auto mt-5 max-w-xl text-background/80">
            {MARKETING_FINAL_CTA.lead}
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <SiteButton href="/kontakt" size="lg" arrow event={MARKETING_CTA_EVENT} where="kraj stranice">
              {MARKETING_HERO.primaryCta}
            </SiteButton>
            <SiteButton href="#demo" size="lg" variant="onDark">
              {MARKETING_HERO.secondaryCta}
            </SiteButton>
          </div>
          <QuickContact where="kraj stranice" onDark className="mt-10" />
        </div>
      </div>
    </section>
  );
}
