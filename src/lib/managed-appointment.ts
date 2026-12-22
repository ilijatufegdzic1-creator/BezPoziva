import "server-only";

import { after } from "next/server";
import type { AppointmentStatus } from "@/lib/booking";
import { readOpenChange } from "@/lib/appointment-change-data";
import {
  expireUnconfirmedAppointments,
  expireWaitingChanges,
} from "@/lib/expire-pending";
import { readBookingAutomation } from "@/lib/booking-automation";
import { cancelBlockFor, readBookingRules } from "@/lib/booking-rules-data";
import { rebookPath } from "@/lib/rebook";
import { fetchSalonOptions } from "@/lib/salon-options-data";
import {
  type BookingHorizon,
  cancelNoticeMessage,
  withinCancelNotice,
} from "@/lib/slot-rules";
import { fetchSiteAppearanceByWorkspace } from "@/lib/site-appearance";
import { createAdminClient } from "@/lib/supabase/admin";

/** What the client sees on /termin/[token]. */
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
  /**
   * The other time the client asked for, while the salon has not answered:
   * until it does, the appointment stands as it is.
   */
  change: { startTime: string; answerBy: string } | null;
  /**
   * Why the cancel button is missing although the appointment is still
   * ahead: too little time is left, or the salon's monthly limit, as a
   * sentence for the client. Empty when nothing is held back.
   */
  manageNotice: string;
  /** The salon confirms at once: a new time holds without waiting for it. */
  autoConfirm: boolean;
  /** Booking the same again; empty while this appointment is still ahead. */
  rebookPath: string;
  /** Confirmed and still ahead. */
  canAddToCalendar: boolean;
  /** How far ahead it can be moved. */
  horizon: BookingHorizon;
};

// The appointment with everything the page names, in one request: its linked
// services with their names, the first service as a fallback, and the
// employee. Both paths to `services` exist, so each embed names its key.
const VIEW_COLUMNS = `
  id, workspace_id, client_name, phone_key, service_id, staff_id, start_time, end_time,
  note, status, client_reschedule_requested,
  appointment_services(sort_order, service_id, services(name)),
  first_service:services!appointments_service_id_fkey(name),
  employee:employees!appointments_staff_id_fkey(name)
`;

type Named = { name: string | null } | null;

type ViewRow = {
  id: string;
  workspace_id: string;
  client_name: string;
  phone_key: string | null;
  service_id: string;
  staff_id: string | null;
  start_time: string;
  end_time: string;
  note: string | null;
  status: string;
  client_reschedule_requested: boolean | null;
  appointment_services: Array<{
    sort_order: number;
    service_id: string;
    services: Named;
  }> | null;
  first_service: Named;
  employee: Named;
};

const serviceNameOf = (row: ViewRow) => {
  const linked = [...(row.appointment_services ?? [])]
    .sort((a, b) => Number(a.sort_order) - Number(b.sort_order))
    .map((item) => item.services?.name)
    .filter((name): name is string => Boolean(name));
  if (linked.length > 0) return linked.join(" + ");
  return row.first_service?.name || "Usluga";
};

const serviceIdsOf = (row: ViewRow) => {
  const linked = [...(row.appointment_services ?? [])]
    .sort((a, b) => Number(a.sort_order) - Number(b.sort_order))
    .map((item) => item.service_id);
  return linked.length > 0 ? linked : [row.service_id];
};

export type ManagedAppointmentLoad =
  | {
      ok: true;
      appointment: ManagedAppointmentView;
      appointmentId: string;
      workspaceId: string;
    }
  | { ok: false; error: string };

/**
 * Loads the appointment behind a manage link. One database request; the
 * salon's name comes from the cached site settings.
 */
export const loadManagedAppointment = async (
  token: string,
): Promise<ManagedAppointmentLoad> => {
  const normalized = token.trim();
  if (!normalized) return { ok: false, error: "Link nije važeći." };

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("appointments")
    .select(VIEW_COLUMNS)
    .eq("manage_token", normalized)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return { ok: false, error: "Link nije važeći." };
  const row = data as unknown as ViewRow;

  const future = new Date(row.start_time).getTime() > Date.now();
  // A request nobody confirmed before its start has lapsed. Show it that way
  // now and let the write happen after the response, instead of making every
  // page view wait for an update.
  const lapsed = row.status === "pending" && !future;
  if (lapsed) {
    after(() => expireUnconfirmedAppointments(row.workspace_id));
  }
  const status = (lapsed ? "cancelled" : row.status) as AppointmentStatus;

  const [appearance, automation, rules, options, open] = await Promise.all([
    fetchSiteAppearanceByWorkspace(row.workspace_id),
    readBookingAutomation(supabase, row.workspace_id),
    readBookingRules(supabase, row.workspace_id),
    fetchSalonOptions(row.workspace_id),
    status === "confirmed" && future ? readOpenChange(supabase, row.id) : null,
  ]);
  // Past its deadline the request is over, though its row may still be there.
  const change =
    open && new Date(open.answerBy).getTime() > Date.now() ? open : null;
  if (open && !change) after(() => expireWaitingChanges(row.workspace_id));

  // What the appointment itself allows; the salon's notice holds back both
  // buttons, its monthly limit of cancellations only one.
  const cancellable = future && (status === "confirmed" || status === "pending");
  const changeable = future && status === "confirmed";
  const tooLate =
    changeable && !withinCancelNotice(options.rules, row.start_time)
      ? cancelNoticeMessage(options.rules, appearance.contactPhone)
      : null;
  const cancelNotice =
    tooLate ??
    (cancellable
      ? await cancelBlockFor(
          supabase,
          { workspaceId: row.workspace_id, phoneKey: row.phone_key ?? "" },
          rules,
        )
      : null);

  return {
    ok: true,
    appointmentId: row.id,
    workspaceId: row.workspace_id,
    appointment: {
      clientName: row.client_name,
      serviceName: serviceNameOf(row),
      staffName: row.employee?.name ?? null,
      startTime: row.start_time,
      endTime: row.end_time,
      note: row.note ?? "",
      status,
      clientRescheduleRequested: Boolean(row.client_reschedule_requested),
      salonName: appearance.salonName.trim() || "Salon",
      canCancel: cancellable && !cancelNotice,
      canRequestChange: changeable && !tooLate && !change,
      change: change
        ? { startTime: change.startTime, answerBy: change.answerBy }
        : null,
      manageNotice: cancelNotice ?? "",
      autoConfirm: automation.autoConfirm,
      rebookPath: cancellable
        ? ""
        : rebookPath(serviceIdsOf(row), row.staff_id),
      canAddToCalendar: changeable,
      horizon: options.rules.horizon,
    },
  };
};
