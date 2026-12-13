"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowIcon } from "@/components/site/ArrowIcon";
import { Reveal } from "@/components/site/Reveal";

export function SiteFinalCta() {
  const pathname = usePathname();
  const prefix = pathname.startsWith("/site") ? "/site" : "";

  return (
    <section aria-labelledby="final-cta-title" className="mt-12 md:mt-16">
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 80"
        preserveAspectRatio="none"
        className="block h-12 w-full text-surface md:h-20"
      >
        <path
          fill="currentColor"
          d="M0 48 C180 12 360 8 540 30 C720 52 900 76 1080 58 C1260 40 1350 22 1440 26 L1440 80 L0 80 Z"
        />
      </svg>
      <div className="-mt-px bg-surface text-background">
        <Reveal className="mx-auto max-w-3xl px-5 pb-20 pt-10 text-center md:pb-24 md:pt-12">
          <h2
            id="final-cta-title"
            className="font-display text-3xl font-bold leading-tight text-accent md:text-5xl"
          >
            Spremni da Vaši klijenti zakazuju sami?
          </h2>
          <Link
            href={`${prefix}/kontakt`}
            className="site-btn group mt-8 inline-flex items-center gap-1.5 rounded-full bg-accent px-7 py-3.5 text-base font-medium text-on-accent transition hover:bg-accent-hover"
          >
            Zatraži sajt
            <ArrowIcon />
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
