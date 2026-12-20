import "server-only";

import {
  type BookingRules,
  type ReviewSettings,
  BOOKING_RULES_COLUMNS,
  BOOKING_RULES_DEFAULT,
  REVIEW_SETTINGS_COLUMNS,
  bookingRulesFromRow,
  cancelBlock,
  changeBlock,
  manageBlockMessage,
  monthStartIso,
  reviewSettingsFromRow,
} from "@/lib/booking-rules";
import { fetchSiteAppearanceByWorkspace } from "@/lib/site-appearance";
import type { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

/**
 * The salon's rules, read fresh. A failed read counts as every rule off: a
 * client is then let through, as every client was before the rules existed.
 */
export const readBookingRules = async (
  supabase: AdminClient,
  workspaceId: string,
): Promise<BookingRules> => {
  const { data, error } = await supabase
    .from("site_settings")
    .select(BOOKING_RULES_COLUMNS)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (error) {
    console.error("[booking rules] read", error.message);
    return BOOKING_RULES_DEFAULT;
  }
  return bookingRulesFromRow(data as unknown as Record<string, unknown> | null);
};

export const readReviewSettings = async (
  supabase: AdminClient,
  workspaceId: string,
): Promise<ReviewSettings> => {
  const { data, error } = await supabase
    .from("site_settings")
    .select(REVIEW_SETTINGS_COLUMNS)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (error) {
    console.error("[reviews] read settings", error.message);
    return reviewSettingsFromRow(null);
  }
  return reviewSettingsFromRow(data as unknown as Record<string, unknown> | null);
};

/** The client's own cancellations in the salon's current calendar month. */
const countClientCancels = async (
  supabase: AdminClient,
  workspaceId: string,
  phoneKey: string,
) => {
  if (!phoneKey) return 0;
  const { count, error } = await supabase
    .from("appointments")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", workspaceId)
    .eq("phone_key", phoneKey)
    .gte("client_cancelled_at", monthStartIso());
  if (error) {
    console.error("[booking rules] count cancels", error.message);
    return 0;
  }
  return count ?? 0;
};

/**
 * No-shows that count toward the pause: those after the owner last let the
 * client book again, or all of them if that never happened.
 */
export const countNoShows = async (
  supabase: AdminClient,
  workspaceId: string,
  phoneKey: string,
) => {
  if (!phoneKey) return 0;
  const { data: note, error: noteError } = await supabase
    .from("client_notes")
    .select("no_show_reset_at")
    .eq("workspace_id", workspaceId)
    .eq("phone_key", phoneKey)
    .maybeSingle();
  if (noteError) {
    console.error("[booking rules] read reset", noteError.message);
    return 0;
  }
  let query = supabase
    .from("appointments")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", workspaceId)
    .eq("phone_key", phoneKey)
    .eq("status", "no_show");
  const resetAt = note?.no_show_reset_at as string | null | undefined;
  if (resetAt) query = query.gt("start_time", resetAt);
  const { count, error } = await query;
  if (error) {
    console.error("[booking rules] count no-shows", error.message);
    return 0;
  }
  return count ?? 0;
};

/**
 * Why the client may not cancel or move this appointment through the link,
 * as the sentence they read; null when they may. `rules` can be passed by a
 * caller that already read them.
 */
export const manageBlockFor = async (
  supabase: AdminClient,
  appointment: {
    workspaceId: string;
    phoneKey: string;
    startTime: string;
  },
  action: "cancel" | "change",
  rules?: BookingRules,
) => {
  const current =
    rules ?? (await readBookingRules(supabase, appointment.workspaceId));
  const timing = {
    rules: current,
    startMs: new Date(appointment.startTime).getTime(),
    nowMs: Date.now(),
  };
  let block = changeBlock(timing);
  if (!block && action === "cancel" && current.cancelLimitEnabled) {
    block = cancelBlock({
      ...timing,
      cancelsThisMonth: await countClientCancels(
        supabase,
        appointment.workspaceId,
        appointment.phoneKey,
      ),
    });
  }
  if (!block) return null;
  const appearance = await fetchSiteAppearanceByWorkspace(
    appointment.workspaceId,
  ).catch(() => null);
  return manageBlockMessage(block, current, appearance?.contactPhone);
};
