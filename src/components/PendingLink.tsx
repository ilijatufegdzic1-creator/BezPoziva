"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ButtonSpinner } from "@/components/BusyButton";

export function PendingLink({
  href,
  className,
  children,
  onNavigate,
}: {
  href: string;
  className?: string;
  children: ReactNode;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [seenPathname, setSeenPathname] = useState(pathname);
  if (seenPathname !== pathname) {
    setSeenPathname(pathname);
    setPendingHref(null);
  }
  const path = href.split("#")[0] || pathname;
  const pending = pendingHref === href && path !== pathname;

  return (
    <Link
      href={href}
      className={className}
      aria-busy={pending}
      onClick={() => {
        onNavigate?.();
        if (path === pathname) return;
        setPendingHref(href);
      }}
    >
      <span className="inline-grid w-full place-items-center [&>span]:w-full">
        <span
          className={
            pending
              ? "invisible col-start-1 row-start-1"
              : "col-start-1 row-start-1"
          }
        >
          {children}
        </span>
        {pending ? (
          <span className="col-start-1 row-start-1 flex justify-center">
            <ButtonSpinner />
          </span>
        ) : null}
      </span>
    </Link>
  );
}
