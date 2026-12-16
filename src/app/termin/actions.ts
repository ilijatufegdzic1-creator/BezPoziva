"use server";

import { after } from "next/server";
import {
  type Appointment,
  type AppointmentStatus,
  BOOKING_HORIZON_MESSAGE,
  isWithinBookingHorizon,
  normalizeDateKey,
  toDateTime,
} from "@/lib/booking";
import { expireUnconfirmedAppointments } from "@/lib/expire-pending";
import { getAppOrigin } from "@/lib/manage-token";
import {
  formatTelegramBooking,
} from "@/lib/notify";
import { notifySalonTelegram } from "@/lib/salon-notify";
import {
  type TelegramKeyboard,
  CHANGE_REQUEST_TITLE,
  pendingKeyboard,
} from "@/lib/telegram-actions";
import { consumeRateLimit, RATE_LIMITED_MESSAGE } from "@/lib/rate-limit";
import {
  appointmentDuration,
  loadSchedulingCatalog,
  moveAppointment,
  offeringCandidateIds,
  slotsForAppointment,
} from "@/lib/scheduling";
import { createAdminClient } from "@/lib/supabase/admin";

const MANAGE_COLUMNS =
  "id, workspace_id, client_name, phone, email, service_id, staff_id, start_time, end_time, note, status, client_reschedule_requested, manage_token";

export type ManagedAppointmentView = {
  clientName: string;
  serviceName: string;
  staffName: string | null;
  startTime: string;
  endTime: string;
  note: string;
  status: AppointmentStatus;
  clientRescheduleRequested: boolean;
  salonName: string;
  canCancel: boolean;
  canRequestChange: boolean;
};

type ManageRow = {
  id: string;
  workspace_id: string;
  client_name: string;
  phone: string;
  email: string;
  service_id: string;
  staff_id: string | null;
  start_time: string;
  end_time: string;
  note: string | null;
  status: string;
  client_reschedule_requested: boolean | null;
  manage_token: string | null;
};

const normalizeToken = (token: string) => token.trim();

const failure = (scope: string, error: unknown, message: string) => {
  console.error(`[termin] ${scope}`, error);
  return { ok: false as const, error: message };
};

const isFutureStart = (startIso: string) =>
  new Date(startIso).getTime() > Date.now();

const mapManagedAppointment = (row: ManageRow): Appointment => ({
  id: row.id,
  clientName: row.client_name,
  phone: row.phone ?? "",
  email: row.email ?? "",
  serviceId: row.service_id,
  serviceIds: [row.service_id],
  staffId: row.staff_id,
  startTime: row.start_time,
  endTime: row.end_time,
  note: row.note ?? "",
  status: row.status as AppointmentStatus,
  clientRescheduleRequested: Boolean(row.client_reschedule_requested),
});

const linkedServiceIds = async (
  supabase: ReturnType<typeof createAdminClient>,
  appointmentId: string,
  fallbackId: string,
) => {
  const { data, error } = await supabase
    .from("appointment_services")
    .select("service_id, sort_order")
    .eq("appointment_id", appointmentId)
    .order("sort_order");
  if (error) throw new Error(error.message);
  const ids = (data ?? []).map((item) => item.service_id as string);
  return ids.length > 0 ? ids : [fallbackId];
};

const serviceNamesByIds = async (
  supabase: ReturnType<typeof createAdminClient>,
  serviceIds: string[],
) => {
  if (serviceIds.length === 0) return "Usluga";
  const { data, error } = await supabase
    .from("services")
    .select("id, name")
    .in("id", serviceIds);
  if (error) throw new Error(error.message);
  const names = serviceIds
    .map((id) => (data ?? []).find((item) => item.id === id)?.name)
    .filter((name): name is string => Boolean(name));
  return names.length > 0 ? names.join(" + ") : "Usluga";
};

const loadRowByToken = async (token: string) => {
  const normalized = normalizeToken(token);
  if (!normalized) return null;
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("appointments")
    .select(MANAGE_COLUMNS)
    .eq("manage_token", normalized)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return { supabase, row: data as ManageRow };
};

const toManagedView = async (
  supabase: ReturnType<typeof createAdminClient>,
  row: ManageRow,
): Promise<ManagedAppointmentView> => {
  const serviceIds = await linkedServiceIds(supabase, row.id, row.service_id);
  const [serviceName, employee, settings] = await Promise.all([
    serviceNamesByIds(supabase, serviceIds),
    row.staff_id
      ? supabase
          .from("employees")
          .select("name")
          .eq("id", row.staff_id)
          .maybeSingle()
          .then((result) => result.data)
      : Promise.resolve(null),
    supabase
      .from("site_settings")
      .select("salon_name")
      .eq("workspace_id", row.workspace_id)
      .maybeSingle()
      .then((result) => result.data),
  ]);

  const status = row.status as AppointmentStatus;
  const future = isFutureStart(row.start_time);
  const canCancel =
    future && (status === "confirmed" || status === "pending");
  const canRequestChange = future && status === "confirmed";

  return {
    clientName: row.client_name,
    serviceName,
    staffName: (employee?.name as string | undefined) ?? null,
    startTime: row.start_time,
    endTime: row.end_time,
    note: row.note ?? "",
    status,
    clientRescheduleRequested: Boolean(row.client_reschedule_requested),
    salonName: ((settings?.salon_name as string | null) ?? "").trim() || "Salon",
    canCancel,
    canRequestChange,
  };
};

const notifyOwner = (
  workspaceId: string,
  title: string,
  input: {
    clientName: string;
    phone: string;
    email: string;
    serviceName: string;
    startTime: string;
    note?: string;
    staffName?: string;
  },
  keyboard?: TelegramKeyboard,
) => {
  after(() =>
    notifySalonTelegram(
      workspaceId,
      formatTelegramBooking(title, input),
      keyboard,
    ),
  );
};

export const getManagedAppointment = async (token: string) => {
  try {
    const loaded = await loadRowByToken(token);
    if (!loaded) {
      return { ok: false as const, error: "Link nije važeći." };
    }
    await expireUnconfirmedAppointments(
      loaded.row.workspace_id,
      loaded.supabase,
    );
    const refreshed = await loadRowByToken(token);
    if (!refreshed) {
      return { ok: false as const, error: "Link nije važeći." };
    }
    const appointment = await toManagedView(refreshed.supabase, refreshed.row);
    return { ok: true as const, appointment };
  } catch (error) {
    return failure("load", error, "Greška pri učitavanju.");
  }
};

export const cancelByManageToken = async (token: string) => {
  try {
    if (!(await consumeRateLimit("manage", 20, 60 * 60))) {
      return { ok: false as const, error: RATE_LIMITED_MESSAGE };
    }
    const loaded = await loadRowByToken(token);
    if (!loaded) {
      return { ok: false as const, error: "Link nije važeći." };
    }
    const { supabase, row } = loaded;
    const status = row.status as AppointmentStatus;
    if (status === "cancelled") {
      return { ok: true as const };
    }
    if (
      !isFutureStart(row.start_time) ||
      (status !== "confirmed" && status !== "pending")
    ) {
      return {
        ok: false as const,
        error: "Ovaj termin više nije moguće otkazati.",
      };
    }

    const { data, error } = await supabase
      .from("appointments")
      .update({ status: "cancelled", client_reschedule_requested: false })
      .eq("id", row.id)
      .eq("manage_token", normalizeToken(token))
      .in("status", ["confirmed", "pending"])
      .select("id");
    if (error) return failure("cancel", error, "Greška pri otkazivanju.");
    if (!data?.length) {
      return {
        ok: false as const,
        error: "Ovaj termin više nije moguće otkazati.",
      };
    }

    const serviceIds = await linkedServiceIds(supabase, row.id, row.service_id);
    const [serviceName, employee] = await Promise.all([
      serviceNamesByIds(supabase, serviceIds),
      row.staff_id
        ? supabase
            .from("employees")
            .select("name")
            .eq("id", row.staff_id)
            .maybeSingle()
            .then((result) => result.data)
        : Promise.resolve(null),
    ]);

    notifyOwner(row.workspace_id, "Klijent je otkazao termin", {
      clientName: row.client_name,
      phone: row.phone,
      email: row.email,
      serviceName,
      startTime: row.start_time,
      note: row.note ?? "",
      staffName: (employee?.name as string | undefined) ?? undefined,
    });

    return { ok: true as const };
  } catch (error) {
    return failure("cancel", error, "Greška pri otkazivanju.");
  }
};

export const getChangeSlots = async (token: string, date: string) => {
  try {
    const dateKey = normalizeDateKey(date);
    if (!dateKey) return { ok: false as const, error: "Izaberite datum." };
    if (!isWithinBookingHorizon(dateKey)) {
      return { ok: false as const, error: BOOKING_HORIZON_MESSAGE };
    }
    const loaded = await loadRowByToken(token);
    if (!loaded) return { ok: false as const, error: "Link nije važeći." };
    const { supabase, row } = loaded;
    if (row.status !== "confirmed" || !isFutureStart(row.start_time)) {
      return {
        ok: false as const,
        error: "Promena nije dostupna za ovaj termin.",
      };
    }
    await expireUnconfirmedAppointments(row.workspace_id, supabase);
    const serviceIds = await linkedServiceIds(supabase, row.id, row.service_id);
    const appointment: Appointment = {
      ...mapManagedAppointment(row),
      serviceIds,
    };
    const catalog = await loadSchedulingCatalog(
      supabase,
      row.workspace_id,
      dateKey,
    );
    return {
      ok: true as const,
      slots: slotsForAppointment(appointment, dateKey, catalog),
    };
  } catch (error) {
    return failure("slots", error, "Greška pri učitavanju termina.");
  }
};

export const requestChangeByManageToken = async (
  token: string,
  date: string,
  slot: string,
) => {
  try {
    const dateKey = normalizeDateKey(date);
    if (!dateKey) return { ok: false as const, error: "Izaberite datum." };
    if (!isWithinBookingHorizon(dateKey)) {
      return { ok: false as const, error: BOOKING_HORIZON_MESSAGE };
    }
    const slotValue = slot.trim();
    if (!slotValue) return { ok: false as const, error: "Izaberite termin." };
    if (!(await consumeRateLimit("manage", 20, 60 * 60))) {
      return { ok: false as const, error: RATE_LIMITED_MESSAGE };
    }

    const loaded = await loadRowByToken(token);
    if (!loaded) return { ok: false as const, error: "Link nije važeći." };
    const { supabase, row } = loaded;
    if (row.status !== "confirmed" || !isFutureStart(row.start_time)) {
      return {
        ok: false as const,
        error: "Promena nije dostupna za ovaj termin.",
      };
    }

    await expireUnconfirmedAppointments(row.workspace_id, supabase);
    const serviceIds = await linkedServiceIds(supabase, row.id, row.service_id);
    const appointment: Appointment = {
      ...mapManagedAppointment(row),
      serviceIds,
    };
    const catalog = await loadSchedulingCatalog(
      supabase,
      row.workspace_id,
      dateKey,
    );
    const available = slotsForAppointment(appointment, dateKey, catalog);
    if (!available.includes(slotValue)) {
      return { ok: false as const, error: "Termin više nije slobodan." };
    }

    const start = toDateTime(dateKey, slotValue);
    if (Number.isNaN(start.getTime())) {
      return { ok: false as const, error: "Izaberite termin." };
    }
    const end = new Date(
      start.getTime() + appointmentDuration(appointment, catalog) * 60 * 1000,
    );

    const outcome = await moveAppointment(supabase, {
      id: row.id,
      workspaceId: row.workspace_id,
      start,
      end,
      candidateIds: offeringCandidateIds(appointment, catalog, dateKey, start, end),
      clientRequest: true,
    });
    if (outcome === "slot_taken") {
      return { ok: false as const, error: "Termin više nije slobodan." };
    }
    if (outcome === "not_confirmed") {
      return {
        ok: false as const,
        error: "Promena nije dostupna za ovaj termin.",
      };
    }

    const [serviceName, employee] = await Promise.all([
      serviceNamesByIds(supabase, serviceIds),
      row.staff_id
        ? supabase
            .from("employees")
            .select("name")
            .eq("id", row.staff_id)
            .maybeSingle()
            .then((result) => result.data)
        : Promise.resolve(null),
    ]);

    // The new time waits for the owner, who answers with the buttons.
    notifyOwner(
      row.workspace_id,
      CHANGE_REQUEST_TITLE,
      {
        clientName: row.client_name,
        phone: row.phone,
        email: row.email,
        serviceName,
        startTime: start.toISOString(),
        note: row.note ?? "",
        staffName: (employee?.name as string | undefined) ?? undefined,
      },
      pendingKeyboard(row.id, await getAppOrigin()),
    );

    return { ok: true as const };
  } catch (error) {
    return failure("change", error, "Greška pri slanju zahteva.");
  }
};
