"use server";

import { after } from "next/server";
import {
  type Appointment,
  type AppointmentStatus,
  bookingHorizonMessage,
  formatTime,
  isWithinBookingHorizon,
  normalizeDateKey,
  toDateKey,
  toDateTime,
} from "@/lib/booking";
import {
  readOpenChange,
  removeWaitingChange,
  requestAppointmentChange,
} from "@/lib/appointment-change-data";
import { expireUnconfirmedAppointments } from "@/lib/expire-pending";
import { loadManagedAppointment } from "@/lib/managed-appointment";
import { saveReview } from "@/lib/appointment-review";
import { cancelBlockFor } from "@/lib/booking-rules-data";
import { sendConfirmedEmail } from "@/lib/confirm-appointment";
import { getAppOrigin } from "@/lib/manage-token";
import {
  formatTelegramBooking,
} from "@/lib/notify";
import { reportError } from "@/lib/report-error";
import { recordAppointmentEvent } from "@/lib/salon-events-data";
import { readSalonOptions } from "@/lib/salon-options-data";
import { fetchSiteAppearanceByWorkspace } from "@/lib/site-appearance";
import { cancelNoticeMessage, withinCancelNotice } from "@/lib/slot-rules";
import { notifySalonTelegram } from "@/lib/salon-notify";
import type { TelegramKind } from "@/lib/telegram-notify";
import { isRealSalon, staffChoicesFor } from "@/lib/staff-choice";
import {
  type TelegramKeyboard,
  calendarLinkKeyboard,
  CHANGE_REQUEST_TITLE,
  CHANGE_WITHDRAWN_TITLE,
  CLIENT_MOVED_TITLE,
  pendingKeyboard,
  staffChoiceKeyboard,
} from "@/lib/telegram-actions";
import { consumeRateLimit, RATE_LIMITED_MESSAGE } from "@/lib/rate-limit";
import {
  appointmentDuration,
  loadSchedulingCatalog,
  offeringCandidateIds,
  slotsForAppointment,
} from "@/lib/scheduling";
import { createAdminClient } from "@/lib/supabase/admin";

const MANAGE_COLUMNS =
  "id, workspace_id, client_name, phone, phone_key, email, service_id, staff_id, start_time, end_time, note, status, client_reschedule_requested, manage_token";

type ManageRow = {
  id: string;
  workspace_id: string;
  client_name: string;
  phone: string;
  phone_key: string | null;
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
  reportError(`[termin] ${scope}`, error);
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

/**
 * The salon's rules, and why they no longer let this confirmed appointment
 * be cancelled or changed online; empty while they do. A request the salon
 * has not answered yet can always be taken back.
 */
const rulesFor = async (row: ManageRow) => {
  const { rules } = await readSalonOptions(row.workspace_id);
  if (row.status !== "confirmed" || withinCancelNotice(rules, row.start_time)) {
    return { rules, tooLate: "" };
  }
  const { contactPhone } = await fetchSiteAppearanceByWorkspace(row.workspace_id);
  return { rules, tooLate: cancelNoticeMessage(rules, contactPhone) };
};

const notifyOwner = (
  workspaceId: string,
  kind: TelegramKind,
  title: string,
  input: {
    clientName: string;
    phone: string;
    email: string;
    serviceName: string;
    startTime: string;
    note?: string;
    staffName?: string;
    previousStart?: string;
    answerBy?: string;
  },
  keyboard?: TelegramKeyboard,
) => {
  after(() =>
    notifySalonTelegram(
      workspaceId,
      kind,
      formatTelegramBooking(title, input),
      keyboard,
    ),
  );
};

export const getManagedAppointment = async (token: string) => {
  try {
    const loaded = await loadManagedAppointment(token);
    if (!loaded.ok) return { ok: false as const, error: loaded.error };
    // The salon's id stays on the server; the page reads it separately.
    return { ok: true as const, appointment: loaded.appointment };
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
    const { tooLate } = await rulesFor(row);
    if (tooLate) return { ok: false as const, error: tooLate };
    // Otherwise it is open, except past the salon's monthly limit.
    const blocked = await cancelBlockFor(supabase, {
      workspaceId: row.workspace_id,
      phoneKey: row.phone_key ?? "",
    });
    if (blocked) return { ok: false as const, error: blocked };

    const { data, error } = await supabase
      .from("appointments")
      .update({
        status: "cancelled",
        client_reschedule_requested: false,
        // Counted toward the salon's monthly limit of cancellations.
        client_cancelled_at: new Date().toISOString(),
      })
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

    after(() =>
      recordAppointmentEvent(
        supabase,
        row.workspace_id,
        row.id,
        "client_cancelled",
      ),
    );
    notifyOwner(row.workspace_id, "cancellations", "Klijent je otkazao termin", {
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

/**
 * What this client may move the appointment to that day. The time it already
 * has is left out: asking for it would change nothing.
 */
const changeSlots = (
  appointment: Appointment,
  dateKey: string,
  catalog: Parameters<typeof slotsForAppointment>[2],
  rules: Awaited<ReturnType<typeof rulesFor>>["rules"],
) => {
  const current = new Date(appointment.startTime);
  const taken = toDateKey(current) === dateKey ? formatTime(current) : "";
  return slotsForAppointment(appointment, dateKey, catalog, { rules }).filter(
    (slot) => slot !== taken,
  );
};

export const getChangeSlots = async (token: string, date: string) => {
  try {
    const dateKey = normalizeDateKey(date);
    if (!dateKey) return { ok: false as const, error: "Izaberite datum." };
    const loaded = await loadRowByToken(token);
    if (!loaded) return { ok: false as const, error: "Link nije važeći." };
    const { supabase, row } = loaded;
    if (row.status !== "confirmed" || !isFutureStart(row.start_time)) {
      return {
        ok: false as const,
        error: "Promena nije dostupna za ovaj termin.",
      };
    }
    const { rules, tooLate } = await rulesFor(row);
    if (tooLate) return { ok: false as const, error: tooLate };
    if (!isWithinBookingHorizon(dateKey, undefined, rules.horizon)) {
      return { ok: false as const, error: bookingHorizonMessage(rules.horizon) };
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
      slots: changeSlots(appointment, dateKey, catalog, rules),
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
    const { rules, tooLate } = await rulesFor(row);
    if (tooLate) return { ok: false as const, error: tooLate };
    if (!isWithinBookingHorizon(dateKey, undefined, rules.horizon)) {
      return { ok: false as const, error: bookingHorizonMessage(rules.horizon) };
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
    const available = changeSlots(appointment, dateKey, catalog, rules);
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

    const result = await requestAppointmentChange(supabase, {
      id: row.id,
      workspaceId: row.workspace_id,
      currentStart: new Date(row.start_time),
      start,
      end,
      candidateIds: offeringCandidateIds(appointment, catalog, dateKey, start, end),
    });
    if (result.outcome === "slot_taken") {
      return { ok: false as const, error: "Termin više nije slobodan." };
    }
    if (result.outcome === "already_waiting") {
      return {
        ok: false as const,
        error:
          "Već ste zatražili promenu. Sačekajte odgovor salona ili odustanite od nje.",
      };
    }
    if (result.outcome === "not_confirmed") {
      return {
        ok: false as const,
        error: "Promena nije dostupna za ovaj termin.",
      };
    }

    const [serviceName, employee, origin] = await Promise.all([
      serviceNamesByIds(supabase, serviceIds),
      row.staff_id
        ? supabase
            .from("employees")
            .select("name")
            .eq("id", row.staff_id)
            .maybeSingle()
            .then((result) => result.data)
        : Promise.resolve(null),
      getAppOrigin(),
    ]);
    const notice = {
      clientName: row.client_name,
      phone: row.phone,
      email: row.email,
      serviceName,
      startTime: start.toISOString(),
      previousStart: row.start_time,
      note: row.note ?? "",
      staffName: (employee?.name as string | undefined) ?? undefined,
    };
    const waiting = result.outcome === "waiting" ? result : null;

    after(() =>
      recordAppointmentEvent(
        supabase,
        row.workspace_id,
        waiting?.changeId ?? row.id,
        waiting ? "client_move_request" : "client_moved",
        { meta: { previousStart: row.start_time } },
      ),
    );

    if (waiting) {
      // The new time waits for the owner, who answers with the buttons; until
      // then the client keeps the old one.
      notifyOwner(
        row.workspace_id,
        "changes",
        CHANGE_REQUEST_TITLE,
        { ...notice, answerBy: waiting.answerBy },
        pendingKeyboard(row.id, origin, waiting.changeId),
      );
      return { ok: true as const, confirmed: false };
    }

    // The new time already holds: the owner is only told (and picks an
    // employee if there is none yet), and the client gets it by email.
    const endIso = end.toISOString();
    const manageToken = normalizeToken(token);
    after(async () => {
      const choices = row.staff_id
        ? []
        : await staffChoicesFor(supabase, row.workspace_id, {
            id: row.id,
            serviceIds,
            startTime: notice.startTime,
            endTime: endIso,
          }).catch(() => []);
      await Promise.all([
        notifySalonTelegram(
          row.workspace_id,
          "changes",
          formatTelegramBooking(CLIENT_MOVED_TITLE, notice),
          row.staff_id
            ? calendarLinkKeyboard(origin)
            : staffChoiceKeyboard(row.id, choices, origin),
        ),
        // A visitor's sandbox holds made-up addresses; nobody is emailed.
        (await isRealSalon(supabase, row.workspace_id))
          ? sendConfirmedEmail(supabase, row.workspace_id, {
              appointmentId: row.id,
              staffId: row.staff_id,
              serviceIds,
              manageToken,
              clientName: row.client_name,
              phone: row.phone,
              email: row.email,
              startTime: notice.startTime,
              endTime: endIso,
              note: row.note ?? "",
              origin,
            })
          : null,
      ]);
    });

    return { ok: true as const, confirmed: true };
  } catch (error) {
    return failure("change", error, "Greška pri slanju zahteva.");
  }
};

/** The client changes their mind about another time and keeps the old one. */
export const withdrawChangeByManageToken = async (token: string) => {
  try {
    if (!(await consumeRateLimit("manage", 20, 60 * 60))) {
      return { ok: false as const, error: RATE_LIMITED_MESSAGE };
    }
    const loaded = await loadRowByToken(token);
    if (!loaded) return { ok: false as const, error: "Link nije važeći." };
    const { supabase, row } = loaded;
    const change = await readOpenChange(supabase, row.id);
    const removed = change
      ? await removeWaitingChange(supabase, row.workspace_id, change.id)
      : null;
    if (!removed) {
      return {
        ok: false as const,
        error: "Salon je u međuvremenu odgovorio na zahtev.",
      };
    }
    const { requestedStart } = removed;
    const serviceIds = await linkedServiceIds(supabase, row.id, row.service_id);
    const serviceName = await serviceNamesByIds(supabase, serviceIds);
    after(() =>
      recordAppointmentEvent(
        supabase,
        row.workspace_id,
        row.id,
        "change_withdrawn",
        { meta: { requestedStart } },
      ),
    );
    notifyOwner(row.workspace_id, "changes", CHANGE_WITHDRAWN_TITLE, {
      clientName: row.client_name,
      phone: row.phone,
      email: row.email,
      serviceName,
      startTime: row.start_time,
    });
    return { ok: true as const };
  } catch (error) {
    return failure("withdraw", error, "Greška pri odustajanju od promene.");
  }
};

/** The client's rating of the appointment behind their link. */
export const submitReview = async (
  token: string,
  rating: number,
  comment: string,
) => {
  try {
    if (!(await consumeRateLimit("review", 20, 60 * 60))) {
      return { ok: false as const, error: RATE_LIMITED_MESSAGE };
    }
    return await saveReview(token, rating, comment);
  } catch (error) {
    return failure("review", error, "Ocena nije sačuvana. Pokušajte ponovo.");
  }
};
