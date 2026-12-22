"use client";

import { PendingBadge } from "@/components/PendingBadge";
import { PendingLink } from "@/components/PendingLink";
import { StaffViewButton } from "@/components/StaffViewButton";
import { ButtonSpinner } from "@/components/BusyButton";
import {
  ADMIN_BOTTOM_NAV,
  ADMIN_CLIENT_VIEW_LINK,
  ADMIN_MORE_LINKS,
  ADMIN_WANT_SITE_LABEL,
  EMPTY_ADMIN_NAV_STATUS,
  adminNavBadgeCount,
  adminNavStatusLabel,
  isAdminNavActive,
  type AdminMoreIcon,
  type AdminMoreItem,
  type AdminNavStatus,
} from "@/lib/admin-nav";
import { logoutAdmin } from "@/app/admin/actions/session";
import { MARKETING_CONTACT_URL } from "@/lib/marketing";
import {
  forceUnlockPageScroll,
  lockPageScroll,
  unlockPageScroll,
} from "@/lib/page-scroll-lock";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      className={className}
      aria-hidden
    >
      <rect x="3.75" y="5.5" width="16.5" height="14.75" rx="2" />
      <path strokeLinecap="round" d="M8 3.75v3.5M16 3.75v3.5M3.75 10.25h16.5" />
    </svg>
  );
}

function PendingIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      className={className}
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 7.5v5l3.25 1.75"
      />
      <circle cx="12" cy="12" r="8.25" />
    </svg>
  );
}

function ChartIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      className={className}
      aria-hidden
    >
      <path strokeLinecap="round" d="M4.5 19.5h15" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M7 16V11" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V7" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M17 16v-3.5" />
    </svg>
  );
}

function UsersIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      className={className}
      aria-hidden
    >
      <circle cx="9.5" cy="8.5" r="3.25" />
      <path strokeLinecap="round" d="M3.75 19.25c.6-3 2.95-4.75 5.75-4.75s5.15 1.75 5.75 4.75" />
      <path strokeLinecap="round" d="M15.5 5.6a3.25 3.25 0 0 1 0 5.8" />
      <path strokeLinecap="round" d="M17.25 14.75c1.6.6 2.7 2 3 4.5" />
    </svg>
  );
}

function PersonIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      className={className}
      aria-hidden
    >
      <circle cx="12" cy="8.5" r="3.5" />
      <path strokeLinecap="round" d="M5 19.5c.8-3.2 3.6-5 7-5s6.2 1.8 7 5" />
    </svg>
  );
}

function BellIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      className={className}
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M6.5 16.5v-5.75a5.5 5.5 0 0 1 11 0v5.75l1.5 1.75H5l1.5-1.75Z"
      />
      <path strokeLinecap="round" d="M10 20.5a2.2 2.2 0 0 0 4 0" />
    </svg>
  );
}

function ScissorsIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      className={className}
      aria-hidden
    >
      <circle cx="6.5" cy="7" r="2.5" />
      <circle cx="6.5" cy="17" r="2.5" />
      <path strokeLinecap="round" d="M8.6 8.4 19.5 16.5M8.6 15.6 19.5 7.5" />
    </svg>
  );
}

function HoursIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      className={className}
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4.5 9.5 6 4.75h12l1.5 4.75M5.5 10.5v8.75h13V10.5M4.5 9.5h15M10 19.25v-4.5h4v4.5"
      />
    </svg>
  );
}

function TagIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      className={className}
      aria-hidden
    >
      <path
        strokeLinejoin="round"
        d="M4.25 12.6V5.5c0-.7.55-1.25 1.25-1.25h7.1c.33 0 .65.13.88.37l6.4 6.4c.5.48.5 1.28 0 1.76l-7.1 7.1c-.48.5-1.28.5-1.76 0l-6.4-6.4a1.25 1.25 0 0 1-.37-.88Z"
      />
      <circle cx="8.5" cy="8.5" r="1.25" fill="currentColor" stroke="none" />
    </svg>
  );
}

function GearIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      className={className}
      aria-hidden
    >
      <path
        strokeLinecap="round"
        d="M4.5 7.5h9M17.5 7.5h2M4.5 16.5h2M10.5 16.5h9"
      />
      <circle cx="15.5" cy="7.5" r="2" />
      <circle cx="8.5" cy="16.5" r="2" />
    </svg>
  );
}

function MoreIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      className={className}
      aria-hidden
    >
      <circle cx="6.5" cy="12" r="1.25" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none" />
      <circle cx="17.5" cy="12" r="1.25" fill="currentColor" stroke="none" />
    </svg>
  );
}

const BOTTOM_ICONS = [CalendarIcon, PendingIcon, BellIcon] as const;
const MORE_ICONS: Record<AdminMoreIcon, typeof PersonIcon> = {
  staff: PersonIcon,
  services: ScissorsIcon,
  hours: HoursIcon,
  promo: TagIcon,
  clients: UsersIcon,
  stats: ChartIcon,
  settings: GearIcon,
};
/** Bottom-bar columns: the links plus the „Više“ button. */
const BAR_COLUMNS = ADMIN_BOTTOM_NAV.length + 1;

function SheetLinks({
  items,
  pathname,
  hash,
  navStatus,
  onNavigate,
}: {
  items: AdminMoreItem[];
  pathname: string;
  hash: string;
  navStatus: AdminNavStatus;
  onNavigate: () => void;
}) {
  return (
    <>
      {items.map((item) => {
        const Icon = MORE_ICONS[item.icon];
        const active = isAdminNavActive(item, pathname, hash);
        const status = adminNavStatusLabel(item, navStatus);
        return (
          <PendingLink
            key={item.href}
            href={item.href}
            className={`block rounded-xl px-2 py-2.5 transition ${
              active
                ? "bg-accent-muted/25 text-foreground"
                : "text-foreground hover:bg-accent-muted/15"
            }`}
            onNavigate={onNavigate}
          >
            <span className="flex items-center gap-3 text-left">
              <Icon className="size-5 shrink-0 text-muted" />
              <span className="min-w-0 flex-1">
                <span className="block text-base font-medium">{item.label}</span>
                {item.description ? (
                  <span className="block truncate text-xs text-muted">
                    {item.description}
                  </span>
                ) : null}
              </span>
              {status ? (
                <span
                  className={
                    status.tone === "on"
                      ? "shrink-0 rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-on-accent"
                      : "shrink-0 text-xs text-muted"
                  }
                >
                  {status.text}
                </span>
              ) : null}
              <span aria-hidden className="shrink-0 text-muted">
                ›
              </span>
            </span>
          </PendingLink>
        );
      })}
    </>
  );
}

const SHEET_EXIT_MS = 240;

type SheetState = "closed" | "open" | "leaving";

export function AdminMobileNav({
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
  const [sheet, setSheet] = useState<SheetState>("closed");
  const [sheetPathname, setSheetPathname] = useState(pathname);
  const [hash, setHash] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const [, startTransition] = useTransition();

  if (sheetPathname !== pathname) {
    setSheetPathname(pathname);
    setSheet("closed");
  }

  const moreLeaving = sheet === "leaving";
  const moreVisible = sheet !== "closed";

  const closeMore = () => {
    setSheet((current) => (current === "open" ? "leaving" : current));
  };

  const toggleMore = () => {
    setSheet((current) => {
      if (current === "open") return "leaving";
      if (current === "closed") return "open";
      return current;
    });
  };

  useEffect(() => {
    const sync = () => setHash(window.location.hash);
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [pathname]);

  useEffect(() => {
    forceUnlockPageScroll();
  }, [pathname]);

  useEffect(() => {
    if (!moreLeaving) return;
    const timer = window.setTimeout(() => {
      setSheet((current) => (current === "leaving" ? "closed" : current));
    }, SHEET_EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [moreLeaving]);

  useEffect(() => {
    if (!moreVisible) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMore();
    };
    lockPageScroll();
    window.addEventListener("keydown", onKey);
    return () => {
      unlockPageScroll();
      window.removeEventListener("keydown", onKey);
    };
  }, [moreVisible]);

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

  const moreActive = ADMIN_MORE_LINKS.some((item) =>
    isAdminNavActive(item, pathname, hash),
  );
  const navIndex = ADMIN_BOTTOM_NAV.findIndex((item) =>
    isAdminNavActive(item, pathname, hash),
  );
  const moreIndex = ADMIN_BOTTOM_NAV.length;
  const { hasTeam } = navStatus;
  const viewLink = `rounded-full border border-accent-muted/40 text-muted transition hover:border-accent hover:text-accent-text ${
    hasTeam ? "px-2 py-2 text-sm" : "px-3 py-1.5 text-base"
  }`;
  // Where the marker sits; -1 on a page the bar does not lead to.
  const markerIndex =
    sheet === "open"
      ? moreIndex
      : navIndex >= 0
        ? navIndex
        : moreActive
          ? moreIndex
          : -1;

  return (
    <>
      {moreVisible ? (
        <div
          className="fixed inset-x-0 top-0 z-[95] lg:hidden bottom-[calc(3.75rem+env(safe-area-inset-bottom,0px))]"
          role="presentation"
        >
          <button
            type="button"
            aria-label="Zatvori meni"
            className={`absolute inset-0 bg-background/70 ${
              moreLeaving
                ? "animate-modal-backdrop-out"
                : "animate-modal-backdrop"
            }`}
            onClick={closeMore}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Više"
            className={`absolute inset-x-0 bottom-0 max-h-[min(80dvh,calc(100%-0.5rem))] overflow-y-auto overscroll-contain rounded-t-2xl border border-accent-muted/30 bg-surface px-3 pb-4 pt-3 shadow-lg ${
              moreLeaving ? "animate-sheet-out" : "animate-sheet-in"
            }`}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-accent-muted/40" />
            <div className="grid gap-0.5 pb-2">
              <SheetLinks
                items={ADMIN_MORE_LINKS}
                pathname={pathname}
                hash={hash}
                navStatus={navStatus}
                onNavigate={closeMore}
              />
              {/* The two views side by side, the offer under them; without a
                  team there is only one view and the offer sits beside it. */}
              <div
                className={`mt-2 border-t border-accent-muted/20 pt-3 ${
                  hasTeam
                    ? "grid grid-cols-2 gap-2 text-center"
                    : "flex flex-wrap items-center gap-3"
                }`}
              >
                <PendingLink
                  href={ADMIN_CLIENT_VIEW_LINK.href}
                  className={viewLink}
                  onNavigate={closeMore}
                >
                  {ADMIN_CLIENT_VIEW_LINK.label}
                </PendingLink>
                {hasTeam ? <StaffViewButton className={viewLink} /> : null}
                {isDemo ? (
                  <Link
                    href={MARKETING_CONTACT_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={closeMore}
                    className={`rounded-full bg-[#F34E3D] px-3 text-base font-semibold text-[#FFF8EC] transition hover:bg-[#E04232] ${
                      hasTeam ? "col-span-2 py-2" : "py-1.5"
                    }`}
                  >
                    {ADMIN_WANT_SITE_LABEL}
                  </Link>
                ) : null}
              </div>
              <div className="mt-1 border-t border-accent-muted/20 pt-1">
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="w-full rounded-xl px-3 py-2.5 text-left text-sm text-muted transition hover:bg-accent-muted/15 hover:text-foreground disabled:opacity-60"
                >
                  {loggingOut ? <ButtonSpinner /> : "Odjavi se"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <nav
        className="pointer-events-auto fixed inset-x-0 bottom-0 z-[100] border-t border-accent-muted/20 bg-surface/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-sm lg:hidden supports-[backdrop-filter]:bg-surface/90"
        style={{ position: "fixed", bottom: 0, left: 0, right: 0 }}
        aria-label="Admin navigacija"
      >
        <div
          className="relative grid gap-1 px-2 pt-1.5 pb-1.5"
          style={{
            gridTemplateColumns: `repeat(${BAR_COLUMNS}, minmax(0, 1fr))`,
          }}
        >
          {/* One marker for the whole bar: it slides to the tab that is open,
              and to "Više" while its sheet is up. One column wide, and each
              step is a column plus the gap. */}
          {markerIndex >= 0 ? (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-1.5 left-2 rounded-xl bg-accent-muted/20 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
              style={{
                // The bar minus its side padding and the gaps between columns.
                width: `calc((100% - 1rem - ${BAR_COLUMNS - 1} * 0.25rem) / ${BAR_COLUMNS})`,
                transform: `translateX(calc(${markerIndex} * (100% + 0.25rem)))`,
              }}
            />
          ) : null}
          {ADMIN_BOTTOM_NAV.map((item, index) => {
            const Icon = BOTTOM_ICONS[index]!;
            const active = index === navIndex;
            const badgeCount = adminNavBadgeCount(item, {
              pendingCount,
              eventsCount,
            });
            return (
              <PendingLink
                key={item.href}
                href={item.href}
                className={`press relative rounded-xl px-1 py-1.5 text-[11px] transition ${
                  active ? "text-foreground" : "text-muted hover:text-foreground"
                }`}
              >
                <span className="flex flex-col items-center gap-0.5">
                  <span className="relative">
                    <Icon className="size-5" />
                    {badgeCount > 0 ? (
                      <PendingBadge
                        count={badgeCount}
                        className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-semibold text-on-accent"
                      />
                    ) : null}
                  </span>
                  <span>{item.shortLabel ?? item.label}</span>
                </span>
              </PendingLink>
            );
          })}
          <button
            type="button"
            onClick={toggleMore}
            className={`relative flex flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] transition ${
              moreVisible || moreActive
                ? "text-foreground"
                : "text-muted hover:text-foreground"
            }`}
            aria-expanded={moreVisible}
            aria-haspopup="dialog"
          >
            <MoreIcon
              className={`size-5 transition-transform duration-300 ease-out ${
                moreVisible ? "scale-110 rotate-90" : "scale-100 rotate-0"
              }`}
            />
            <span>Više</span>
          </button>
        </div>
      </nav>
    </>
  );
}
