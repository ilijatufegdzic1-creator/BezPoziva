import "server-only";

import type { BusinessHours } from "@/lib/booking";
import { hoursInputError, hoursRowValues } from "@/lib/admin/catalog";
import type { createAdminClient } from "@/lib/supabase/admin";

/**
 * Stores one employee's working hours. Callers settle who is asking; the
 * hours are checked here, so no caller can skip that.
 */
export const saveEmployeeHours = async (
  supabase: ReturnType<typeof createAdminClient>,
  workspaceId: string,
  employeeId: string,
  hours: BusinessHours[],
) => {
  const hoursError = hoursInputError(hours);
  if (hoursError) return { ok: false as const, error: hoursError };
  const { data: employee } = await supabase
    .from("employees")
    .select("id")
    .eq("id", employeeId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (!employee) return { ok: false as const, error: "Nepoznat zaposleni." };

  const { error } = await supabase.from("employee_hours").upsert(
    hours.map((item) => ({
      employee_id: employeeId,
      ...hoursRowValues(item),
    })),
    { onConflict: "employee_id,day" },
  );

  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const };
};
