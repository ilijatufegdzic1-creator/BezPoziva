"use server";

import { normalizeDateKey, todayInSalon } from "@/lib/booking";
import { adminWriteScope } from "@/lib/admin/scope";
import { readTimeOff } from "@/lib/admin/catalog";
import { ADD_FAILED, refused, REMOVE_FAILED } from "@/lib/refused";
import { timeOffProblem } from "@/lib/time-off";

/** Periods one salon may keep at a time; far more than a real team needs. */
const MAX_TIME_OFF_ROWS = 300;

/**
 * Adds time off (odmor) for one employee: whole days, both ends included.
 * Appointments already booked in the period stay; the returned list says how
 * many there are. `onlyEmployee` returns just that person's periods, for
 * their own page.
 */
export const addEmployeeTimeOff = async (
  employeeId: string,
  start: string,
  end: string,
  onlyEmployee = false,
) => {
  const startKey = normalizeDateKey(start);
  const endKey = normalizeDateKey(end);
  const problem = timeOffProblem(startKey, endKey, todayInSalon());
  if (problem || !startKey || !endKey) {
    return { ok: false as const, error: problem };
  }
  if (!employeeId) return { ok: false as const, error: "Izaberite zaposlenog." };

  const { supabase, workspaceId, remapEmployee } = await adminWriteScope();
  const id = remapEmployee(employeeId);
  const [employee, overlap, total] = await Promise.all([
    supabase
      .from("employees")
      .select("id")
      .eq("id", id)
      .eq("workspace_id", workspaceId)
      .is("archived_at", null)
      .maybeSingle(),
    supabase
      .from("employee_time_off")
      .select("id")
      .eq("employee_id", id)
      .eq("workspace_id", workspaceId)
      .lte("start_date", endKey)
      .gte("end_date", startKey)
      .limit(1),
    supabase
      .from("employee_time_off")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId),
  ]);
  if (employee.error) return refused("[time-off] addEmployeeTimeOff", employee.error, ADD_FAILED);
  if (!employee.data) return { ok: false as const, error: "Nepoznat zaposleni." };
  if (overlap.error) return refused("[time-off] addEmployeeTimeOff", overlap.error, ADD_FAILED);
  if ((overlap.data ?? []).length > 0) {
    return {
      ok: false as const,
      error: "Ta osoba već ima upisan odmor u tom periodu.",
    };
  }
  if ((total.count ?? 0) >= MAX_TIME_OFF_ROWS) {
    return {
      ok: false as const,
      error: "Upisano je previše odmora. Obrišite one koji više ne važe.",
    };
  }

  const { error } = await supabase.from("employee_time_off").insert({
    workspace_id: workspaceId,
    employee_id: id,
    start_date: startKey,
    end_date: endKey,
  });
  if (error) return refused("[time-off] addEmployeeTimeOff", error, ADD_FAILED);
  return {
    ok: true as const,
    timeOff: await readTimeOff(workspaceId, onlyEmployee ? id : undefined),
  };
};

/** Removes one period; `onlyEmployeeId` returns just that person's remaining ones. */
export const deleteEmployeeTimeOff = async (
  timeOffId: string,
  onlyEmployeeId = "",
) => {
  const { supabase, workspaceId, remapEmployee } = await adminWriteScope();
  const { error } = await supabase
    .from("employee_time_off")
    .delete()
    .eq("id", timeOffId)
    .eq("workspace_id", workspaceId);
  if (error) return refused("[time-off] deleteEmployeeTimeOff", error, REMOVE_FAILED);
  return {
    ok: true as const,
    timeOff: await readTimeOff(
      workspaceId,
      onlyEmployeeId ? remapEmployee(onlyEmployeeId) : undefined,
    ),
  };
};
