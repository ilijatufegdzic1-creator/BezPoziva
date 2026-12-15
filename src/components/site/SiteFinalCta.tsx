import { SITE_CONTAINER } from "@/components/site/Section";
import { SiteButton } from "@/components/site/SiteButton";
import { MARKETING_FINAL_CTA, MARKETING_HERO } from "@/lib/marketing";

/** The closing call of the home page, on the dark band that runs into the footer. */
export function SiteFinalCta() {
  return (
    <section aria-labelledby="final-cta-title">
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 80"
        preserveAspectRatio="none"
        className="block h-10 w-full text-surface md:h-16"
      >
        <path
          fill="currentColor"
          d="M0 48 C180 12 360 8 540 30 C720 52 900 76 1080 58 C1260 40 1350 22 1440 26 L1440 80 L0 80 Z"
        />
      </svg>
      <div className="site-on-dark -mt-px bg-surface text-background">
        <div className={`${SITE_CONTAINER} pb-20 pt-12 text-center md:pb-28 md:pt-16`}>
          <h2 id="final-cta-title" className="site-h2 site-rise mx-auto max-w-2xl">
            {MARKETING_FINAL_CTA.title}
          </h2>
          <p className="site-lead mx-auto mt-5 max-w-xl text-background/80">
            {MARKETING_FINAL_CTA.lead}
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <SiteButton href="/kontakt" size="lg" arrow>
              {MARKETING_HERO.primaryCta}
            </SiteButton>
            <SiteButton href="#demo" size="lg" variant="onDark">
              {MARKETING_HERO.secondaryCta}
            </SiteButton>
          </div>
        </div>
      </div>
    </section>
  );
}
