"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BRAND_NAME } from "@/lib/marketing";

export function SiteFooter() {
  const pathname = usePathname();
  if (pathname === "/kontakt" || pathname.startsWith("/site/kontakt")) {
    return null;
  }
  const prefix = pathname.startsWith("/site") ? "/site" : "";
  const home = prefix || "/";

  return (
    <footer className="bg-surface text-background">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 border-t border-background/10 px-5 py-8 text-sm">
        <p className="font-display font-bold tracking-tight text-accent">{BRAND_NAME}</p>
        <div className="flex flex-wrap gap-4">
          <Link href={`${home}#funkcije`} className="hover:text-accent">
            Funkcije
          </Link>
          <Link href={`${home}#cene`} className="hover:text-accent">
            Cene
          </Link>
          <Link href={`${prefix}/kontakt`} className="hover:text-accent">
            Kontakt
          </Link>
        </div>
      </div>
    </footer>
  );
}
