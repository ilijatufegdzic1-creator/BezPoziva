"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BRAND_NAME, MARKETING_NAV } from "@/lib/marketing";

export function SiteNav() {
  const pathname = usePathname();
  const prefix = pathname.startsWith("/site") ? "/site" : "";
  const home = prefix || "/";

  return (
    <header className="sticky top-0 z-40 border-b border-accent-muted/20 bg-background/90 backdrop-blur">
      <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-2.5">
        <Link
          href={home}
          className="shrink-0 font-display text-xl font-bold tracking-tight text-accent"
        >
          {BRAND_NAME}
        </Link>
        <nav className="ml-auto flex max-w-full shrink-0 flex-nowrap items-center gap-x-3 overflow-x-auto py-1.5 pr-1.5 text-base text-foreground sm:gap-x-5">
          {MARKETING_NAV.map((item) => (
            <Link
              key={item.href}
              href={`${home}${item.href}`}
              className="whitespace-nowrap transition hover:text-accent"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href={`${prefix}/kontakt`}
            className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-accent px-5 py-2.5 font-semibold text-on-accent ring-2 ring-accent/25 ring-offset-2 ring-offset-background transition hover:scale-[1.03] hover:bg-accent-hover hover:ring-accent/45 motion-reduce:hover:scale-100"
          >
            Zatraži sajt
          </Link>
        </nav>
      </div>
    </header>
  );
}
