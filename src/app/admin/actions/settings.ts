"use server";

import {
  type BusinessHours,
  CLOSED_DAY_PAST_MESSAGE,
  todayInSalon,
} from "@/lib/booking";
import {
  adminScope,
  adminWriteScope,
  revalidateIfCanonical,
} from "@/lib/admin/scope";
import {
  getEmployees,
  hoursInputError,
  readClosedDays,
  readSalonHours,
  readSiteAppearance,
} from "@/lib/admin/catalog";

export const getSettingsAdmin = async () => {
  const { supabase, workspaceId } = await adminScope();
  const [employees, salonHours, closedDays, settings] = await Promise.all([
    getEmployees(workspaceId),
    readSalonHours(workspaceId),
    readClosedDays(workspaceId),
    supabase
      .from("site_settings")
      .select("salon_name, contact_phone, contact_email, address")
      .eq("workspace_id", workspaceId)
      .maybeSingle(),
  ]);
  if (settings.error) throw new Error(settings.error.message);
  return {
    employees,
    salonHours,
    closedDays,
    contact: {
      salonName: settings.data?.salon_name?.trim() ?? "",
      contactPhone: settings.data?.contact_phone?.trim() ?? "",
      contactEmail: settings.data?.contact_email?.trim() ?? "",
      address: settings.data?.address?.trim() ?? "",
    },
  };
};
export type SettingsAdminData = Awaited<ReturnType<typeof getSettingsAdmin>>;
export const updateSalonHours = async (hours: BusinessHours[]) => {
  const hoursError = hoursInputError(hours);
  if (hoursError) return { ok: false as const, error: hoursError };
  const { supabase, workspaceId, isOwner } = await adminWriteScope();
  const { error } = await supabase.from("salon_hours").upsert(
    hours.map((item) => ({
      workspace_id: workspaceId,
      day: item.day,
      enabled: item.enabled,
      start_time: item.start,
      end_time: item.end,
    })),
    { onConflict: "workspace_id,day" },
  );
  if (error) return { ok: false as const, error: error.message };
  revalidateIfCanonical(isOwner);
  return { ok: true as const };
};

export const addSalonClosedDay = async (dateKey: string) => {
  const { supabase, workspaceId, isOwner } = await adminWriteScope();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    return { ok: false as const, error: "Izaberite dan, mesec i godinu." };
  }
  if (dateKey < todayInSalon()) {
    return { ok: false as const, error: CLOSED_DAY_PAST_MESSAGE };
  }

  const { error } = await supabase.from("salon_closed_days").insert({
    workspace_id: workspaceId,
    closed_date: dateKey,
  });
  if (error) {
    if (error.code === "23505") {
      return { ok: false as const, error: "Taj dan je već dodat." };
    }
    return { ok: false as const, error: error.message };
  }
  revalidateIfCanonical(isOwner);
  return { ok: true as const, closedDays: await readClosedDays(workspaceId) };
};

export const deleteSalonClosedDay = async (dateKey: string) => {
  const { supabase, workspaceId, isOwner } = await adminWriteScope();
  const { error } = await supabase
    .from("salon_closed_days")
    .delete()
    .eq("workspace_id", workspaceId)
    .eq("closed_date", dateKey);
  if (error) return { ok: false as const, error: error.message };
  revalidateIfCanonical(isOwner);
  return { ok: true as const, closedDays: await readClosedDays(workspaceId) };
};
export const updateSalonContact = async (
  salonName: string,
  phone: string,
  address: string,
  email: string,
) => {
  const { supabase, workspaceId, isOwner } = await adminWriteScope();
  const { error } = await supabase
    .from("site_settings")
    .update({
      salon_name: salonName.trim(),
      contact_phone: phone.trim(),
      address: address.trim(),
      contact_email: email.trim(),
      updated_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId);

  if (error) return { ok: false as const, error: error.message };
  revalidateIfCanonical(isOwner);
  return { ok: true as const, appearance: await readSiteAppearance(workspaceId) };
};

export const updateAllowMultiService = async (allowMultiService: boolean) => {
  const { supabase, workspaceId, isOwner } = await adminWriteScope();
  const { error } = await supabase
    .from("site_settings")
    .update({
      allow_multi_service: allowMultiService,
      updated_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId);

  if (error) return { ok: false as const, error: error.message };
  revalidateIfCanonical(isOwner);
  return { ok: true as const, appearance: await readSiteAppearance(workspaceId) };
};
