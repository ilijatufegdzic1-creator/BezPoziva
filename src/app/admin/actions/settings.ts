"use server";

import {
  type BusinessHours,
  CLOSED_DAY_PAST_MESSAGE,
  todayInSalon,
} from "@/lib/booking";
import type { BookingAutomation } from "@/lib/booking-automation";
import {
  REVIEW_SETTINGS_COLUMNS,
  parseReviewDelay,
  reviewSettingsFromRow,
} from "@/lib/booking-rules";
import { confirmWaitingReservations } from "@/lib/confirm-waiting";
import { ADD_FAILED, refused, REMOVE_FAILED } from "@/lib/refused";
import { reportError } from "@/lib/report-error";
import {
  type StaffPermissions,
  parseStaffPermissions,
} from "@/lib/staff-access";
import { type ClientReminder, parseClientReminder } from "@/lib/client-reminder";
import {
  normalizeGoogleReview,
  normalizeInstagram,
} from "@/lib/salon-links";
import { readSalonOptions } from "@/lib/salon-options-data";
import {
  SLOT_RULES_COLUMNS,
  type SlotRules,
  slotRulesFromRow,
  slotRulesToRow,
} from "@/lib/slot-rules";
import {
  adminScope,
  adminWriteScope,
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
  const [settings, access, services, categories, aboutImages, options] =
    await Promise.all([

      supabase
        .from("site_settings")
        .select(
          `salon_name, contact_phone, contact_email, address, client_reminder, background, accent, about_visible, staff_permissions, ${REVIEW_SETTINGS_COLUMNS}`,
        )
        .eq("workspace_id", workspaceId)
        .maybeSingle(),
      readSalonAccess(),
      supabase
        .from("services")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", workspaceId)
        .is("archived_at", null),
      supabase
        .from("service_categories")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", workspaceId),
      supabase
        .from("site_about_images")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", workspaceId),
      readSalonOptions(workspaceId),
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
      instagramUrl: options.links.instagramUrl,
    },
    googleReviewUrl: options.links.googleReviewUrl,
    slotRules: options.rules,
    clientReminder: parseClientReminder(settings.data?.client_reminder),
    reviews: reviewSettingsFromRow(settings.data),
    staffPermissions: parseStaffPermissions(
      (settings.data as { staff_permissions?: unknown } | null)
        ?.staff_permissions,
    ),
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
  if (error) return refused("[settings] changeSalonPassword", error);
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
  if (updateError) return refused("[settings] changeSalonPassword", updateError);
  return { ok: true as const };
};
export const updateSalonHours = async (hours: BusinessHours[]) => {
  const hoursError = hoursInputError(hours);
  if (hoursError) return { ok: false as const, error: hoursError };
  const { supabase, workspaceId } = await adminWriteScope();
  const { error } = await supabase.from("salon_hours").upsert(
    hours.map((item) => ({
      workspace_id: workspaceId,
      ...hoursRowValues(item),
    })),
    { onConflict: "workspace_id,day" },
  );
  if (error) return refused("[settings] updateSalonHours", error);
  return { ok: true as const };
};

export const addSalonClosedDay = async (dateKey: string) => {
  const { supabase, workspaceId } = await adminWriteScope();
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
    return refused("[settings] addSalonClosedDay", error, ADD_FAILED);
  }
  return { ok: true as const, closedDays: await readClosedDays(workspaceId) };
};

export const deleteSalonClosedDay = async (dateKey: string) => {
  const { supabase, workspaceId } = await adminWriteScope();
  const { error } = await supabase
    .from("salon_closed_days")
    .delete()
    .eq("workspace_id", workspaceId)
    .eq("closed_date", dateKey);
  if (error) return refused("[settings] deleteSalonClosedDay", error, REMOVE_FAILED);
  return { ok: true as const, closedDays: await readClosedDays(workspaceId) };
};
export const updateSalonContact = async (
  salonName: string,
  phone: string,
  address: string,
  email: string,
  instagram: string,
) => {
  const instagramUrl = normalizeInstagram(instagram);
  if (instagramUrl === null) {
    return {
      ok: false as const,
      error: "Upišite Instagram ime, na primer @salon, ili link profila.",
    };
  }
  const { supabase, workspaceId } = await adminWriteScope();
  const { error } = await supabase
    .from("site_settings")
    .update({
      salon_name: salonName.trim(),
      contact_phone: phone.trim(),
      address: address.trim(),
      contact_email: email.trim(),
      instagram_url: instagramUrl,
      updated_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId);

  if (error) return refused("[settings] updateSalonContact", error);
  return {
    ok: true as const,
    appearance: await readSiteAppearance(workspaceId),
    instagramUrl,
  };
};

/** Where clients can leave a public review after they rate their visit. */
export const updateGoogleReviewLink = async (value: string) => {
  const googleReviewUrl = normalizeGoogleReview(value);
  if (googleReviewUrl === null) {
    return {
      ok: false as const,
      error: "Ovo nije Google link. Kopirajte ga sa svog Google profila.",
    };
  }
  const { supabase, workspaceId } = await adminWriteScope();
  const { data, error } = await supabase
    .from("site_settings")
    .update({
      google_review_url: googleReviewUrl,
      updated_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId)
    .select("workspace_id")
    .maybeSingle();
  if (error) return refused("[settings] updateGoogleReviewLink", error);
  if (!data) return settingsNotFound;
  return { ok: true as const, googleReviewUrl };
};

/** „Pravila zakazivanja“: only the rules that are passed change. */
export const updateSlotRules = async (input: Partial<SlotRules>) => {
  const patch = slotRulesToRow(input);
  const keys = Object.keys(patch);
  if (keys.length === 0) {
    return { ok: false as const, error: "Nema šta da se sačuva." };
  }
  // Reading a value back gives the same one only when it is a known choice.
  const known = slotRulesToRow(slotRulesFromRow(patch));
  if (keys.some((key) => known[key] !== patch[key])) {
    return { ok: false as const, error: "Nepoznato pravilo zakazivanja." };
  }
  const { supabase, workspaceId } = await adminWriteScope();
  const { data, error } = await supabase
    .from("site_settings")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("workspace_id", workspaceId)
    .select(SLOT_RULES_COLUMNS)
    .maybeSingle();
  if (error) return refused("[settings] updateSlotRules", error);
  if (!data) return settingsNotFound;
  return {
    ok: true as const,
    rules: slotRulesFromRow(data as unknown as Record<string, unknown>),
  };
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

  if (error) return refused("[settings] updateClientReminder", error);
  if (!data) {
    return { ok: false as const, error: "Podešavanja salona nisu pronađena." };
  }
  return {
    ok: true as const,
    clientReminder: parseClientReminder(data.client_reminder),
  };
};

const settingsNotFound = {
  ok: false as const,
  error: "Podešavanja salona nisu pronađena.",
};

/**
 * „Zaposleni i pristup“: what employees see and may do on their own page.
 * The whole set is sent and stored each time; whatever is not a known
 * permission is dropped on the way in.
 */
export const updateStaffPermissions = async (input: StaffPermissions) => {
  const permissions = parseStaffPermissions(input);
  // Read fresh on every request of an employee's page; nothing public.
  const { supabase, workspaceId } = await adminWriteScope({ publicData: false });
  const { data, error } = await supabase
    .from("site_settings")
    .update({
      staff_permissions: permissions,
      updated_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId)
    .select("staff_permissions")
    .maybeSingle();
  if (error) return refused("[settings] updateStaffPermissions", error);
  if (!data) return settingsNotFound;
  return {
    ok: true as const,
    permissions: parseStaffPermissions(data.staff_permissions),
  };
};

/** „Ocene“: whether clients are asked to rate, and how long after the visit. */
export const updateReviewSettings = async (input: {
  enabled?: boolean;
  delayHours?: number;
}) => {
  const patch: Record<string, boolean | number | string> = {};
  if (typeof input.enabled === "boolean") patch.reviews_enabled = input.enabled;
  if (input.delayHours !== undefined) {
    const delay = parseReviewDelay(input.delayHours);
    if (delay === null) {
      return { ok: false as const, error: "Nepoznato vreme slanja." };
    }
    patch.review_delay_hours = delay;
  }
  if (Object.keys(patch).length === 0) {
    return { ok: false as const, error: "Nema šta da se sačuva." };
  }
  const { supabase, workspaceId } = await adminWriteScope({ publicData: false });
  const { data, error } = await supabase
    .from("site_settings")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("workspace_id", workspaceId)
    .select(REVIEW_SETTINGS_COLUMNS)
    .maybeSingle();
  if (error) return refused("[settings] updateReviewSettings", error);
  if (!data) return settingsNotFound;
  return {
    ok: true as const,
    reviews: reviewSettingsFromRow(data as unknown as Record<string, unknown>),
  };
};

/**
 * The two switches on the waiting-reservations page. „Uvek potvrdi“ decides
 * whether an online booking is confirmed at once; „Zaposlenog biram sam“
 * (only with the first one on) leaves the choice of employee to the owner.
 * Only the switch that is passed changes.
 */
export const updateBookingAutomation = async (input: {
  autoConfirm?: boolean;
  manualStaffChoice?: boolean;
}) => {
  const patch: {
    auto_confirm?: boolean;
    manual_staff_choice?: boolean;
    updated_at: string;
  } = { updated_at: new Date().toISOString() };
  if (typeof input.autoConfirm === "boolean") {
    patch.auto_confirm = input.autoConfirm;
  }
  if (typeof input.manualStaffChoice === "boolean") {
    patch.manual_staff_choice = input.manualStaffChoice;
  }
  if (patch.auto_confirm === undefined && patch.manual_staff_choice === undefined) {
    return { ok: false as const, error: "Nema šta da se sačuva." };
  }
  // Bookings read the switches fresh, so the public cache has nothing to drop.
  const { supabase, workspaceId, isOwner } = await adminWriteScope({
    publicData: false,
  });
  const { data, error } = await supabase
    .from("site_settings")
    .update(patch)
    .eq("workspace_id", workspaceId)
    .select("auto_confirm, manual_staff_choice")
    .maybeSingle();

  if (error) return refused("[settings] updateBookingAutomation", error);
  if (!data) {
    return { ok: false as const, error: "Podešavanja salona nisu pronađena." };
  }
  const automation: BookingAutomation = {
    autoConfirm: data.auto_confirm === true,
    manualStaffChoice: data.manual_staff_choice === true,
  };

  // Turning „Uvek potvrdi“ on also confirms what is already waiting.
  let waiting = { confirmed: 0, left: 0 };
  if (input.autoConfirm === true && automation.autoConfirm) {
    try {
      waiting = await confirmWaitingReservations(supabase, workspaceId, {
        manualStaffChoice: automation.manualStaffChoice,
        // A guest's sandbox holds copies of demo bookings; nobody is emailed.
        sendEmail: isOwner,
      });
    } catch (confirmError) {
      reportError("[booking automation] confirm waiting", confirmError);
    }
  }
  return { ok: true as const, automation, waiting };
};

export const updateAllowMultiService = async (allowMultiService: boolean) => {
  const { supabase, workspaceId } = await adminWriteScope();
  const { error } = await supabase
    .from("site_settings")
    .update({
      allow_multi_service: allowMultiService,
      updated_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId);

  if (error) return refused("[settings] updateAllowMultiService", error);
  return { ok: true as const, appearance: await readSiteAppearance(workspaceId) };
};
