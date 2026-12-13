"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ArrowIcon } from "@/components/site/ArrowIcon";
import { CountUp } from "@/components/site/CountUp";
import {
  OFFER_DOMAIN_NOTE,
  OFFER_MONTHLY_PRICE,
  OFFER_SETUP_ITEMS,
  OFFER_SETUP_PRICE,
  OFFER_SETUP_WAIVED,
  OFFER_SUBSCRIPTION_ITEMS,
  OFFER_YEARLY_FULL,
  OFFER_YEARLY_PRICE,
} from "@/lib/offer";

const Check = () => (
  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-accent text-accent">
    <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" aria-hidden="true">
      <path
        d="M2.5 6.2 5 8.7 9.5 3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </span>
);

export function SitePricing() {
  const [yearly, setYearly] = useState(false);
  const pathname = usePathname();
  const prefix = pathname.startsWith("/site") ? "/site" : "";

  return (
    <div>
      <div className="grid grid-cols-2 items-start gap-2">
        <article
          className={`site-card rounded-2xl border bg-background p-3 sm:p-5 ${
            yearly ? "border-accent" : "border-accent-muted/25"
          }`}
        >
          <p className="text-sm text-foreground">Izrada</p>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
            <span className="font-display text-3xl text-accent">
              <CountUp value={yearly ? OFFER_SETUP_WAIVED : OFFER_SETUP_PRICE} />
            </span>
            {yearly ? (
              <span className="text-sm text-foreground line-through">
                {OFFER_SETUP_PRICE}
              </span>
            ) : null}
          </p>
          <p className="mt-1 text-xs text-foreground">
            {yearly ? "gratis ako platite godinu unapred" : "jednokratno"}
          </p>
        </article>
        <article
          className={`site-card rounded-2xl border bg-background p-3 sm:p-5 ${
            yearly ? "border-accent" : "border-accent-muted/25"
          }`}
        >
          <p className="text-sm text-foreground">Održavanje</p>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
            <span className="font-display text-3xl text-accent">
              <CountUp value={yearly ? OFFER_YEARLY_PRICE : OFFER_MONTHLY_PRICE} />
            </span>
            {yearly ? (
              <span className="text-sm text-foreground line-through">
                {OFFER_YEARLY_FULL}
              </span>
            ) : null}
          </p>
          <p className="mt-1 text-xs text-foreground">
            {yearly ? "godišnje — 2 meseca gratis" : "mesečno"}
          </p>
        </article>
      </div>

      <div
        className="mx-auto mt-4 grid max-w-xs grid-cols-2 rounded-full border border-accent-muted/30 bg-background p-1"
        role="group"
        aria-label="Period održavanja"
      >
        <button
          type="button"
          aria-pressed={!yearly}
          onClick={() => setYearly(false)}
          className={`rounded-full px-3 py-2 text-sm font-medium transition ${
            yearly ? "text-foreground hover:text-accent" : "bg-accent text-on-accent"
          }`}
        >
          Mesečno
        </button>
        <button
          type="button"
          aria-pressed={yearly}
          onClick={() => setYearly(true)}
          className={`rounded-full px-3 py-2 text-sm font-medium transition ${
            yearly ? "bg-accent text-on-accent" : "text-foreground hover:text-accent"
          }`}
        >
          Godišnje
        </button>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <article className="site-card rounded-2xl border border-accent-muted/25 bg-background p-5">
          <p className="text-xs uppercase tracking-wide text-foreground">Jednom</p>
          <ul className="mt-3 space-y-3">
            {OFFER_SETUP_ITEMS.map((item) => (
              <li key={item.title} className="flex gap-2.5">
                <Check />
                <span>
                  <span className="block text-sm font-medium">{item.title}</span>
                  <span className="mt-0.5 block text-sm text-foreground">{item.body}</span>
                </span>
              </li>
            ))}
          </ul>
        </article>
        <article className="site-card rounded-2xl border border-accent-muted/25 bg-background p-5">
          <p className="text-xs uppercase tracking-wide text-foreground">U pretplati</p>
          <ul className="mt-3 space-y-3">
            {OFFER_SUBSCRIPTION_ITEMS.map((item) => (
              <li key={item.title} className="flex gap-2.5">
                <Check />
                <span>
                  <span className="block text-sm font-medium">{item.title}</span>
                  <span className="mt-0.5 block text-sm text-foreground">{item.body}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-accent-muted/20 pt-3 text-xs text-foreground">
            {OFFER_DOMAIN_NOTE}
          </p>
        </article>
      </div>

      <Link
        href={`${prefix}/kontakt`}
        className="site-btn group mx-auto mt-8 flex w-fit items-center gap-1.5 rounded-full bg-accent px-6 py-3 text-sm font-medium text-on-accent transition hover:bg-accent-hover"
      >
        Zatraži sajt
        <ArrowIcon />
      </Link>
    </div>
  );
}
