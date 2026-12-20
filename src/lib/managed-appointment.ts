import "server-only";

import { after } from "next/server";
import type { AppointmentStatus } from "@/lib/booking";
import { expireUnconfirmedAppointments } from "@/lib/expire-pending";
import { readBookingAutomation } from "@/lib/booking-automation";
import { manageBlockFor, readBookingRules } from "@/lib/booking-rules-data";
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
   * Why a button is missing although the appointment is still ahead: the
   * salon's rule, as a sentence for the client. Empty when nothing is held
   * back.
   */
  manageNotice: string;
  /** The salon confirms at once: a new time holds without waiting for it. */
  autoConfirm: boolean;
};

// The appointment with everything the page names, in one request: its linked
// services with their names, the first service as a fallback, and the
// employee. Both paths to `services` exist, so each embed names its key.
const VIEW_COLUMNS = `
  id, workspace_id, client_name, phone_key, staff_id, start_time, end_time,
  note, status, client_reschedule_requested,
  appointment_services(sort_order, services(name)),
  first_service:services!appointments_service_id_fkey(name),
  employee:employees!appointments_staff_id_fkey(name)
`;

type Named = { name: string | null } | null;

type ViewRow = {
  id: string;
  workspace_id: string;
  client_name: string;
  phone_key: string | null;
  staff_id: string | null;
  start_time: string;
  end_time: string;
  note: string | null;
  status: string;
  client_reschedule_requested: boolean | null;
  appointment_services: Array<{ sort_order: number; services: Named }> | null;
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

export type ManagedAppointmentLoad =
  | { ok: true; appointment: ManagedAppointmentView; workspaceId: string }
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

  const [appearance, automation, rules] = await Promise.all([
    fetchSiteAppearanceByWorkspace(row.workspace_id),
    readBookingAutomation(supabase, row.workspace_id),
    readBookingRules(supabase, row.workspace_id),
  ]);

  // What the appointment itself allows, before the salon's rules.
  const cancellable = future && (status === "confirmed" || status === "pending");
  const changeable = future && status === "confirmed";
  const subject = {
    workspaceId: row.workspace_id,
    phoneKey: row.phone_key ?? "",
    startTime: row.start_time,
  };
  const [cancelNotice, changeNotice] = await Promise.all([
    cancellable ? manageBlockFor(supabase, subject, "cancel", rules) : null,
    changeable ? manageBlockFor(supabase, subject, "change", rules) : null,
  ]);

  return {
    ok: true,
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
      canRequestChange: changeable && !changeNotice,
      manageNotice: cancelNotice ?? changeNotice ?? "",
      autoConfirm: automation.autoConfirm,
    },
  };
};
