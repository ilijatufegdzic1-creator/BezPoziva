import "server-only";

import type { AppointmentStatus } from "@/lib/booking";
import { linkedServiceIds, serviceNamesByIds } from "@/lib/appointment-services";
import {
  confirmPendingAppointment,
  NOT_PENDING_ERROR,
} from "@/lib/confirm-appointment";
import { formatTelegramBooking } from "@/lib/notify";
import { recordAppointmentEvent } from "@/lib/salon-events-data";
import { salonHasTelegramChat } from "@/lib/salon-notify";
import {
  assignAppointmentStaff,
  salonOrigin,
  STAFF_ALREADY_CHOSEN_ERROR,
  staffChoicesFor,
} from "@/lib/staff-choice";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  type AppointmentTap,
  type TelegramKeyboard,
  appointmentNoticeTitle,
  cancelStepKeyboard,
  matchesStaffKey,
  pendingKeyboard,
  staffChoiceKeyboard,
} from "@/lib/telegram-actions";

type AdminClient = ReturnType<typeof createAdminClient>;

/** What the webhook does with the tapped message. */
export type AppointmentTapResult = {
  /** Shown over the chat; a window to close when `alert` is set. */
  toast: string;
  alert?: boolean;
  /** Rewrite the message, buttons included. */
  message?: { text: string; keyboard?: TelegramKeyboard };
  /** Or swap only its buttons. */
  keyboard?: TelegramKeyboard;
};

const NOT_FOUND: AppointmentTapResult = {
  toast: "Rezervacija nije pronađena.",
  alert: true,
};

const ROW_COLUMNS =
  "id, workspace_id, client_name, phone, email, service_id, staff_id, start_time, end_time, note, status, client_reschedule_requested";

type Row = {
  id: string;
  workspace_id: string;
  client_name: string;
  phone: string | null;
  email: string | null;
  service_id: string;
  staff_id: string | null;
  start_time: string;
  end_time: string;
  note: string | null;
  status: AppointmentStatus;
  client_reschedule_requested: boolean | null;
};

const loadRow = async (supabase: AdminClient, appointmentId: string) => {
  const { data, error } = await supabase
    .from("appointments")
    .select(ROW_COLUMNS)
    .eq("id", appointmentId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Row | null) ?? null;
};

/**
 * The message as it should read now. It has buttons only while something is
 * still to be answered: a waiting reservation, or a confirmed one nobody is
 * assigned to.
 */
const renderMessage = async (
  supabase: AdminClient,
  row: Row,
  origin: string,
) => {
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
  const needsStaff = row.status === "confirmed" && !row.staff_id;
  const text = formatTelegramBooking(
    appointmentNoticeTitle(
      row.status,
      row.client_reschedule_requested === true,
      !needsStaff,
    ),
    {
      clientName: row.client_name,
      phone: row.phone ?? "",
      email: row.email ?? "",
      serviceName,
      startTime: row.start_time,
      note: row.note ?? "",
      staffName:
        (employee?.name as string | undefined) ??
        (needsStaff ? "Nije izabran" : "Prvi slobodni"),
    },
  );
  if (row.status === "pending") {
    return { text, keyboard: pendingKeyboard(row.id, origin) };
  }
  if (!needsStaff) return { text, keyboard: undefined };
  const choices = await staffChoicesFor(supabase, row.workspace_id, {
    id: row.id,
    serviceIds,
    startTime: row.start_time,
    endTime: row.end_time,
  });
  return { text, keyboard: staffChoiceKeyboard(row.id, choices, origin) };
};

/**
 * A tap on a button under a reservation message. Only a chat that gets the
 * salon's notifications is obeyed; anyone else is told the reservation does
 * not exist. Whatever happens, the message ends up showing the reservation's
 * real state, so a second phone with old buttons catches up on its next tap.
 */
export const handleAppointmentTap = async (
  chatId: string,
  tap: AppointmentTap,
): Promise<AppointmentTapResult> => {
  const { action, appointmentId } = tap;
  const supabase = createAdminClient();
  const row = await loadRow(supabase, appointmentId);
  if (!row) return NOT_FOUND;
  if (!(await salonHasTelegramChat(row.workspace_id, chatId))) return NOT_FOUND;

  const workspaceId = row.workspace_id;
  const origin = await salonOrigin(supabase, workspaceId);
  /** Reads the row again, since the action may have changed it. */
  const current = async (toast: string, alert = false) => {
    const fresh = (await loadRow(supabase, appointmentId)) ?? row;
    return { toast, alert, message: await renderMessage(supabase, fresh, origin) };
  };

  if (action === "back") return current("");

  if (tap.action === "staff") {
    const { data: employees, error } = await supabase
      .from("employees")
      .select("id")
      .eq("workspace_id", workspaceId);
    if (error) return current("Nije uspelo. Pokušajte ponovo.", true);
    const matches = (employees ?? []).filter((item) =>
      matchesStaffKey(item.id as string, tap.staffKey),
    );
    // No match: the employee was removed since the message was sent.
    if (matches.length !== 1) {
      return current("Zaposleni nije pronađen. Izaberite ponovo.", true);
    }
    const assigned = await assignAppointmentStaff(
      supabase,
      workspaceId,
      appointmentId,
      matches[0]?.id as string,
    );
    if (assigned.ok) return current(`Dodeljeno: ${assigned.staffName}.`);
    // Picking someone who is busy needs a yes the buttons cannot ask for.
    if ("conflict" in assigned) {
      return current(`${assigned.error} Otvorite admin da dodelite.`, true);
    }
    return current(assigned.error, assigned.error !== STAFF_ALREADY_CHOSEN_ERROR);
  }

  if (action === "cancel") {
    if (row.status !== "pending") return current(NOT_PENDING_ERROR);
    return {
      toast: "Otkazati ovu rezervaciju?",
      keyboard: cancelStepKeyboard(appointmentId),
    };
  }

  if (action === "cancel-yes") {
    const { data, error } = await supabase
      .from("appointments")
      .update({ status: "cancelled", client_reschedule_requested: false })
      .eq("id", appointmentId)
      .eq("workspace_id", workspaceId)
      .eq("status", "pending")
      .select("id");
    if (error) return current("Otkazivanje nije uspelo. Pokušajte ponovo.", true);
    if (data?.length) {
      await recordAppointmentEvent(
        supabase,
        workspaceId,
        appointmentId,
        "salon_cancelled",
      );
    }
    return current(data?.length ? "Otkazano." : NOT_PENDING_ERROR);
  }

  const result = await confirmPendingAppointment(
    supabase,
    workspaceId,
    appointmentId,
    { sendEmail: true, origin },
  );
  if (result.ok) {
    return current(
      row.email?.trim() ? "Potvrđeno. Klijent dobija email." : "Potvrđeno.",
    );
  }
  // These two need a choice the buttons cannot offer.
  if ("conflict" in result || "needsStaff" in result) {
    return current(`${result.error} Otvorite admin da završite potvrdu.`, true);
  }
  return current(result.error, result.error !== NOT_PENDING_ERROR);
};
