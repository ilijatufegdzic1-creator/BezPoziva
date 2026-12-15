import { PhoneFrame } from "@/components/site/DeviceFrame";
import { IndustryIcon } from "@/components/site/IndustryIcon";
import { MessageCard } from "@/components/site/MessageCard";
import { SITE_CONTAINER } from "@/components/site/Section";
import { SiteButton } from "@/components/site/SiteButton";
import {
  MARKETING_HERO,
  MARKETING_INDUSTRIES,
  MARKETING_INDUSTRIES_TITLE,
  MARKETING_SAMPLE_REQUEST,
} from "@/lib/marketing";

export const CheckIcon = ({ className = "h-5 w-5" }: { className?: string }) => (
  <svg viewBox="0 0 20 20" className={`shrink-0 ${className}`} fill="none" aria-hidden="true">
    <circle cx="10" cy="10" r="9" fill="currentColor" opacity="0.14" />
    <path
      d="m6 10.3 2.7 2.7L14 7.5"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-[24rem] pb-8 lg:max-w-[27rem]">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-14 top-14 rounded-[2.5rem] bg-glow"
      />
      <div className="relative flex justify-end pr-5 sm:pr-8">
        <PhoneFrame
          shot="klijent-usluge"
          alt="Klijent bira usluge na sajtu salona: dve izabrane usluge i zbir cene"
          eager
          sizes="(max-width: 48rem) 62vw, 290px"
          className="w-[62%] max-w-[18rem]"
        />
      </div>
      <MessageCard
        channel="telegram"
        title={MARKETING_SAMPLE_REQUEST.title}
        rows={MARKETING_SAMPLE_REQUEST.rows}
        className="absolute bottom-0 left-0 max-w-[15.5rem]"
      />
    </div>
  );
}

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
        <HeroVisual />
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
