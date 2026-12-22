import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

/** As long as a client's data, see KEEP_CLIENT_MONTHS. */
const KEEP_DAYS = 365;

/** Deletes visit marks older than a year; the panel counts the last 30 days. */
export const pruneSiteVisits = async () => {
  const cutoff = new Date(Date.now() - KEEP_DAYS * 24 * 60 * 60 * 1000);
  const { error } = await createAdminClient()
    .from("site_visits")
    .delete()
    .lt("visited_on", cutoff.toISOString().slice(0, 10));
  if (error) throw new Error(error.message);
};
