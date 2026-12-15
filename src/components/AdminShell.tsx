"use client";

import type { ReactNode } from "react";
import { AdminHashScroll } from "@/components/AdminHashScroll";
import { AdminMobileNav } from "@/components/AdminMobileNav";
import { AdminSidebar } from "@/components/AdminSidebar";

export function AdminShell({
  children,
  pendingCount = 0,
  isDemo = false,
}: {
  children: ReactNode;
  pendingCount?: number;
  /** One of our demos: the navigation carries the "want a site?" link. */
  isDemo?: boolean;
}) {
  return (
    <div className="min-h-dvh">
      <AdminHashScroll />
      <AdminMobileNav pendingCount={pendingCount} isDemo={isDemo} />
      <div className="mx-auto flex w-full max-w-7xl gap-3 px-3 py-4 sm:px-6 lg:items-start lg:py-4">
        <AdminSidebar pendingCount={pendingCount} isDemo={isDemo} />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
