import "server-only";

import {
  type BusinessHours,
  type Service,
  type ServiceCategory,
  bookableSalonHours,
  clampHoursToSalon,
  hoursForEmployee,
  hoursFromRows,
  mapPromoDealRows,
  mapServiceRow,
  SERVICE_SELECT_COLUMNS,
} from "@/lib/booking";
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

export const getEmployees = async (workspaceId: string) => {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("employees")
    .select("id, name, description")
    .eq("workspace_id", workspaceId)
    .order("created_at");

  if (error) throw new Error(error.message);
  return (data ?? []).map((item) => ({
    id: item.id as string,
    name: item.name as string,
    description: ((item.description as string | null) ?? "").trim(),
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
  error.code === "23505" ? "Tip sa tim imenom već postoji." : error.message;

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
  if (error) return { ok: false as const, error: error.message };
  if (!data) return { ok: false as const, error: "Izaberite tip iz liste." };
  return { ok: true as const };
};

export const getServices = async (workspaceId: string) => {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("services")
    .select(SERVICE_SELECT_COLUMNS)
    .eq("workspace_id", workspaceId)
    .order("sort_order")
    .order("created_at");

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
      .select("id, employee_hours(employee_id, day, enabled, start_time, end_time, break_start, break_end)")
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
  for (const row of (staffRows ?? []) as Array<{
    id: string;
    employee_hours: Parameters<typeof hoursForEmployee>[0] | null;
  }>) {
    hoursByEmployee[row.id] = clampHoursToSalon(
      hoursForEmployee(row.employee_hours ?? [], row.id),
      salonHours,
    );
  }
  return {
    hoursByEmployee,
    salonHours,
    closedDays: (closedRows ?? []).map((item) => mapClosedDate(item.closed_date)),
  };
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
