"use client";

import { useState } from "react";
import { CheckIcon } from "@/components/site/CheckIcon";
import { Section, SectionHeading } from "@/components/site/Section";
import { SiteButton } from "@/components/site/SiteButton";
import { MARKETING_CTA_EVENT, MARKETING_HERO, MARKETING_PRICING } from "@/lib/marketing";
import {
  OFFER_DOMAIN_NOTE,
  OFFER_MONTHLY_PRICE,
  OFFER_SETUP_PRICE,
  OFFER_YEARLY_PRICE,
} from "@/lib/offer";

const euros = (price: string) => Number.parseInt(price, 10);
const FIRST_YEAR_MONTHLY = euros(OFFER_MONTHLY_PRICE) * 12 + euros(OFFER_SETUP_PRICE);
const FIRST_YEAR_YEARLY = euros(OFFER_YEARLY_PRICE);
const SAVING = FIRST_YEAR_MONTHLY - FIRST_YEAR_YEARLY;

const toggleButton = (active: boolean) =>
  `site-focus flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-base font-semibold transition-colors ${
    active ? "bg-foreground text-background" : "text-foreground hover:bg-foreground/[0.06]"
  }`;

/** One plan, paid monthly or a year ahead, with what the first year costs either way. */
export function PricingSection() {
  const [yearly, setYearly] = useState(false);

  return (
    <Section id="cene">
      <SectionHeading
        eyebrow={MARKETING_PRICING.eyebrow}
        title={MARKETING_PRICING.title}
        lead={MARKETING_PRICING.lead}
      />

      <div
        role="group"
        aria-label="Način plaćanja"
        className="mt-10 inline-grid grid-cols-2 gap-1 rounded-full border border-accent-muted/50 bg-on-accent p-1"
      >
        <button
          type="button"
          aria-pressed={!yearly}
          onClick={() => setYearly(false)}
          className={toggleButton(!yearly)}
        >
          {MARKETING_PRICING.monthlyLabel}
        </button>
        <button
          type="button"
          aria-pressed={yearly}
          onClick={() => setYearly(true)}
          className={toggleButton(yearly)}
        >
          {MARKETING_PRICING.yearlyLabel}
          <span
            className={`rounded-full px-2 py-0.5 text-sm font-semibold ${
              yearly ? "bg-background/20" : "bg-glow"
            }`}
          >
            −{SAVING} €
          </span>
        </button>
      </div>

      <div className="site-panel mt-6 grid overflow-hidden lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="site-on-dark flex flex-col bg-surface p-7 text-background md:p-10">
          <p
            key={yearly ? "y-price" : "m-price"}
            aria-live="polite"
            className="site-swap flex items-baseline gap-2"
          >
            <span className="font-display text-6xl font-semibold leading-none">
              {yearly ? OFFER_YEARLY_PRICE : OFFER_MONTHLY_PRICE}
            </span>
            <span className="text-lg text-background/80">{yearly ? "godišnje" : "mesečno"}</span>
          </p>
          <p key={yearly ? "y-setup" : "m-setup"} className="site-swap site-body mt-4">
            {yearly ? (
              <>
                Izrada sajta je gratis{" "}
                <span className="text-background/65 line-through">{OFFER_SETUP_PRICE}</span>
              </>
            ) : (
              <>+ {OFFER_SETUP_PRICE} izrada sajta, jednom</>
            )}
          </p>
          <p
            key={yearly ? "y-year" : "m-year"}
            className="site-swap site-body mt-6 rounded-2xl bg-background/10 px-4 py-3"
          >
            Prva godina:{" "}
            <strong className="font-semibold">
              {yearly ? FIRST_YEAR_YEARLY : FIRST_YEAR_MONTHLY} €
            </strong>
            {yearly ? (
              <span className="text-background/75"> umesto {FIRST_YEAR_MONTHLY} €</span>
            ) : null}
          </p>
          <div className="mt-8 lg:mt-auto lg:pt-10">
            <SiteButton
              href="/kontakt"
              size="lg"
              arrow
              className="w-full sm:w-auto"
              event={MARKETING_CTA_EVENT}
              where={yearly ? "cene, godišnje" : "cene, mesečno"}
            >
              {MARKETING_HERO.primaryCta}
            </SiteButton>
            <p className="mt-4 text-base text-background/80">{MARKETING_PRICING.refund}</p>
          </div>
        </div>

        <div className="p-7 md:p-10">
          <h3 className="site-eyebrow text-muted">{MARKETING_PRICING.includedTitle}</h3>
          <ul className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {MARKETING_PRICING.included.map((item) => (
              <li key={item.title} className="flex gap-3">
                <CheckIcon className="mt-0.5 h-5 w-5 text-accent" />
                <span>
                  <span className="block text-[1.0625rem] font-semibold">{item.title}</span>
                  <span className="mt-0.5 block text-base text-foreground/85">{item.body}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-8 border-t border-accent-muted/35 pt-5 text-base text-muted">
            {OFFER_DOMAIN_NOTE}
          </p>
        </div>
      </div>
    </Section>
  );
}
