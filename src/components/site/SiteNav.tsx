"use client";

import { useEffect, useId, useState } from "react";
import { SiteButton } from "@/components/site/SiteButton";
import { SiteLink } from "@/components/site/SiteLink";
import { MARKETING_CTA_EVENT, MARKETING_NAV } from "@/lib/marketing";

export function SiteNav() {
  const [open, setOpen] = useState(false);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-accent-muted/25 bg-background/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-5 sm:px-6 lg:px-8">
        <SiteLink
          href="/"
          onClick={() => setOpen(false)}
          className="site-focus flex min-h-11 shrink-0 items-center rounded-md font-display text-[1.375rem] font-semibold tracking-tight text-foreground"
        >
          Bez<span className="text-accent">Poziva</span>
        </SiteLink>

        <nav
          aria-label="Glavna navigacija"
          className="ml-auto hidden items-center gap-8 text-base font-medium text-foreground md:flex"
        >
          {MARKETING_NAV.map((item) => (
            <SiteLink
              key={item.href}
              href={item.href}
              className="site-focus rounded-md py-2 transition-colors hover:text-accent"
            >
              {item.label}
            </SiteLink>
          ))}
        </nav>

        <SiteButton
          href="/kontakt"
          size="sm"
          className="ml-auto md:ml-4"
          onClick={() => setOpen(false)}
          event={MARKETING_CTA_EVENT}
          where="meni"
        >
          Zatraži sajt
        </SiteButton>

        <button
          type="button"
          aria-expanded={open}
          aria-controls={menuId}
          aria-label={open ? "Zatvori meni" : "Otvori meni"}
          onClick={() => setOpen((value) => !value)}
          className="site-focus -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground md:hidden"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
            <path
              d={open ? "M6 6l12 12M18 6 6 18" : "M4 7h16M4 12h16M4 17h16"}
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>

      <nav
        id={menuId}
        aria-label="Meni"
        hidden={!open}
        className="border-t border-accent-muted/25 bg-background md:hidden"
      >
        <ul className="mx-auto max-w-6xl px-5 py-2 sm:px-6">
          {MARKETING_NAV.map((item) => (
            <li key={item.href} className="border-b border-accent-muted/20 last:border-b-0">
              <SiteLink
                href={item.href}
                onClick={() => setOpen(false)}
                className="site-focus flex min-h-12 items-center text-lg font-medium text-foreground"
              >
                {item.label}
              </SiteLink>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
