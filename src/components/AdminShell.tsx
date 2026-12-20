"use client";

import type { ReactNode } from "react";
import { AdminHashScroll } from "@/components/AdminHashScroll";
import { AdminMobileNav } from "@/components/AdminMobileNav";
import { AdminSidebar } from "@/components/AdminSidebar";
import { EMPTY_ADMIN_NAV_STATUS, type AdminNavStatus } from "@/lib/admin-nav";

export function AdminShell({
  children,
  pendingCount = 0,
  eventsCount = 0,
  navStatus = EMPTY_ADMIN_NAV_STATUS,
  isDemo = false,
}: {
  children: ReactNode;
  pendingCount?: number;
  /** Events on "Obaveštenja" this device has not seen yet. */
  eventsCount?: number;
  navStatus?: AdminNavStatus;
  /** One of our demos: the navigation carries the "want a site?" link. */
  isDemo?: boolean;
}) {
  return (
    <div className="min-h-dvh">
      <AdminHashScroll />
      <AdminMobileNav
        pendingCount={pendingCount}
        eventsCount={eventsCount}
        navStatus={navStatus}
        isDemo={isDemo}
      />
      <div className="mx-auto flex w-full max-w-7xl gap-3 px-3 py-4 sm:px-6 lg:items-start lg:py-4">
        <AdminSidebar
          pendingCount={pendingCount}
          eventsCount={eventsCount}
          navStatus={navStatus}
          isDemo={isDemo}
        />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
