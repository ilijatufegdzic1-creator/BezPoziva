"use server";

import {
  type BusinessHours,
  CLOSED_DAY_PAST_MESSAGE,
  todayInSalon,
} from "@/lib/booking";
import { type ClientReminder, parseClientReminder } from "@/lib/client-reminder";
import {
  adminScope,
  adminWriteScope,
  revalidateIfCanonical,
} from "@/lib/admin/scope";
import { requireAdmin } from "@/lib/admin-session";
import {
  MIN_PASSWORD_LENGTH,
  hashPassword,
  verifyPassword,
} from "@/lib/password";
import { consumeRateLimit, RATE_LIMITED_MESSAGE } from "@/lib/rate-limit";
import { safeEqual } from "@/lib/signed-cookie";
import { createAdminClient } from "@/lib/supabase/admin";
import { telegramConnectUrl } from "@/lib/telegram-bot";
import { getSiteWorkspace } from "@/lib/tenant";
import {
  hoursInputError,
  hoursRowValues,
  readClosedDays,
  readSiteAppearance,
} from "@/lib/admin/catalog";

/** Login and notifications of a client's salon; null on our demos. */
const readSalonAccess = async () => {
  const site = await getSiteWorkspace();
  if (site.kind !== "client") return null;
  const { data, error } = await createAdminClient()
    .from("salon_accounts")
    .select("telegram_chat_ids, telegram_link_code")
    .eq("workspace_id", site.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return {
    telegramChats: Array.isArray(data?.telegram_chat_ids)
      ? data.telegram_chat_ids.length
      : 0,
    telegramUrl: await telegramConnectUrl(
      (data?.telegram_link_code as string | null) ?? "",
    ),
  };
};

/**
 * The „Podešavanja“ list and its sub-pages: what each row says about itself
 * (salon name, number of services, colours…) and the values the forms edit.
 */
export const getSettingsAdmin = async () => {
  const { supabase, workspaceId, isOwner, isDemo } = await adminScope();
  const [settings, access, services, categories, aboutImages] =
    await Promise.all([
      supabase
        .from("site_settings")
        .select(
          "salon_name, contact_phone, contact_email, address, client_reminder, background, accent, about_visible",
        )
        .eq("workspace_id", workspaceId)
        .maybeSingle(),
      readSalonAccess(),
      supabase
        .from("services")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", workspaceId),
      supabase
        .from("service_categories")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", workspaceId),
      supabase
        .from("site_about_images")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", workspaceId),
    ]);
  if (settings.error) throw new Error(settings.error.message);
  return {
    access,
    isOwner,
    isDemo,
    contact: {
      salonName: settings.data?.salon_name?.trim() ?? "",
      contactPhone: settings.data?.contact_phone?.trim() ?? "",
      contactEmail: settings.data?.contact_email?.trim() ?? "",
      address: settings.data?.address?.trim() ?? "",
    },
    clientReminder: parseClientReminder(settings.data?.client_reminder),
    summary: {
      services: services.count ?? 0,
      categories: categories.count ?? 0,
      background: (settings.data?.background as string | null) ?? "",
      accent: (settings.data?.accent as string | null) ?? "",
      aboutVisible: settings.data?.about_visible !== false,
      aboutImages: aboutImages.count ?? 0,
    },
  };
};
export type SettingsAdminData = Awaited<ReturnType<typeof getSettingsAdmin>>;

export const changeSalonPassword = async (current: string, next: string) => {
  await requireAdmin();
  const site = await getSiteWorkspace();
  if (site.kind !== "client") {
    return { ok: false as const, error: "Lozinka se menja na sajtu salona." };
  }
  if (!(await consumeRateLimit(`admin-password:${site.id}`, 10, 15 * 60))) {
    return { ok: false as const, error: RATE_LIMITED_MESSAGE };
  }
  if (next.length < MIN_PASSWORD_LENGTH || next.length > 200) {
    return {
      ok: false as const,
      error: `Nova lozinka mora imati najmanje ${MIN_PASSWORD_LENGTH} znakova.`,
    };
  }
  if (next !== next.trim()) {
    return {
      ok: false as const,
      error: "Lozinka ne sme da počinje ili da se završava razmakom.",
    };
  }

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("salon_accounts")
    .select("password_hash")
    .eq("workspace_id", site.id)
    .maybeSingle();
  if (error) return { ok: false as const, error: error.message };
  // Our master password also counts, so we can set one for an owner who is locked out.
  const master = process.env.OWNER_PASSWORD?.trim() ?? "";
  const currentOk =
    (master !== "" && safeEqual(current, master)) ||
    (await verifyPassword(current, data?.password_hash as string | null));
  if (!currentOk) {
    return { ok: false as const, error: "Trenutna lozinka nije tačna." };
  }

  const { error: updateError } = await supabase
    .from("salon_accounts")
    .update({
      password_hash: await hashPassword(next),
      updated_at: new Date().toISOString(),
    })
    .eq("workspace_id", site.id);
  if (updateError) return { ok: false as const, error: updateError.message };
  return { ok: true as const };
};
export const updateSalonHours = async (hours: BusinessHours[]) => {
  const hoursError = hoursInputError(hours);
  if (hoursError) return { ok: false as const, error: hoursError };
  const { supabase, workspaceId, isOwner } = await adminWriteScope();
  const { error } = await supabase.from("salon_hours").upsert(
    hours.map((item) => ({
      workspace_id: workspaceId,
      ...hoursRowValues(item),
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

export const updateClientReminder = async (value: ClientReminder) => {
  if (value !== "off" && value !== "2h" && value !== "24h") {
    return { ok: false as const, error: "Nepoznata opcija podsetnika." };
  }
  const { supabase, workspaceId } = await adminWriteScope();
  const { data, error } = await supabase
    .from("site_settings")
    .update({
      client_reminder: value,
      updated_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId)
    .select("client_reminder")
    .maybeSingle();

  if (error) return { ok: false as const, error: error.message };
  if (!data) {
    return { ok: false as const, error: "Podešavanja salona nisu pronađena." };
  }
  return {
    ok: true as const,
    clientReminder: parseClientReminder(data.client_reminder),
  };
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
