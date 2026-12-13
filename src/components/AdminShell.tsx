"use client";

import type { ReactNode } from "react";
import { AdminHashScroll } from "@/components/AdminHashScroll";
import { AdminMobileNav } from "@/components/AdminMobileNav";
import { AdminSidebar } from "@/components/AdminSidebar";

export function AdminShell({
  children,
  pendingCount = 0,
}: {
  children: ReactNode;
  pendingCount?: number;
}) {
  return (
    <div className="min-h-dvh">
      <AdminHashScroll />
      <AdminMobileNav pendingCount={pendingCount} />
      <div className="mx-auto flex w-full max-w-7xl gap-3 px-3 py-4 sm:px-6 lg:items-start lg:py-4">
        <AdminSidebar pendingCount={pendingCount} />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
