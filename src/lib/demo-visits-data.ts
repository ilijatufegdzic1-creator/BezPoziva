import "server-only";

import { todayInSalon } from "@/lib/booking";
import { demoVisitsText } from "@/lib/demo-visits";
import { notifyOperatorTelegram } from "@/lib/notify";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Tells us, and nobody else, how many visitors each demo had today. It is
 * on no page and in no settings.
 */
export const sendDemoVisits = async () => {
  const supabase = createAdminClient();
  const day = todayInSalon();
  const { data, error } = await supabase
    .from("demo_workspaces")
    .select("id")
    .eq("kind", "canonical")
    .order("id");
  if (error) throw new Error(error.message);

  const demos = await Promise.all(
    (data ?? []).map(async ({ id }) => {
      const [settings, visits] = await Promise.all([
        supabase
          .from("site_settings")
          .select("salon_name")
          .eq("workspace_id", id)
          .maybeSingle(),
        supabase
          .from("site_visits")
          .select("visitor_id", { count: "exact", head: true })
          .eq("workspace_id", id)
          .eq("visited_on", day),
      ]);
      // A wrong zero would read as a quiet day.
      if (settings.error) throw new Error(settings.error.message);
      if (visits.error || visits.count === null) {
        throw new Error(visits.error?.message ?? "No visit count");
      }
      return {
        name: settings.data?.salon_name?.trim() || "Demo salon",
        visits: visits.count,
      };
    }),
  );
  if (demos.length === 0) return false;
  return notifyOperatorTelegram(demoVisitsText(day, demos), undefined, {
    silent: true,
  });
};
