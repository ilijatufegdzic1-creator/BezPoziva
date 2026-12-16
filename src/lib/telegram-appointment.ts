import "server-only";

import type { AppointmentStatus } from "@/lib/booking";
import { linkedServiceIds, serviceNamesByIds } from "@/lib/appointment-services";
import {
  confirmPendingAppointment,
  NOT_PENDING_ERROR,
} from "@/lib/confirm-appointment";
import { formatTelegramBooking } from "@/lib/notify";
import { salonHasTelegramChat } from "@/lib/salon-notify";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  type AppointmentAction,
  type TelegramKeyboard,
  appointmentNoticeTitle,
  cancelStepKeyboard,
  pendingKeyboard,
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
  "id, workspace_id, client_name, phone, email, service_id, staff_id, start_time, note, status, client_reschedule_requested";

type Row = {
  id: string;
  workspace_id: string;
  client_name: string;
  phone: string | null;
  email: string | null;
  service_id: string;
  staff_id: string | null;
  start_time: string;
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
 * `https://` plus the salon's address, for links sent from outside a request
 * to its site (Telegram calls us on our own domain). Our subdomain first, the
 * same choice the reminder emails make.
 */
const salonOrigin = async (supabase: AdminClient, workspaceId: string) => {
  const { data, error } = await supabase
    .from("workspace_hosts")
    .select("host, is_primary")
    .eq("workspace_id", workspaceId);
  if (error) return "";
  const rows = data ?? [];
  const host = String(
    (rows.find((row) => row.is_primary === true) ?? rows[0])?.host ?? "",
  ).trim();
  return host ? `https://${host}` : "";
};

/** The message as it should read now, with buttons only while it waits. */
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
  const text = formatTelegramBooking(
    appointmentNoticeTitle(row.status, row.client_reschedule_requested === true),
    {
      clientName: row.client_name,
      phone: row.phone ?? "",
      email: row.email ?? "",
      serviceName,
      startTime: row.start_time,
      note: row.note ?? "",
      staffName: (employee?.name as string | undefined) ?? "Prvi slobodni",
    },
  );
  return {
    text,
    keyboard: row.status === "pending" ? pendingKeyboard(row.id, origin) : undefined,
  };
};

/**
 * A tap on a button under a reservation message. Only a chat that gets the
 * salon's notifications is obeyed; anyone else is told the reservation does
 * not exist. Whatever happens, the message ends up showing the reservation's
 * real state, so a second phone with old buttons catches up on its next tap.
 */
export const handleAppointmentTap = async (
  chatId: string,
  action: AppointmentAction,
  appointmentId: string,
): Promise<AppointmentTapResult> => {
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
