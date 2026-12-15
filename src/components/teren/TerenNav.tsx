"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/teren", label: "Pregled" },
  { href: "/teren/saloni", label: "Saloni" },
  { href: "/teren/agenti", label: "Agenti" },
  { href: "/teren/upiti", label: "Upiti" },
  { href: "/teren/obilasci", label: "Obilasci" },
] as const;

export function TerenNav({ newLeads = 0 }: { newLeads?: number }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Teren"
      className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none]"
    >
      {ITEMS.map((item) => {
        const active =
          item.href === "/teren"
            ? pathname === "/teren"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition ${
              active
                ? "bg-surface text-background"
                : "text-foreground hover:bg-foreground/10"
            }`}
          >
            {item.label}
            {item.href === "/teren/upiti" && newLeads > 0 ? (
              <span className="rounded-full bg-accent px-1.5 text-xs text-on-accent">
                {newLeads}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
