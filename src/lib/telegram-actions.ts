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

export const appointmentCallbackData = (
  action: AppointmentAction,
  appointmentId: string,
) => `${ACTION_CODES[action]}:${appointmentId}`;

export const parseAppointmentCallback = (
  data: string,
): { action: AppointmentAction; appointmentId: string } | null => {
  const sep = data.indexOf(":");
  if (sep <= 0) return null;
  const code = data.slice(0, sep);
  const appointmentId = data.slice(sep + 1);
  if (!UUID_RE.test(appointmentId)) return null;
  const action = (Object.keys(ACTION_CODES) as AppointmentAction[]).find(
    (key) => ACTION_CODES[key] === code,
  );
  return action ? { action, appointmentId } : null;
};

/**
 * The page of waiting reservations in the salon's admin; "" where Telegram
 * would refuse the link (it accepts only public https addresses, so not a
 * development machine).
 */
export const adminPendingUrl = (origin: string) => {
  const base = origin.trim().replace(/\/+$/, "");
  if (!/^https:\/\/[^/]+\.[^/]+$/.test(base)) return "";
  if (/^https:\/\/[^/]*localhost(:\d+)?$/.test(base)) return "";
  return `${base}/admin/rezervacije`;
};

/** Buttons under a reservation that waits for the salon's answer. */
export const pendingKeyboard = (
  appointmentId: string,
  origin = "",
): TelegramKeyboard => {
  const adminUrl = adminPendingUrl(origin);
  return [
    [
      {
        text: "✅ Potvrdi",
        data: appointmentCallbackData("confirm", appointmentId),
      },
      {
        text: "✖️ Otkaži",
        data: appointmentCallbackData("cancel", appointmentId),
      },
    ],
    ...(adminUrl ? [[{ text: "Otvori u adminu", url: adminUrl }]] : []),
  ];
};

/** The second step of cancelling, so one stray tap cannot cancel a booking. */
export const cancelStepKeyboard = (appointmentId: string): TelegramKeyboard => [
  [
    {
      text: "Da, otkaži",
      data: appointmentCallbackData("cancel-yes", appointmentId),
    },
    { text: "Nazad", data: appointmentCallbackData("back", appointmentId) },
  ],
];

export const NEW_BOOKING_TITLE = "Nova rezervacija — čeka potvrdu";
export const CHANGE_REQUEST_TITLE = "Zahtev za promenu termina";

/** The first line of a reservation message once its state is known. */
export const appointmentNoticeTitle = (
  status: AppointmentStatus,
  changeRequested: boolean,
) => {
  if (status === "pending") {
    return changeRequested ? CHANGE_REQUEST_TITLE : NEW_BOOKING_TITLE;
  }
  if (status === "confirmed") return "✅ Potvrđeno";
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
