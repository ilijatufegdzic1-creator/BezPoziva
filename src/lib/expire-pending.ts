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
  const { error } = await query;
  if (error) throw new Error(error.message);
};
