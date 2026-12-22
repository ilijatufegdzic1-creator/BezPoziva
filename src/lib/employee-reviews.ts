import "server-only";

import { shortDayLabel, toDateKey, todayInSalon } from "@/lib/booking";
import { averageRating } from "@/lib/booking-rules";
import { readReviewSettings } from "@/lib/booking-rules-data";
import { reportError } from "@/lib/report-error";
import type { createAdminClient } from "@/lib/supabase/admin";

const RECENT_REVIEWS = 5;

/**
 * What clients said about one employee: the average over every rating and
 * the newest few with their comments. The page opens without it if it
 * cannot be read.
 */
export const readEmployeeReviews = async (
  supabase: ReturnType<typeof createAdminClient>,
  workspaceId: string,
  employeeId: string,
) => {
  const [settings, ratings, recent] = await Promise.all([
    readReviewSettings(supabase, workspaceId),
    supabase
      .from("appointment_reviews")
      .select("rating")
      .eq("workspace_id", workspaceId)
      .eq("staff_id", employeeId)
      .limit(5000),
    supabase
      .from("appointment_reviews")
      .select("id, rating, comment, created_at, appointments(client_name)")
      .eq("workspace_id", workspaceId)
      .eq("staff_id", employeeId)
      .order("created_at", { ascending: false })
      .limit(RECENT_REVIEWS),
  ]);
  if (ratings.error || recent.error) {
    reportError(
      "[reviews] read employee",
      ratings.error?.message ?? recent.error?.message,
    );
    return { enabled: settings.enabled, count: 0, average: null, recent: [] };
  }
  const values = (ratings.data ?? []).map((item) => Number(item.rating));
  const today = todayInSalon();
  return {
    enabled: settings.enabled,
    count: values.length,
    average: averageRating(values),
    recent: (
      (recent.data ?? []) as unknown as Array<{
        id: string;
        rating: number;
        comment: string | null;
        created_at: string;
        appointments: { client_name: string | null } | null;
      }>
    ).map((item) => ({
      id: item.id,
      rating: Number(item.rating),
      comment: (item.comment ?? "").trim(),
      clientName: item.appointments?.client_name?.trim() || "Klijent",
      day: shortDayLabel(toDateKey(new Date(item.created_at)), today),
    })),
  };
};
