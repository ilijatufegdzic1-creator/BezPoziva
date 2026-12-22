import "server-only";

import { cache } from "react";
import { cachedForWorkspace } from "@/lib/public-cache";
import {
  SALON_LINKS_COLUMNS,
  type SalonLinks,
  salonLinksFromRow,
} from "@/lib/salon-links";
import {
  SLOT_RULES_COLUMNS,
  type SlotRules,
  slotRulesFromRow,
} from "@/lib/slot-rules";
import { createAdminClient } from "@/lib/supabase/admin";

export type SalonOptions = { rules: SlotRules; links: SalonLinks };

export const SALON_OPTIONS_COLUMNS = `${SLOT_RULES_COLUMNS}, ${SALON_LINKS_COLUMNS}`;

export const salonOptionsFromRow = (
  row: Record<string, unknown> | null,
): SalonOptions => ({
  rules: slotRulesFromRow(row),
  links: salonLinksFromRow(row),
});

/**
 * „Pravila zakazivanja“ and the salon's links, read fresh. Throws when they
 * cannot be read, so a booking is never checked against the wrong rules.
 */
export const readSalonOptions = async (
  workspaceId: string,
): Promise<SalonOptions> => {
  const { data, error } = await createAdminClient()
    .from("site_settings")
    .select(SALON_OPTIONS_COLUMNS)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (error) {
    // Until the columns exist nobody could have chosen anything.
    if (error.code === "42703") return salonOptionsFromRow(null);
    throw new Error(error.message);
  }
  return salonOptionsFromRow(data as Record<string, unknown> | null);
};

/** The same from the per-salon cache, for what visitors are shown. */
export const fetchSalonOptions = cache((workspaceId: string) =>
  cachedForWorkspace("salon-options", workspaceId, () =>
    readSalonOptions(workspaceId),
  ),
);
