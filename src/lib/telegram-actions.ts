import type { AppointmentStatus } from "@/lib/booking";

/** A button under a Telegram message: it either reports a tap or opens a link. */
export type TelegramButton =
  | { text: string; data: string }
  | { text: string; url: string };

/** Rows of buttons, top to bottom. */
export type TelegramKeyboard = TelegramButton[][];

/**
 * What a tap on a reservation message asks for. Cancelling takes two taps:
 * `cancel` only swaps the buttons for a question, `cancel-yes` does it and
 * `back` returns the first buttons.
 */
export type AppointmentAction = "confirm" | "cancel" | "cancel-yes" | "back";

// Telegram caps a button's data at 64 bytes; the longest here is 41.
const ACTION_CODES: Record<AppointmentAction, string> = {
  confirm: "ok",
  cancel: "no",
  "cancel-yes": "no!",
  back: "back",
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A request for another time is named by the appointment it would move plus
 * the start of its own id. The appointment outlives the request, so an old
 * message can always show how things stand; the second part keeps a button
 * from answering a newer request than the one its message shows.
 */
export const appointmentCallbackData = (
  action: AppointmentAction,
  appointmentId: string,
  changeId = "",
) =>
  `${ACTION_CODES[action]}:${appointmentId}${
    changeId ? `:${changeId.slice(0, STAFF_KEY_LENGTH)}` : ""
  }`;

/**
 * Picking who takes a confirmed reservation that has no employee yet. Two
 * full ids do not fit Telegram's 64 bytes, so the employee is named by the
 * start of their id; the salon's own employees tell which one it is.
 */
const STAFF_CODE = "st";
const STAFF_KEY_LENGTH = 8;
const STAFF_KEY_RE = /^[0-9a-f]{8}$/i;

export const staffCallbackData = (appointmentId: string, employeeId: string) =>
  `${STAFF_CODE}:${appointmentId}:${employeeId.slice(0, STAFF_KEY_LENGTH)}`;

/** Whether a button's short key names this employee, or this request. */
export const matchesStaffKey = (employeeId: string, staffKey: string) =>
  employeeId.toLowerCase().startsWith(staffKey.toLowerCase());

/** What a tap on one of our buttons asks for. */
export type AppointmentTap =
  | {
      action: AppointmentAction;
      appointmentId: string;
      /** Set under a request for another time; see appointmentCallbackData. */
      changeKey?: string;
    }
  | { action: "staff"; appointmentId: string; staffKey: string };

export const parseAppointmentCallback = (data: string): AppointmentTap | null => {
  const sep = data.indexOf(":");
  if (sep <= 0) return null;
  const code = data.slice(0, sep);
  if (code === STAFF_CODE) {
    const [appointmentId = "", staffKey = "", ...rest] = data
      .slice(sep + 1)
      .split(":");
    if (rest.length > 0) return null;
    if (!UUID_RE.test(appointmentId) || !STAFF_KEY_RE.test(staffKey)) return null;
    return { action: "staff", appointmentId, staffKey };
  }
  const [appointmentId = "", changeKey, ...rest] = data
    .slice(sep + 1)
    .split(":");
  if (rest.length > 0 || !UUID_RE.test(appointmentId)) return null;
  if (changeKey !== undefined && !STAFF_KEY_RE.test(changeKey)) return null;
  const action = (Object.keys(ACTION_CODES) as AppointmentAction[]).find(
    (key) => ACTION_CODES[key] === code,
  );
  if (!action) return null;
  return changeKey
    ? { action, appointmentId, changeKey }
    : { action, appointmentId };
};

/**
 * The page of waiting reservations in the salon's admin; "" where Telegram
 * would refuse the link (it accepts only public https addresses, so not a
 * development machine).
 */
export const adminPendingUrl = (origin: string) =>
  adminPageUrl(origin, "/admin/rezervacije");

/** The calendar of confirmed appointments; "" as for adminPendingUrl. */
export const adminCalendarUrl = (origin: string) =>
  adminPageUrl(origin, "/admin/termini");

function adminPageUrl(origin: string, path: string) {
  const base = origin.trim().replace(/\/+$/, "");
  if (!/^https:\/\/[^/]+\.[^/]+$/.test(base)) return "";
  if (/^https:\/\/[^/]*localhost(:\d+)?$/.test(base)) return "";
  return `${base}${path}`;
}

/**
 * Buttons under a reservation that waits for the salon's answer, or, with
 * `changeId`, under a client's request to move that appointment.
 */
export const pendingKeyboard = (
  appointmentId: string,
  origin = "",
  changeId = "",
): TelegramKeyboard => {
  const adminUrl = adminPendingUrl(origin);
  return [
    [
      {
        text: "✅ Potvrdi",
        data: appointmentCallbackData("confirm", appointmentId, changeId),
      },
      {
        // Turning a change down cancels nothing: the old time stands.
        text: changeId ? "✖️ Odbij" : "✖️ Otkaži",
        data: appointmentCallbackData("cancel", appointmentId, changeId),
      },
    ],
    ...(adminUrl ? [[{ text: "Otvori u adminu", url: adminUrl }]] : []),
  ];
};

/**
 * The link to the calendar alone, under a message about a confirmed
 * appointment that needs no answer.
 */
export const calendarLinkKeyboard = (origin = ""): TelegramKeyboard => {
  const url = adminCalendarUrl(origin);
  return url ? [[{ text: "Otvori u adminu", url }]] : [];
};

/** Telegram shows a few names well; a bigger team picks in the admin. */
const MAX_STAFF_BUTTONS = 8;

/**
 * Buttons under a confirmed reservation nobody is assigned to: one per
 * employee who could take it, two in a row.
 */
export const staffChoiceKeyboard = (
  appointmentId: string,
  employees: { id: string; name: string }[],
  origin = "",
): TelegramKeyboard => {
  const rows: TelegramKeyboard = [];
  const shown = employees.slice(0, MAX_STAFF_BUTTONS);
  for (let index = 0; index < shown.length; index += 2) {
    rows.push(
      shown.slice(index, index + 2).map((employee) => ({
        text: employee.name,
        data: staffCallbackData(appointmentId, employee.id),
      })),
    );
  }
  // The waiting page lists these too, with the same choice.
  const pendingUrl = adminPendingUrl(origin);
  return [
    ...rows,
    ...(pendingUrl ? [[{ text: "Otvori u adminu", url: pendingUrl }]] : []),
  ];
};

/** The second step of cancelling, so one stray tap cannot cancel a booking. */
export const cancelStepKeyboard = (
  appointmentId: string,
  changeId = "",
): TelegramKeyboard => [
  [
    {
      text: changeId ? "Da, odbij" : "Da, otkaži",
      data: appointmentCallbackData("cancel-yes", appointmentId, changeId),
    },
    {
      text: "Nazad",
      data: appointmentCallbackData("back", appointmentId, changeId),
    },
  ],
];

export const NEW_BOOKING_TITLE = "Nova rezervacija — čeka potvrdu";
export const CHANGE_REQUEST_TITLE = "Zahtev za promenu termina";
/** The request turned down: the appointment is where it was. */
export const CHANGE_DECLINED_TITLE =
  "✖️ Promena nije prihvaćena — ostaje stari termin";
export const CHANGE_CONFIRMED_TITLE = "✅ Promena je potvrđena";
export const CHANGE_WITHDRAWN_TITLE =
  "Klijent je odustao od promene — ostaje stari termin";
/** A salon with „Uvek potvrdi“ on: the booking needs no answer. */
export const CONFIRMED_BOOKING_TITLE = "✅ Nova rezervacija — potvrđena";
/** Confirmed, and the owner chooses who takes it. */
export const PICK_STAFF_TITLE = "✅ Potvrđeno — izaberite zaposlenog";
export const STAFF_REMINDER_TITLE = "⏰ Za 2h — izaberite zaposlenog";
/** With „Uvek potvrdi“ on, a client's new time holds at once. */
export const CLIENT_MOVED_TITLE = "Klijent je promenio termin";

/**
 * The first line of a reservation message once its state is known.
 * `hasStaff` is false for a confirmed one still waiting for an employee.
 */
export const appointmentNoticeTitle = (
  status: AppointmentStatus,
  changeRequested: boolean,
  hasStaff = true,
) => {
  if (status === "pending") {
    return changeRequested ? CHANGE_REQUEST_TITLE : NEW_BOOKING_TITLE;
  }
  if (status === "confirmed") {
    return hasStaff ? "✅ Potvrđeno" : PICK_STAFF_TITLE;
  }
  if (status === "cancelled") return "✖️ Otkazano";
  if (status === "no_show") return "Klijent nije došao";
  return "Termin je završen";
};

/** A tap's answer shown over the chat; Telegram cuts it at 200 characters. */
export const callbackToast = (text: string) => {
  const clean = text.trim();
  return clean.length > 200 ? `${clean.slice(0, 199)}…` : clean;
};

/** What the bot must deliver: `/start` messages and taps on our buttons. */
export const TELEGRAM_ALLOWED_UPDATES = ["message", "callback_query"] as const;

const WEBHOOK_PATH = "/api/telegram/webhook";

/** The part of Telegram's getWebhookInfo answer we look at. */
export type TelegramWebhookInfo = { url?: string; allowed_updates?: string[] };

/** What registering has to change, if anything; null when it is all in place. */
export const telegramWebhookFix = (
  info: TelegramWebhookInfo,
  siteUrl: string,
): { url: string } | null => {
  const current = info.url?.trim() ?? "";
  const allowed = new Set(info.allowed_updates ?? []);
  // Telegram lists nothing when it delivers its default set, which has both.
  const delivers =
    info.allowed_updates === undefined ||
    TELEGRAM_ALLOWED_UPDATES.every((kind) => allowed.has(kind));
  if (current && delivers) return null;
  return { url: current || `${siteUrl.replace(/\/+$/, "")}${WEBHOOK_PATH}` };
};
