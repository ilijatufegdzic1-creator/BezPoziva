import { Resend } from "resend";
import {
  formatClosedDateLabel,
  formatTime,
  isValidEmail,
  toDateKey,
} from "@/lib/booking";
import { CALENDAR_CONTENT_TYPE, CALENDAR_FILE_NAME } from "@/lib/calendar-file";
import { type ClientLoyalty, loyaltyEmailLines } from "@/lib/loyalty";
import { mapsUrl } from "@/lib/maps";
import { changeLabel } from "@/lib/appointment-change";
import { formatEventWhen } from "@/lib/salon-events";
import type { TelegramKeyboard } from "@/lib/telegram-actions";

export const formatVisitWhen = (startIso: string) => {
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) return startIso;
  return `${formatClosedDateLabel(toDateKey(start))} ${formatTime(start)}`;
};

export const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

type BookingNoticeInput = {
  clientName: string;
  phone: string;
  email?: string;
  serviceName: string;
  startTime: string;
  note?: string;
  staffName?: string;
  /** Where it stood, or still stands, when the client changes the time. */
  previousStart?: string;
  /** Until when the salon can answer. */
  answerBy?: string;
};

const bookingNoticeLines = (input: BookingNoticeInput) => {
  const lines = [`Ime: ${input.clientName}`, `Telefon: ${input.phone}`];
  const email = input.email?.trim();
  if (email) lines.push(`Email: ${email}`);
  lines.push(
    `Usluga: ${input.serviceName}`,
    `Termin: ${formatVisitWhen(input.startTime)}`,
  );
  const change = input.previousStart
    ? changeLabel(input.previousStart, input.startTime)
    : "";
  if (change) lines.push(`Promena: ${change}`);
  if (input.answerBy) {
    lines.push(`Odgovorite do: ${formatEventWhen(input.answerBy)}`);
  }
  if (input.staffName) lines.push(`Zaposleni: ${input.staffName}`);
  const note = input.note?.trim();
  if (note) lines.push(`Napomena: ${note}`);
  return lines;
};

export const formatBookingNotice = (input: BookingNoticeInput) =>
  bookingNoticeLines(input).join("\n");

export const formatConfirmedGuestEmail = (
  input: BookingNoticeInput & {
    manageUrl: string;
    loyalty?: ClientLoyalty | null;
    salonName?: string;
    address?: string;
    salonPhone?: string;
    calendarUrl?: string;
  },
) => {
  const address = input.address?.trim();
  const salonPhone = input.salonPhone?.trim();
  return [
    "Termin je potvrđen.",
    formatBookingNotice(input),
    ...(address || salonPhone ? [""] : []),
    ...(address
      ? [`Adresa: ${address}`, `Mapa: ${mapsUrl(address, input.salonName)}`]
      : []),
    ...(salonPhone ? [`Telefon salona: ${salonPhone}`] : []),
    ...(input.calendarUrl ? ["", "Dodaj u kalendar:", input.calendarUrl] : []),
    "",
    "Otkaži ili zatraži promenu termina:",
    input.manageUrl,
    ...(input.loyalty ? ["", ...loyaltyEmailLines(input.loyalty)] : []),
  ].join("\n");
};

type LostAppointmentInput = {
  serviceName: string;
  startTime: string;
  staffName?: string;
  bookingUrl?: string;
  salonPhone?: string;
};

/** Which appointment the client is left without, and how to get another. */
const lostAppointmentEmail = (opening: string, input: LostAppointmentInput) => {
  const lines = [
    opening,
    "",
    `Usluga: ${input.serviceName}`,
    `Termin: ${formatVisitWhen(input.startTime)}`,
  ];
  if (input.staffName) lines.push(`Zaposleni: ${input.staffName}`);
  const bookingUrl = input.bookingUrl?.trim();
  if (bookingUrl) lines.push("", "Izaberite drugi termin:", bookingUrl);
  const phone = input.salonPhone?.trim();
  if (phone) lines.push("", `Telefon salona: ${phone}`);
  return lines.join("\n");
};

/**
 * The email for a request the salon could not take. It gives no reason,
 * since none is asked of whoever turns the request down.
 */
export const formatRejectedGuestEmail = (input: LostAppointmentInput) =>
  lostAppointmentEmail(
    "Nažalost, salon ne može da prihvati Vaš zahtev za ovaj termin.",
    input,
  );

/**
 * The email for a change of time the salon turned down or left unanswered.
 * The first thing it says is that the appointment the client has still holds.
 */
export const formatChangeNotMadeEmail = (input: {
  reason: "declined" | "expired";
  serviceName: string;
  /** The time that stays. */
  startTime: string;
  requestedStart: string;
  staffName?: string;
  salonPhone?: string;
  manageUrl?: string;
}) => {
  const lines = [
    input.reason === "declined"
      ? "Vaš dosadašnji termin i dalje važi. Salon nije mogao da prihvati promenu."
      : "Vaš dosadašnji termin i dalje važi. Salon nije stigao da odgovori na zahtev za promenu.",
    "",
    `Usluga: ${input.serviceName}`,
    `Važi termin: ${formatVisitWhen(input.startTime)}`,
    `Traženo vreme: ${formatVisitWhen(input.requestedStart)}`,
  ];
  if (input.staffName) lines.push(`Zaposleni: ${input.staffName}`);
  const manageUrl = input.manageUrl?.trim();
  if (manageUrl) {
    lines.push(
      "",
      "Ako ne možete da dođete, otkažite ili zatražite drugo vreme:",
      manageUrl,
    );
  }
  const phone = input.salonPhone?.trim();
  if (phone) lines.push("", `Telefon salona: ${phone}`);
  return lines.join("\n");
};

/** The email for a confirmed appointment that the salon cancelled. */
export const formatCancelledGuestEmail = (input: LostAppointmentInput) =>
  lostAppointmentEmail("Nažalost, salon je otkazao Vaš termin.", input);

/** The email for a confirmed appointment that the salon moved. */
export const formatMovedGuestEmail = (input: {
  serviceName: string;
  /** The new time. */
  startTime: string;
  previousStart: string;
  staffName?: string;
  salonPhone?: string;
  manageUrl?: string;
}) => {
  const lines = [
    "Salon je pomerio Vaš termin.",
    "",
    `Usluga: ${input.serviceName}`,
    `Novi termin: ${formatVisitWhen(input.startTime)}`,
    `Ranije: ${formatVisitWhen(input.previousStart)}`,
  ];
  if (input.staffName) lines.push(`Zaposleni: ${input.staffName}`);
  const manageUrl = input.manageUrl?.trim();
  if (manageUrl) {
    lines.push(
      "",
      "Ako Vam novo vreme ne odgovara, otkažite ili zatražite drugi termin:",
      manageUrl,
    );
  }
  const phone = input.salonPhone?.trim();
  if (phone) lines.push("", `Telefon salona: ${phone}`);
  return lines.join("\n");
};

export const formatReminderGuestEmail = (input: {
  serviceName: string;
  startTime: string;
  staffName?: string;
  address?: string;
  salonPhone?: string;
  manageUrl?: string;
}) => {
  const lines = [
    "Podsetnik za Vaš termin.",
    "",
    `Usluga: ${input.serviceName}`,
    `Termin: ${formatVisitWhen(input.startTime)}`,
  ];
  if (input.staffName) lines.push(`Zaposleni: ${input.staffName}`);
  const address = input.address?.trim();
  if (address) lines.push(`Adresa: ${address}`);
  const phone = input.salonPhone?.trim();
  if (phone) lines.push(`Telefon salona: ${phone}`);
  const manageUrl = input.manageUrl?.trim();
  if (manageUrl) {
    lines.push(
      "",
      "Ako ne možete da dođete, otkažite ili zatražite drugi termin:",
      manageUrl,
    );
  }
  return lines.join("\n");
};

/** The email that asks a client to rate the employee they were with. */
export const formatReviewGuestEmail = (input: {
  salonName: string;
  serviceName: string;
  startTime: string;
  staffName?: string;
  reviewUrl: string;
}) => {
  const lines = [
    `Hvala što ste bili kod nas (${input.salonName}).`,
    "",
    `Usluga: ${input.serviceName}`,
    `Termin: ${formatVisitWhen(input.startTime)}`,
  ];
  if (input.staffName) lines.push(`Zaposleni: ${input.staffName}`);
  lines.push(
    "",
    "Kako je bilo? Ocenite uslugu jednim dodirom:",
    input.reviewUrl,
  );
  return lines.join("\n");
};

export const formatTelegramBooking = (
  title: string,
  input: BookingNoticeInput,
) => formatTelegramNotice(title, bookingNoticeLines(input));

/** A bold first line, then "Label: value" rows with the label in bold. */
export const formatTelegramNotice = (title: string, lines: string[]) => {
  const rows = [`<b>${escapeHtml(title)}</b>`, ""];
  for (const line of lines) {
    const sep = line.indexOf(": ");
    if (sep <= 0) {
      rows.push(escapeHtml(line));
      continue;
    }
    const label = line.slice(0, sep);
    const value = line.slice(sep + 2);
    rows.push(`<b>${escapeHtml(label)}</b>: ${escapeHtml(value)}`);
  }
  return rows.join("\n");
};

export type DailyReviewNotice = {
  salonName: string;
  dateKey: string;
  completed: number;
  noShow: number;
  pending: number;
  /** Today's appointments that took place without an employee picked. */
  unassigned?: number;
  earnings: string;
  staffEarnings: string;
  tomorrowCount: number;
  tomorrowFirstTime?: string;
};

const tomorrowConfirmedLabel = (count: number) => {
  if (count === 1) return "1 potvrđen";
  if (count >= 2 && count <= 4) return `${count} potvrđena`;
  return `${count} potvrđenih`;
};

export const formatTelegramDailyReview = (input: DailyReviewNotice) => {
  const rows = [
    `<b>${escapeHtml(`📝 Pregled dana — ${input.salonName}`)}</b>`,
    escapeHtml(formatClosedDateLabel(input.dateKey)),
    "",
    `<b>Završeno</b>: ${input.completed}`,
    `<b>Nisu došli</b>: ${input.noShow}`,
    `<b>Čeka potvrdu</b>: ${input.pending}`,
    // Only a salon that picks the employee itself can have these.
    ...(input.unassigned ? [`<b>Bez zaposlenog</b>: ${input.unassigned}`] : []),
    "",
    `<b>Zarada</b>: ${escapeHtml(input.earnings)}`,
  ];
  const staffEarnings = input.staffEarnings.trim();
  if (staffEarnings) {
    rows.push(`Po zaposlenom: ${escapeHtml(staffEarnings)}`);
  }
  rows.push("");
  if (input.tomorrowCount > 0 && input.tomorrowFirstTime) {
    rows.push(
      escapeHtml(
        `Sutra: ${tomorrowConfirmedLabel(input.tomorrowCount)}, prvi u ${input.tomorrowFirstTime}`,
      ),
    );
  } else {
    rows.push(escapeHtml("Sutra: nema potvrđenih"));
  }
  return rows.join("\n");
};

export const formatMarketingLeadTelegram = (input: {
  name: string;
  salon: string;
  address?: string;
  phone: string;
  message?: string;
}) => {
  const rows = [
    `<b>${escapeHtml("BezPoziva — novi upit za sajt")}</b>`,
    "",
    `<b>Ime</b>: ${escapeHtml(input.name)}`,
    `<b>Salon</b>: ${escapeHtml(input.salon)}`,
    ...(input.address?.trim()
      ? [`<b>Adresa</b>: ${escapeHtml(input.address.trim())}`]
      : []),
    `<b>Telefon</b>: ${escapeHtml(input.phone)}`,
  ];
  const message = input.message?.trim();
  if (message) {
    rows.push("", `<b>Poruka</b>: ${escapeHtml(message)}`);
  }
  return rows.join("\n");
};

const telegramMarkup = (keyboard: TelegramKeyboard) => ({
  inline_keyboard: keyboard.map((row) =>
    row.map((button) =>
      "url" in button
        ? { text: button.text, url: button.url }
        : { text: button.text, callback_data: button.data },
    ),
  ),
});

/** How long handing one email to Resend may take before it counts as failed. */
export const EMAIL_TIMEOUT_MS = 15_000;

const withinTime = async <T>(work: Promise<T>, ms: number): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new DOMException("Timed out", "TimeoutError")),
          ms,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
};

/** How long one Telegram call may take before it counts as failed. */
export const TELEGRAM_TIMEOUT_MS = 10_000;

/**
 * One Bot API call. Returns Telegram's `result` (true where it has none), or
 * null when the call failed, with the reason in the log. Never throws.
 */
export const callTelegram = async (
  method: string,
  body: Record<string, unknown>,
): Promise<unknown> => {
  try {
    const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
    if (!token) return null;
    const response = await fetch(
      `https://api.telegram.org/bot${token}/${method}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TELEGRAM_TIMEOUT_MS),
      },
    );
    const payload = (await response.json().catch(() => null)) as {
      ok?: boolean;
      result?: unknown;
      description?: string;
    } | null;
    if (!response.ok || !payload?.ok) {
      const reason = payload?.description ?? "";
      // An edit that changes nothing is refused too; that is no failure.
      if (!reason.includes("message is not modified")) {
        console.error("[telegram]", method, response.status, reason);
      }
      return null;
    }
    return payload.result ?? true;
  } catch (error) {
    // Visit/booking must never fail because Telegram is down.
    console.error(
      "[telegram]",
      method,
      error instanceof Error ? `${error.name}: ${error.message}` : error,
    );
    return null;
  }
};

const telegramText = (text: string) => text.replaceAll("\\n", "\n").trim();

/**
 * Sends one HTML message to one chat, with buttons under it when a keyboard
 * is given. `silent` delivers it without a sound. Never throws.
 */
export const sendTelegramMessage = async (
  chatId: string,
  text: string,
  keyboard?: TelegramKeyboard,
  { silent = false }: { silent?: boolean } = {},
) => {
  const message = telegramText(text);
  if (!chatId.trim() || !message) return false;
  const result = await callTelegram("sendMessage", {
    chat_id: chatId.trim(),
    text: message,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    ...(silent ? { disable_notification: true } : {}),
    ...(keyboard?.length ? { reply_markup: telegramMarkup(keyboard) } : {}),
  });
  return result !== null;
};

/**
 * Rewrites a message the bot sent earlier. Without a keyboard its buttons are
 * removed. False also when the message already reads this way.
 */
export const editTelegramMessage = async (
  chatId: string,
  messageId: number,
  text: string,
  keyboard?: TelegramKeyboard,
) => {
  const message = telegramText(text);
  if (!chatId.trim() || !message) return false;
  const result = await callTelegram("editMessageText", {
    chat_id: chatId.trim(),
    message_id: messageId,
    text: message,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: telegramMarkup(keyboard ?? []),
  });
  return result !== null;
};

/** Swaps only the buttons under a message; its text stays. */
export const editTelegramKeyboard = async (
  chatId: string,
  messageId: number,
  keyboard: TelegramKeyboard,
) => {
  if (!chatId.trim()) return false;
  const result = await callTelegram("editMessageReplyMarkup", {
    chat_id: chatId.trim(),
    message_id: messageId,
    reply_markup: telegramMarkup(keyboard),
  });
  return result !== null;
};

/**
 * Ends the spinner on a tapped button. `text` shows briefly over the chat, or
 * as a window the owner has to close when `alert` is set.
 */
export const answerTelegramCallback = async (
  callbackId: string,
  text = "",
  alert = false,
) => {
  const result = await callTelegram("answerCallbackQuery", {
    callback_query_id: callbackId,
    ...(text ? { text, show_alert: alert } : {}),
  });
  return result !== null;
};

/**
 * Message to us, the people running BezPoziva: site leads, visits of the
 * demos, subscriptions about to expire. Salon owners are reached through
 * notifySalonTelegram in salon-notify.
 */
export const notifyOperatorTelegram = (
  text: string,
  keyboard?: TelegramKeyboard,
  options?: { silent?: boolean },
) =>
  sendTelegramMessage(
    process.env.TELEGRAM_CHAT_ID?.trim() ?? "",
    text,
    keyboard,
    options,
  );

/** `Name <address>` with the salon's name in front of our sending address. */
export const emailFromSalon = (from: string, salonName?: string) => {
  const name = (salonName ?? "").replace(/["<>\r\n]/g, "").trim();
  if (!name) return from;
  const address = from.match(/<([^>]+)>/)?.[1] ?? from;
  return `"${name}" <${address.trim()}>`;
};

/**
 * Addresses reserved for examples (RFC 2606): nothing sent there arrives.
 * The demo's „Popuni primer“ uses one, so its mail is not sent at all.
 */
export const isPlaceholderEmail = (address: string) =>
  /@(?:[^@\s]+\.)?(?:example\.(?:com|org|net)|[^@\s.]+\.(?:test|example|invalid))$/i.test(
    address.trim(),
  ) || /@(?:test|example|invalid)$/i.test(address.trim());

type GuestEmail = {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
  /** Shown as the sender's name; the address stays ours. */
  fromName?: string;
  /** The appointment as a calendar file, see calendar-file.ts. */
  calendarFile?: string;
  /** One email per key, however many times it is sent; see emailKey. */
  key?: string;
};

/**
 * "sent" once Resend has accepted the email; "rejected" when the address
 * itself is no good, so trying again is pointless; "failed" for everything
 * that may pass later. Never throws; the reason of a failure goes to the
 * log, without the client's address.
 */
export const sendGuestEmail = async (
  input: GuestEmail,
): Promise<"sent" | "rejected" | "failed"> => {
  try {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    const from = process.env.RESEND_FROM?.trim();
    const to = input.to.trim();
    if (!isValidEmail(to) || isPlaceholderEmail(to)) return "rejected";
    if (!apiKey || !from) return "failed";

    const resend = new Resend(apiKey);
    const replyTo = input.replyTo?.trim();
    const sending = resend.emails.send(
      {
        from: emailFromSalon(from, input.fromName),
        to,
        subject: input.subject,
        text: input.text,
        ...(replyTo ? { replyTo } : {}),
        ...(input.calendarFile
          ? {
              attachments: [
                {
                  filename: CALENDAR_FILE_NAME,
                  content: Buffer.from(input.calendarFile, "utf8"),
                  contentType: CALENDAR_CONTENT_TYPE,
                },
              ],
            }
          : {}),
      },
      input.key ? { idempotencyKey: input.key } : {},
    );
    const { error } = await withinTime(sending, EMAIL_TIMEOUT_MS);
    if (error) {
      console.error("[email]", error.statusCode, error.name, error.message);
      return error.name === "validation_error" &&
        /invalid `to`/i.test(error.message)
        ? "rejected"
        : "failed";
    }
    return "sent";
  } catch (error) {
    // Confirming a reservation must never fail because email is down.
    console.error("[email]", error);
    return "failed";
  }
};
