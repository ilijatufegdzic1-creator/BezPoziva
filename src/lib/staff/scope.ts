import "server-only";

import { cache } from "react";
import { parseStaffPermissions } from "@/lib/staff-access";
import { getStaffSession } from "@/lib/staff-session";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Who is asking on /tim and what their salon lets them do. Everything an
 * employee reads or changes goes through this: it throws for anyone without
 * a live link, and the permissions come from the salon's settings, never
 * from the request.
 */
export const staffScope = cache(async () => {
  const session = await getStaffSession();
  if (!session) throw new Error("Unauthorized");
  const supabase = createAdminClient();
  const [employee, settings] = await Promise.all([
    supabase
      .from("employees")
      .select("id, name")
      .eq("id", session.employeeId)
      .eq("workspace_id", session.workspaceId)
      .is("archived_at", null)
      .maybeSingle(),
    supabase
      .from("site_settings")
      .select("staff_permissions")
      .eq("workspace_id", session.workspaceId)
      .maybeSingle(),
  ]);
  if (employee.error) throw new Error(employee.error.message);
  if (settings.error) throw new Error(settings.error.message);
  if (!employee.data) throw new Error("Unauthorized");
  return {
    supabase,
    workspaceId: session.workspaceId,
    employeeId: session.employeeId,
    employeeName: employee.data.name as string,
    permissions: parseStaffPermissions(settings.data?.staff_permissions),
    isClientSalon: session.isClientSalon,
    preview: session.preview,
  };
});

export type StaffScope = Awaited<ReturnType<typeof staffScope>>;
