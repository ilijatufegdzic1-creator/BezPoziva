"use client";

import { PendingBadge } from "@/components/PendingBadge";
import { PendingLink } from "@/components/PendingLink";
import { StaffViewButton } from "@/components/StaffViewButton";
import { ButtonSpinner } from "@/components/BusyButton";
import {
  ADMIN_CLIENT_VIEW_LINK,
  ADMIN_NAV_GROUPS,
  ADMIN_WANT_SITE_LABEL,
  EMPTY_ADMIN_NAV_STATUS,
  adminNavBadgeCount,
  adminNavStatusLabel,
  isAdminNavActive,
  type AdminNavItem,
  type AdminNavStatus,
} from "@/lib/admin-nav";
import { logoutAdmin } from "@/app/admin/actions/session";
import { MARKETING_CONTACT_URL } from "@/lib/marketing";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

const linkClass = (active: boolean) =>
  `relative block rounded-lg px-3 py-2 text-left text-sm transition ${
    active
      ? "bg-accent-muted/25 text-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-accent"
      : "text-muted hover:bg-accent-muted/15 hover:text-foreground"
  }`;

function NavGroup({
  items,
  pathname,
  hash,
  pendingCount,
  eventsCount,
  navStatus,
}: {
  items: AdminNavItem[];
  pathname: string;
  hash: string;
  pendingCount: number;
  eventsCount: number;
  navStatus: AdminNavStatus;
}) {
  return (
    <div className="grid gap-0.5">
      {items.map((item) => {
        const badgeCount = adminNavBadgeCount(item, {
          pendingCount,
          eventsCount,
        });
        // Today's hours are too long for this column; only the promotion shows.
        const status = adminNavStatusLabel(item, navStatus);
        const statusPill = status?.tone === "on" ? status.text : null;
        return (
          <PendingLink
            key={item.href}
            href={item.href}
            className={linkClass(isAdminNavActive(item, pathname, hash))}
          >
            <span className="flex w-full items-center justify-between gap-2">
              <span className="min-w-0">{item.label}</span>
              {badgeCount > 0 ? (
                <PendingBadge
                  count={badgeCount}
                  className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-accent px-1.5 text-[10px] font-semibold text-on-accent"
                />
              ) : null}
              {statusPill ? (
                <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold text-on-accent">
                  {statusPill}
                </span>
              ) : null}
            </span>
          </PendingLink>
        );
      })}
    </div>
  );
}

export function AdminSidebar({
  pendingCount = 0,
  eventsCount = 0,
  navStatus = EMPTY_ADMIN_NAV_STATUS,
  isDemo = false,
}: {
  pendingCount?: number;
  eventsCount?: number;
  navStatus?: AdminNavStatus;
  isDemo?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [hash, setHash] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const [, startTransition] = useTransition();

  useEffect(() => {
    const sync = () => setHash(window.location.hash);
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [pathname]);

  const handleLogout = () => {
    if (loggingOut) return;
    setLoggingOut(true);
    startTransition(async () => {
      try {
        const { next } = await logoutAdmin();
        window.location.assign(next);
      } catch {
        setLoggingOut(false);
        router.refresh();
      }
    });
  };

  return (
    <aside className="sticky top-4 z-30 hidden w-60 shrink-0 flex-col self-start rounded-3xl border border-accent-muted/30 bg-surface/95 px-2.5 py-3 backdrop-blur-sm lg:flex">
      <nav className="flex flex-col gap-4 px-0.5 pb-3">
        <p className="px-3 pt-0.5 font-display text-sm tracking-[0.18em] text-muted">
          Admin stranica
        </p>
        {ADMIN_NAV_GROUPS.map((group, index) => (
          <div
            key={group.id}
            className={index > 0 ? "border-t border-accent-muted/20 pt-3" : ""}
          >
            <NavGroup
              items={group.items}
              pathname={pathname}
              hash={hash}
              pendingCount={pendingCount}
              eventsCount={eventsCount}
              navStatus={navStatus}
            />
          </div>
        ))}
        <div className="flex flex-col items-start gap-2.5 border-t border-accent-muted/20 pt-3">
          <PendingLink
            href={ADMIN_CLIENT_VIEW_LINK.href}
            className="rounded-full border border-accent-muted/40 px-3 py-1.5 text-sm text-muted transition hover:border-accent hover:text-accent-text"
          >
            {ADMIN_CLIENT_VIEW_LINK.label}
          </PendingLink>
          {navStatus.hasTeam ? (
            <StaffViewButton className="rounded-full border border-accent-muted/40 px-3 py-1.5 text-sm text-muted transition hover:border-accent hover:text-accent-text" />
          ) : null}
          {isDemo ? (
            <Link
              href={MARKETING_CONTACT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-[#F34E3D] px-3 py-1.5 text-sm font-semibold text-[#FFF8EC] transition hover:bg-[#E04232]"
            >
              {ADMIN_WANT_SITE_LABEL}
            </Link>
          ) : null}
        </div>
      </nav>

      <div className="border-t border-accent-muted/20 px-0.5 pt-2.5">
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="w-full rounded-lg px-3 py-2 text-left text-sm text-muted transition hover:bg-accent-muted/15 hover:text-foreground disabled:opacity-60"
        >
          {loggingOut ? <ButtonSpinner /> : "Odjavi se"}
        </button>
      </div>
    </aside>
  );
}
