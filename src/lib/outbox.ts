import "server-only";

import {
  employeeName,
  linkedServiceIds,
  serviceNamesByIds,
} from "@/lib/appointment-services";
import {
  type EmailDelivery,
  sendChangeNotMadeEmail,
  sendRejectedEmail,
  sendSalonChangeEmail,
} from "@/lib/change-emails";
import { CLAIM_KIND, freeStaleClaim } from "@/lib/claim-lease";
import { sendConfirmedEmail } from "@/lib/confirmed-email";
import { createManageToken, getAppOrigin } from "@/lib/manage-token";
import { formatTelegramBooking } from "@/lib/notify";
import {
  afterAttempt,
  emailKey,
  isEmailKind,
  type MessageData,
  type MessageKind,
  type MessageOutcome,
  retryAfterMs,
  SENDING_LEASE_MS,
} from "@/lib/outbox-rules";
import { reportError } from "@/lib/report-error";
import { recordAppointmentEvent } from "@/lib/salon-events-data";
import { notifySalonTelegram } from "@/lib/salon-notify";
import type { createAdminClient } from "@/lib/supabase/admin";
import {
  calendarLinkKeyboard,
  CHANGE_REQUEST_TITLE,
  CHANGE_WITHDRAWN_TITLE,
  CLIENT_MOVED_TITLE,
  CONFIRMED_BOOKING_TITLE,
  NEW_BOOKING_TITLE,
  pendingKeyboard,
  PICK_STAFF_TITLE,
  staffChoiceKeyboard,
  type TelegramKeyboard,
} from "@/lib/telegram-actions";
import type { TelegramKind } from "@/lib/telegram-notify";

type AdminClient = ReturnType<typeof createAdminClient>;

type AppointmentRow = {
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
  status: string;
  manage_token: string | null;
};

const APPOINTMENT_COLUMNS =
  "id, workspace_id, client_name, phone, email, service_id, staff_id, start_time, end_time, note, status, manage_token";

type Message = {
  id: string;
  workspaceId: string;
  appointmentId: string;
  attempts: number;
  createdAt: string;
  /** The address its links lead to, the same on every try; may be empty. */
  origin: string;
} & { [K in MessageKind]: { kind: K; data: MessageData[K] } }[MessageKind];

type Sending = {
  supabase: AdminClient;
  row: AppointmentRow;
  delivery: Required<EmailDelivery>;
};

// Loaded when needed, not at the top: staff-choice reaches back to this file.
const staffChoice = () => import("@/lib/staff-choice");

const sameMoment = (a: string, b: string) =>
  new Date(a).getTime() === new Date(b).getTime();

/** The link in the email needs a token; one written in by hand has none. */
const manageTokenOf = async ({ supabase, row }: Sending) => {
  const token = row.manage_token?.trim();
  if (token) return token;
  const fresh = createManageToken();
  const { error } = await supabase
    .from("appointments")
    .update({ manage_token: fresh })
    .eq("id", row.id);
  if (error) throw new Error(error.message);
  return fresh;
};

const confirmedEmail = async (sending: Sending): Promise<MessageOutcome> => {
  const { supabase, row, delivery } = sending;
  if (row.status !== "confirmed") return "obsolete";
  if (!row.email?.trim()) return "sent";
  const [serviceIds, manageToken] = await Promise.all([
    linkedServiceIds(supabase, row.id, row.service_id),
    manageTokenOf(sending),
  ]);
  const about = {
    appointmentId: row.id,
    staffId: row.staff_id,
    serviceIds,
    manageToken,
    clientName: row.client_name,
    phone: row.phone ?? "",
    email: row.email,
    startTime: row.start_time,
    endTime: row.end_time,
    note: row.note ?? "",
  };
  return sendConfirmedEmail(supabase, row.workspace_id, about, delivery);
};

const tellSalon = async (
  { supabase, row }: Sending,
  kind: TelegramKind,
  title: string,
  extra: {
    startTime?: string;
    previousStart?: string;
    answerBy?: string;
    /** In place of a name while nobody is chosen. */
    noStaff?: string;
    contactOnly?: boolean;
  } = {},
  keyboard?: TelegramKeyboard,
): Promise<MessageOutcome> => {
  const [serviceName, staffName] = await Promise.all([
    linkedServiceIds(supabase, row.id, row.service_id).then((ids) =>
      serviceNamesByIds(supabase, ids),
    ),
    employeeName(supabase, row.staff_id),
  ]);
  const result = await notifySalonTelegram(
    row.workspace_id,
    kind,
    formatTelegramBooking(title, {
      clientName: row.client_name,
      phone: row.phone ?? "",
      email: row.email ?? "",
      serviceName,
      startTime: extra.startTime ?? row.start_time,
      previousStart: extra.previousStart,
      answerBy: extra.answerBy,
      ...(extra.contactOnly
        ? {}
        : {
            note: row.note ?? "",
            staffName: staffName ?? extra.noStaff,
          }),
    }),
    keyboard,
  );
  return result === "failed" ? "failed" : "sent";
};

/** The calendar, or the employees to choose from while nobody is assigned. */
const confirmedKeyboard = async ({ supabase, row, delivery }: Sending) => {
  const { origin } = delivery;
  if (row.staff_id) return calendarLinkKeyboard(origin);
  const serviceIds = await linkedServiceIds(supabase, row.id, row.service_id);
  const { staffChoicesFor } = await staffChoice();
  const choices = await staffChoicesFor(supabase, row.workspace_id, {
    id: row.id,
    serviceIds,
    startTime: row.start_time,
    endTime: row.end_time,
  }).catch((error) => {
    // The message matters more than its buttons; the admin has them too.
    reportError("[outbox] staff choices", error);
    return [];
  });
  return staffChoiceKeyboard(row.id, choices, origin);
};

const bookingTelegram = async (sending: Sending): Promise<MessageOutcome> => {
  const { row, delivery } = sending;
  if (row.status === "pending") {
    // The owner confirms or cancels with the buttons under the message.
    return tellSalon(
      sending,
      "bookings",
      NEW_BOOKING_TITLE,
      { noStaff: "Prvi slobodni" },
      pendingKeyboard(row.id, delivery.origin),
    );
  }
  if (row.status !== "confirmed") return "obsolete";
  return tellSalon(
    sending,
    "bookings",
    row.staff_id ? CONFIRMED_BOOKING_TITLE : PICK_STAFF_TITLE,
    {},
    await confirmedKeyboard(sending),
  );
};

const changeRequestTelegram = async (
  sending: Sending,
  changeId: string,
): Promise<MessageOutcome> => {
  const { supabase, row, delivery } = sending;
  const { data: change, error } = await supabase
    .from("appointments")
    .select("start_time, change_expires_at")
    .eq("id", changeId)
    .eq("change_of", row.id)
    .eq("status", "pending")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!change) return "obsolete";
  return tellSalon(
    sending,
    "changes",
    CHANGE_REQUEST_TITLE,
    {
      startTime: change.start_time as string,
      previousStart: row.start_time,
      answerBy: (change.change_expires_at as string | null) ?? undefined,
    },
    pendingKeyboard(row.id, delivery.origin, changeId),
  );
};

const compose = async (
  message: Message,
  sending: Sending,
): Promise<MessageOutcome> => {
  const { supabase, row, delivery } = sending;
  switch (message.kind) {
    case "email_confirmed":
      return confirmedEmail(sending);
    case "email_rejected":
      return row.status === "cancelled"
        ? sendRejectedEmail(supabase, row.workspace_id, row.id, delivery)
        : "obsolete";
    case "email_cancelled":
      return row.status === "cancelled"
        ? sendSalonChangeEmail(
            supabase,
            row.workspace_id,
            row.id,
            { kind: "cancelled" },
            delivery,
          )
        : "obsolete";
    case "email_moved":
      // Moved back in the meantime: for the client nothing has changed.
      return row.status === "confirmed" &&
        !sameMoment(row.start_time, message.data.previousStart)
        ? sendSalonChangeEmail(
            supabase,
            row.workspace_id,
            row.id,
            { kind: "moved", previousStart: message.data.previousStart },
            delivery,
          )
        : "obsolete";
    case "email_change_not_made":
      return sendChangeNotMadeEmail(
        supabase,
        row.workspace_id,
        row.id,
        message.data,
        delivery,
      );
    case "telegram_booking":
      return bookingTelegram(sending);
    case "telegram_cancelled":
      return row.status === "cancelled"
        ? tellSalon(sending, "cancellations", "Klijent je otkazao termin")
        : "obsolete";
    case "telegram_change_request":
      return changeRequestTelegram(sending, message.data.changeId);
    case "telegram_moved":
      return row.status === "confirmed"
        ? tellSalon(
            sending,
            "changes",
            CLIENT_MOVED_TITLE,
            { previousStart: message.data.previousStart },
            await confirmedKeyboard(sending),
          )
        : "obsolete";
    case "telegram_withdrawn":
      return row.status === "confirmed"
        ? tellSalon(sending, "changes", CHANGE_WITHDRAWN_TITLE, {
            contactOnly: true,
          })
        : "obsolete";
  }
};

const sendMessage = async (
  supabase: AdminClient,
  message: Message,
  again: boolean,
): Promise<MessageOutcome> => {
  const { data, error } = await supabase
    .from("appointments")
    .select(APPOINTMENT_COLUMNS)
    .eq("id", message.appointmentId)
    .eq("workspace_id", message.workspaceId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const row = data as unknown as AppointmentRow | null;
  if (!row) return "obsolete";
  // Hours later there is no use in hearing about what has already begun.
  if (again && new Date(row.start_time).getTime() <= Date.now())
    return "obsolete";
  const { isRealSalon, salonOrigin } = await staffChoice();
  // A visitor's sandbox holds made-up addresses; nobody is emailed.
  if (
    isEmailKind(message.kind) &&
    !(await isRealSalon(supabase, row.workspace_id))
  ) {
    return "obsolete";
  }
  // A later try runs in the job, whose own address is not the salon's.
  const address =
    message.origin ||
    (again ? await salonOrigin(supabase, row.workspace_id) : "");
  if (again && !address) throw new Error("Salon nema adresu sajta");
  return compose(message, {
    supabase,
    row,
    delivery: {
      origin: address,
      key: emailKey(message.id, message.attempts),
      madeAt: new Date(message.createdAt).getTime(),
    },
  });
};

/**
 * Only the live site writes messages down: a development machine shares its
 * database, and what was tried out there must not be sent by the real job.
 */
const keepsMessages = () => process.env.VERCEL_ENV === "production";

/** One attempt, and what follows from it. Never throws. */
const attempt = async (
  supabase: AdminClient,
  message: Message,
  again = false,
): Promise<MessageOutcome> => {
  let outcome: MessageOutcome = "failed";
  try {
    outcome = await sendMessage(supabase, message, again);
    if (outcome === "failed" && isEmailKind(message.kind)) {
      // Why is in the log, from notify.ts; Telegram has told us by itself.
      reportError(
        `[outbox] ${message.kind}`,
        "Email nije poslat, pokušava se ponovo",
      );
    }
  } catch (error) {
    reportError(`[outbox] ${message.kind}`, error);
  }
  if (!keepsMessages()) return outcome;

  const { tryAgain, tellSalon: tell } = afterAttempt({
    kind: message.kind,
    outcome,
    attempts: message.attempts,
    createdAtMs: new Date(message.createdAt).getTime(),
    nowMs: Date.now(),
  });
  try {
    const waiting = supabase.from("message_outbox");
    const { error } = tryAgain
      ? await waiting
          .update({
            attempts: message.attempts + 1,
            next_try_at: new Date(
              Date.now() + retryAfterMs(message.attempts + 1),
            ).toISOString(),
          })
          .eq("id", message.id)
      : await waiting.delete().eq("id", message.id);
    if (error) reportError("[outbox] update", error);
  } catch (error) {
    reportError("[outbox] update", error);
  }
  if (tell) {
    await recordAppointmentEvent(
      supabase,
      message.workspaceId,
      message.appointmentId,
      "email_failed",
      { meta: { badAddress: outcome === "rejected" } },
    );
  }
  return outcome;
};

type NewMessage = {
  workspaceId: string;
  appointmentId: string;
  /** The salon's own address; left out inside a request to its site. */
  origin?: string;
} & { [K in MessageKind]: { kind: K; data: MessageData[K] } }[MessageKind];

/**
 * Writes the message down, so it is not lost whatever happens next, and
 * answers with the function that sends it. Never throws; a message that could
 * not be written down is still sent once.
 */
export const queueMessage = async (
  supabase: AdminClient,
  input: NewMessage,
) => {
  const message: Message = {
    ...input,
    origin: input.origin ?? (await getAppOrigin().catch(() => "")),
    id: crypto.randomUUID(),
    attempts: 0,
    createdAt: new Date().toISOString(),
  };
  const send = () => attempt(supabase, message);
  if (!keepsMessages()) return send;
  try {
    const { error } = await supabase.from("message_outbox").insert({
      id: message.id,
      workspace_id: message.workspaceId,
      appointment_id: message.appointmentId,
      kind: message.kind,
      data: { ...message.data, origin: message.origin },
      created_at: message.createdAt,
      next_try_at: new Date(Date.now() + SENDING_LEASE_MS).toISOString(),
    });
    if (error) reportError("[outbox] save", error);
  } catch (error) {
    reportError("[outbox] save", error);
  }
  return send;
};

/**
 * Sends one message about an appointment; one that does not go out is tried
 * again by sendWaitingMessages. Never throws. Call it after the response:
 * nobody should wait for it.
 */
export const deliverMessage = async (
  supabase: AdminClient,
  input: NewMessage,
) => (await queueMessage(supabase, input))();

export type WaitingMessagesResult = {
  due: number;
  sent: number;
  failed: number;
};

/** The rest waits for the next run; reminders need their share of this one. */
const RUN_BUDGET_MS = 60 * 1000;

/** Sends the messages that did not go out before, oldest first. */
export const sendWaitingMessages = async (
  supabase: AdminClient,
): Promise<WaitingMessagesResult> => {
  const startedAt = Date.now();
  const result: WaitingMessagesResult = { due: 0, sent: 0, failed: 0 };
  const { data, error } = await supabase
    .from("message_outbox")
    .select(
      "id, workspace_id, appointment_id, kind, data, attempts, next_try_at, created_at",
    )
    .lte("next_try_at", new Date(startedAt).toISOString())
    .order("next_try_at")
    .limit(200);
  if (error) throw new Error(error.message);

  for (const row of data ?? []) {
    if (Date.now() - startedAt > RUN_BUDGET_MS) break;
    // Whoever moves the time forward has it; an overlapping run finds it gone.
    const { data: taken, error: takeError } = await supabase
      .from("message_outbox")
      .update({
        next_try_at: new Date(Date.now() + SENDING_LEASE_MS).toISOString(),
      })
      .eq("id", row.id as string)
      .eq("next_try_at", row.next_try_at as string)
      .select("id");
    if (takeError) throw new Error(takeError.message);
    if (!taken?.length) continue;

    if (row.kind === CLAIM_KIND) {
      await freeStaleClaim(supabase, {
        appointmentId: row.appointment_id as string,
        data: row.data as Record<string, unknown>,
      });
      await supabase
        .from("message_outbox")
        .delete()
        .eq("id", row.id as string);
      continue;
    }
    result.due += 1;
    const outcome = await attempt(
      supabase,
      {
        id: row.id as string,
        workspaceId: row.workspace_id as string,
        appointmentId: row.appointment_id as string,
        attempts: Number(row.attempts),
        createdAt: row.created_at as string,
        kind: row.kind,
        data: row.data,
        origin: String((row.data as { origin?: unknown }).origin ?? ""),
      } as Message,
      true,
    );
    if (outcome === "sent") result.sent += 1;
    if (outcome === "failed") result.failed += 1;
  }
  return result;
};
