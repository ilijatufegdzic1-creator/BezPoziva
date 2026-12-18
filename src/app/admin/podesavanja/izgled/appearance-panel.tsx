"use client";

import type { SiteAdminData } from "@/app/admin/actions/site";
import { AppearanceSection } from "./AppearanceSection";

export function AppearancePanel({
  initial,
}: {
  initial: SiteAdminData["appearance"];
}) {
  return <AppearanceSection initial={initial} />;
}
