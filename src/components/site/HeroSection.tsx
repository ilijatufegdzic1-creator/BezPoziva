import { CheckIcon } from "@/components/site/CheckIcon";
import { HeroExplainer } from "@/components/site/HeroExplainer";
import { IndustryIcon } from "@/components/site/IndustryIcon";
import { SITE_CONTAINER } from "@/components/site/Section";
import { SiteButton } from "@/components/site/SiteButton";
import {
  MARKETING_HERO,
  MARKETING_INDUSTRIES,
  MARKETING_INDUSTRIES_TITLE,
} from "@/lib/marketing";

export function HeroSection() {
  return (
    <section className="overflow-x-clip">
      <div
        className={`${SITE_CONTAINER} grid items-center gap-12 pb-14 pt-10 md:pt-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-8 lg:pb-20 lg:pt-16`}
      >
        <div>
          <p className="site-eyebrow text-muted">{MARKETING_HERO.eyebrow}</p>
          <h1 className="site-h1 mt-4">
            {MARKETING_HERO.titleStart}{" "}
            <span className="site-mark">{MARKETING_HERO.titleMark}</span>
          </h1>
          <p className="site-lead mt-5 max-w-xl text-foreground/85">{MARKETING_HERO.lead}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <SiteButton href="/kontakt" size="lg" arrow>
              {MARKETING_HERO.primaryCta}
            </SiteButton>
            <SiteButton href="#demo" size="lg" variant="secondary">
              {MARKETING_HERO.secondaryCta}
            </SiteButton>
          </div>
          <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-base text-foreground/85">
            {MARKETING_HERO.assurances.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <CheckIcon className="h-5 w-5 text-foreground" />
                {item}
              </li>
            ))}
          </ul>
        </div>
        <HeroExplainer />
      </div>

      <div className={`${SITE_CONTAINER} pb-16 md:pb-20`}>
        <div className="border-t border-accent-muted/30 pt-10">
          <h2 className="site-eyebrow text-center text-muted">{MARKETING_INDUSTRIES_TITLE}</h2>
          <ul className="mt-7 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-6">
            {MARKETING_INDUSTRIES.map((item) => (
              <li key={item.id} className="flex flex-col items-center gap-3 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-on-accent text-foreground ring-1 ring-accent-muted/35">
                  <IndustryIcon id={item.id} />
                </span>
                <span className="text-base font-medium leading-snug">{item.title}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
