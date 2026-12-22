"use server";

import { adminScope } from "@/lib/admin/scope";
import {
  readClosedDays,
  readSalonHours,
  readTimeOff,
} from "@/lib/admin/catalog";
import { type HoursRow, hoursForEmployee, todayInSalon } from "@/lib/booking";

/**
 * Everything the „Radno vreme“ page edits: the salon, each employee, time off
 * and closed days.
 */
export const getHoursAdmin = async () => {
  const { supabase, workspaceId } = await adminScope();
  const [salonHours, closedDays, timeOff, staff] = await Promise.all([
    readSalonHours(workspaceId),
    readClosedDays(workspaceId),
    readTimeOff(workspaceId),
    supabase
      .from("employees")
      .select(
        "id, name, employee_hours(employee_id, day, enabled, start_time, end_time, break_start, break_end)",
      )
      .eq("workspace_id", workspaceId)
      .is("archived_at", null)
      .order("created_at"),
  ]);
  if (staff.error) throw new Error(staff.error.message);

  return {
    salonHours,
    closedDays,
    /** Odmor that is not over yet, for every employee, earliest first. */
    timeOff,
    today: todayInSalon(),
    employees: (
      (staff.data ?? []) as Array<{
        id: string;
        name: string;
        employee_hours: Array<HoursRow & { employee_id: string }> | null;
      }>
    ).map((row) => ({
      id: row.id,
      name: row.name,
      hours: hoursForEmployee(row.employee_hours ?? [], row.id),
    })),
  };
};

export type HoursAdminData = Awaited<ReturnType<typeof getHoursAdmin>>;
