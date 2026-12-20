import { recordAppointmentEvents } from "@/lib/salon-events-data";
import { createAdminClient } from "@/lib/supabase/admin";

export const expireUnconfirmedAppointments = async (
  workspaceId?: string,
  supabase: ReturnType<typeof createAdminClient> = createAdminClient(),
) => {
  let query = supabase
    .from("appointments")
    .update({ status: "cancelled" })
    .eq("status", "pending")
    .lte("start_time", new Date().toISOString());
  if (workspaceId) query = query.eq("workspace_id", workspaceId);
  const { data, error } = await query.select("id, workspace_id");
  if (error) throw new Error(error.message);

  // Usually nothing expired; when something did, each salon is told.
  const bySalon = new Map<string, string[]>();
  for (const row of data ?? []) {
    const salon = row.workspace_id as string;
    bySalon.set(salon, [...(bySalon.get(salon) ?? []), row.id as string]);
  }
  await Promise.all(
    [...bySalon].map(([salon, ids]) =>
      recordAppointmentEvents(supabase, salon, ids, "expired"),
    ),
  );
};
