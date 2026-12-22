import "server-only";

import { DEMO_VISITOR_EMAIL_PATTERN } from "@/lib/demo-booking";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Deletes what visitors booked on the demos. Runs before the nightly fill,
 * which books past clients again and would otherwise repeat their names.
 */
export const deleteDemoVisitorBookings = async () => {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("demo_workspaces")
    .select("id")
    .eq("kind", "canonical");
  if (error) throw new Error(error.message);
  const ids = (data ?? []).map((row) => row.id as string);
  if (ids.length === 0) return;
  const { error: deleteError } = await supabase
    .from("appointments")
    .delete()
    .in("workspace_id", ids)
    .like("email", DEMO_VISITOR_EMAIL_PATTERN);
  if (deleteError) throw new Error(deleteError.message);
};
