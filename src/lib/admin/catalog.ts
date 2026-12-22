import "server-only";

import {
  type BusinessHours,
  type Service,
  type ServiceCategory,
  type TimeOff,
  type TimeOffRow,
  addCalendarDays,
  bookableSalonHours,
  clampHoursToSalon,
  hoursForEmployee,
  hoursFromRows,
  mapPromoDealRows,
  mapServiceRow,
  SERVICE_SELECT_COLUMNS,
  timeOffFromRows,
  toDateKey,
  toDateTime,
  todayInSalon,
} from "@/lib/booking";
import { refused } from "@/lib/refused";
import { fetchAllPages } from "@/lib/supabase/paginate";
import {
  type ClientLoyalty,
  type ClientLoyaltyRow,
  type LoyaltySettingsRow,
  clientLoyaltyFromRow,
  LOYALTY_SETTINGS_COLUMNS,
  loyaltySettingsFromRow,
} from "@/lib/loyalty";
import {
  appearanceFromRow,
  SITE_SETTINGS_ADMIN_COLUMNS,
  type SiteAppearance,
} from "@/lib/site-appearance";
import type { StaffSchedule } from "@/lib/day-grid";
import { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

export const MAX_EMPLOYEE_DESCRIPTION = 80;

const TIME_INPUT_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export const hoursInputError = (hours: BusinessHours[]) => {
  const days = new Set(hours.map((item) => item.day));
  const invalid =
    hours.length === 0 ||
    hours.length > 7 ||
    days.size !== hours.length ||
    hours.some(
      (item) =>
        !Number.isInteger(item.day) ||
        item.day < 0 ||
        item.day > 6 ||
        !TIME_INPUT_RE.test(item.start) ||
        !TIME_INPUT_RE.test(item.end) ||
        (item.enabled && item.start >= item.end),
    );
  if (invalid) return "Proverite radno vreme: početak mora biti pre kraja.";
  const badBreak = hours.some((item) => {
    const start = item.breakStart ?? "";
    const end = item.breakEnd ?? "";
    if (!start && !end) return false;
    return !TIME_INPUT_RE.test(start) || !TIME_INPUT_RE.test(end) || start >= end;
  });
  return badBreak ? "Proverite pauzu: početak mora biti pre kraja." : null;
};

/** The columns both hours tables share, from one day of the editor. */
export const hoursRowValues = (item: BusinessHours) => ({
  day: item.day,
  enabled: item.enabled,
  start_time: item.start,
  end_time: item.end,
  break_start: item.breakStart || null,
  break_end: item.breakEnd || null,
});

/**
 * Who works in the salon. `withArchived` adds those who no longer do, marked
 * `archived`: for what has passed, which still has to say their names.
 */
export const getEmployees = async (
  workspaceId: string,
  { withArchived = false }: { withArchived?: boolean } = {},
) => {
  const supabase = createAdminClient();
  let query = supabase
    .from("employees")
    .select("id, name, description, archived_at")
    .eq("workspace_id", workspaceId)
    .order("created_at");
  if (!withArchived) query = query.is("archived_at", null);
  const { data, error } = await query;

  if (error) throw new Error(error.message);
  return (data ?? []).map((item) => ({
    id: item.id as string,
    name: item.name as string,
    description: ((item.description as string | null) ?? "").trim(),
    archived: Boolean(item.archived_at),
  }));
};

export const getServiceCategories = async (workspaceId: string) => {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("service_categories")
    .select("id, name, sort_order")
    .eq("workspace_id", workspaceId)
    .order("sort_order")
    .order("name");

  if (error) throw new Error(error.message);
  return (data ?? []).map((item) => ({
    id: item.id as string,
    name: item.name as string,
    sortOrder: item.sort_order as number,
  })) satisfies ServiceCategory[];
};

export const categoryNameError = (error: { code?: string; message: string }) =>
  error.code === "23505"
    ? "Tip sa tim imenom već postoji."
    : refused("[services] category", error).error;

export const assertKnownCategory = async (
  supabase: AdminClient,
  workspaceId: string,
  category: string,
  allowName?: string,
) => {
  if (!category) return { ok: true as const };
  if (allowName && category === allowName.trim()) return { ok: true as const };
  const { data, error } = await supabase
    .from("service_categories")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("name", category)
    .maybeSingle();
  if (error) return refused("[catalog] assertKnownCategory", error);
  if (!data) return { ok: false as const, error: "Izaberite tip iz liste." };
  return { ok: true as const };
};

/** What the salon offers; `withArchived` as in getEmployees. */
export const getServices = async (
  workspaceId: string,
  { withArchived = false }: { withArchived?: boolean } = {},
) => {
  const supabase = createAdminClient();
  let query = supabase
    .from("services")
    .select(SERVICE_SELECT_COLUMNS)
    .eq("workspace_id", workspaceId)
    .order("sort_order")
    .order("created_at");
  if (!withArchived) query = query.is("archived_at", null);
  const { data, error } = await query;

  if (error) throw new Error(error.message);
  return (data ?? []).map((item) =>
    mapServiceRow(item as Parameters<typeof mapServiceRow>[0]),
  ) satisfies Service[];
};

export const mimeExtension = (type: string) => {
  if (type === "image/jpeg") return "jpg";
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  if (type === "image/svg+xml") return "svg";
  return null;
};

export const readSiteAppearance = async (
  workspaceId: string,
): Promise<SiteAppearance> => {
  const supabase = createAdminClient();
  const [{ data, error }, { data: dealRows, error: dealError }] =
    await Promise.all([
      supabase
        .from("site_settings")
        .select(SITE_SETTINGS_ADMIN_COLUMNS)
        .eq("workspace_id", workspaceId)
        .maybeSingle(),
      supabase
        .from("promo_deals")
        .select("service_id, price, weekdays")
        .eq("workspace_id", workspaceId),
    ]);
  if (error) throw new Error(error.message);
  if (dealError) throw new Error(dealError.message);
  return appearanceFromRow(data, mapPromoDealRows(dealRows));
};

export const readSalonHours = async (workspaceId: string) => {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("salon_hours")
    .select("day, enabled, start_time, end_time, break_start, break_end")
    .eq("workspace_id", workspaceId);
  if (error) throw new Error(error.message);
  return hoursFromRows(data ?? []);
};

export const mapClosedDate = (value: unknown) => String(value).slice(0, 10);

/**
 * Working hours per employee (already capped by the salon's own hours, the
 * same way booking caps them) plus the salon's closed days: what the admin
 * day grid shades as "not working".
 */
export const readStaffSchedule = async (
  workspaceId: string,
): Promise<StaffSchedule> => {
  const supabase = createAdminClient();
  const [
    { data: staffRows, error: staffError },
    { data: salonRows, error: salonError },
    { data: closedRows, error: closedError },
  ] = await Promise.all([
    supabase
      .from("employees")
      .select(
        "id, employee_hours(employee_id, day, enabled, start_time, end_time, break_start, break_end), employee_time_off(start_date, end_date)",
      )
      .eq("workspace_id", workspaceId),
    supabase
      .from("salon_hours")
      .select("day, enabled, start_time, end_time, break_start, break_end")
      .eq("workspace_id", workspaceId),
    supabase
      .from("salon_closed_days")
      .select("closed_date")
      .eq("workspace_id", workspaceId),
  ]);
  if (staffError) throw new Error(staffError.message);
  if (salonError) throw new Error(salonError.message);
  if (closedError) throw new Error(closedError.message);

  const salonHours = bookableSalonHours(salonRows ?? []);
  const hoursByEmployee: Record<string, BusinessHours[]> = {};
  const timeOffByEmployee: Record<string, TimeOff[]> = {};
  for (const row of (staffRows ?? []) as Array<{
    id: string;
    employee_hours: Parameters<typeof hoursForEmployee>[0] | null;
    employee_time_off: TimeOffRow[] | null;
  }>) {
    hoursByEmployee[row.id] = clampHoursToSalon(
      hoursForEmployee(row.employee_hours ?? [], row.id),
      salonHours,
    );
    // Every period, past ones too: the calendar also shows days that passed.
    const timeOff = timeOffFromRows(row.employee_time_off, "");
    if (timeOff.length > 0) timeOffByEmployee[row.id] = timeOff;
  }
  return {
    hoursByEmployee,
    salonHours,
    closedDays: (closedRows ?? []).map((item) => mapClosedDate(item.closed_date)),
    timeOffByEmployee,
  };
};

/** One employee's time off (odmor) as the „Radno vreme“ page lists it. */
export type TimeOffEntry = {
  id: string;
  employeeId: string;
  employeeName: string;
  start: string;
  end: string;
  /** Appointments still ahead that already sit in the period. */
  booked: number;
};

/**
 * Time off that is not over yet, earliest first; only `employeeId`'s when
 * given. Each period says how many appointments are still booked inside it.
 */
export const readTimeOff = async (
  workspaceId: string,
  employeeId?: string,
): Promise<TimeOffEntry[]> => {
  const supabase = createAdminClient();
  const today = todayInSalon();
  let query = supabase
    .from("employee_time_off")
    .select("id, employee_id, start_date, end_date, employees!inner(name)")
    .eq("workspace_id", workspaceId)
    .is("employees.archived_at", null)
    .gte("end_date", today)
    .order("start_date")
    .order("created_at");
  if (employeeId) query = query.eq("employee_id", employeeId);
  const { data, error } = await query;
  if (error) throw new Error(error.message);

  const entries = (
    (data ?? []) as unknown as Array<{
      id: string;
      employee_id: string;
      start_date: string;
      end_date: string;
      employees: { name: string } | { name: string }[] | null;
    }>
  ).map((row) => {
    const person = Array.isArray(row.employees) ? row.employees[0] : row.employees;
    return {
      id: row.id,
      employeeId: row.employee_id,
      employeeName: person?.name ?? "",
      start: mapClosedDate(row.start_date),
      end: mapClosedDate(row.end_date),
      booked: 0,
    };
  });
  if (entries.length === 0) return entries;

  const lastDay = entries.reduce(
    (max, item) => (item.end > max ? item.end : max),
    today,
  );
  const rows = await fetchAllPages((from, to) =>
    supabase
      .from("appointments")
      .select("id, staff_id, start_time")
      .eq("workspace_id", workspaceId)
      .in("staff_id", [...new Set(entries.map((item) => item.employeeId))])
      .in("status", ["pending", "confirmed"])
      // Only what is still ahead: nothing is left to move in the hours that passed.
      .gte("start_time", new Date().toISOString())
      .lt("start_time", toDateTime(addCalendarDays(lastDay, 1), "00:00").toISOString())
      .order("start_time")
      .order("id")
      .range(from, to),
  );
  for (const row of rows as Array<{ staff_id: string; start_time: string }>) {
    const dateKey = toDateKey(new Date(row.start_time));
    for (const entry of entries) {
      if (
        entry.employeeId === row.staff_id &&
        entry.start <= dateKey &&
        dateKey <= entry.end
      ) {
        entry.booked += 1;
      }
    }
  }
  return entries;
};

/**
 * Days that are not working days for the statistics: the salon's closed days
 * and, when one employee is looked at, every day of that person's time off
 * (odmor) up to today.
 */
export const readDaysOff = async (
  workspaceId: string,
  employeeId: string | null,
) => {
  const closedDays = await readClosedDays(workspaceId);
  if (!employeeId) return closedDays;
  const { data, error } = await createAdminClient()
    .from("employee_time_off")
    .select("start_date, end_date")
    .eq("workspace_id", workspaceId)
    .eq("employee_id", employeeId);
  if (error) throw new Error(error.message);
  const today = todayInSalon();
  const days = new Set(closedDays);
  for (const item of timeOffFromRows(data as TimeOffRow[] | null, "")) {
    const last = item.end < today ? item.end : today;
    for (let day = item.start; day <= last; day = addCalendarDays(day, 1)) {
      days.add(day);
    }
  }
  return [...days].sort();
};

export const readClosedDays = async (workspaceId: string) => {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("salon_closed_days")
    .select("closed_date")
    .eq("workspace_id", workspaceId)
    .order("closed_date");
  if (error) throw new Error(error.message);
  return (data ?? []).map((item) => mapClosedDate(item.closed_date));
};

export const fetchClientLoyalty = async (
  supabase: AdminClient,
  workspaceId: string,
  phoneKeys: string[],
) => {
  const result = new Map<string, ClientLoyalty>();
  const keys = [...new Set(phoneKeys.filter(Boolean))];
  if (keys.length === 0) return result;
  const { data, error } = await supabase.rpc("client_loyalty", {
    p_workspace_id: workspaceId,
    p_phone_keys: keys,
  });
  if (error) throw new Error(error.message);
  for (const row of (data ?? []) as ClientLoyaltyRow[]) {
    result.set(row.phone_key, clientLoyaltyFromRow(row));
  }
  return result;
};

export const readLoyaltySettings = async (
  supabase: AdminClient,
  workspaceId: string,
) => {
  const { data, error } = await supabase
    .from("site_settings")
    .select(LOYALTY_SETTINGS_COLUMNS)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return loyaltySettingsFromRow(data as LoyaltySettingsRow | null);
};
