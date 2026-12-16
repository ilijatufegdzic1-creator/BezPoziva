import { Resend } from "resend";
import { formatClosedDateLabel, formatTime, toDateKey } from "@/lib/booking";
import { type ClientLoyalty, loyaltyEmailLines } from "@/lib/loyalty";

export const formatVisitWhen = (startIso: string) => {
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) return startIso;
  return `${formatClosedDateLabel(toDateKey(start))} ${formatTime(start)}`;
};

const escapeHtml = (value: string) =>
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
};

const bookingNoticeLines = (input: BookingNoticeInput) => {
  const lines = [`Ime: ${input.clientName}`, `Telefon: ${input.phone}`];
  const email = input.email?.trim();
  if (email) lines.push(`Email: ${email}`);
  lines.push(
    `Usluga: ${input.serviceName}`,
    `Termin: ${formatVisitWhen(input.startTime)}`,
  );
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
  },
) =>
  [
    "Termin je potvrđen.",
    formatBookingNotice(input),
    "",
    "Otkaži ili zatraži promenu termina:",
    input.manageUrl,
    ...(input.loyalty ? ["", ...loyaltyEmailLines(input.loyalty)] : []),
  ].join("\n");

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

export const formatTelegramBooking = (
  title: string,
  input: BookingNoticeInput,
) => {
  const rows = [`<b>${escapeHtml(title)}</b>`, ""];
  for (const line of bookingNoticeLines(input)) {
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

/** Sends one HTML message to one chat. Never throws. */
export const sendTelegramMessage = async (chatId: string, text: string) => {
  try {
    const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
    const message = text.replaceAll("\\n", "\n").trim();
    if (!token || !chatId.trim() || !message) return false;

    const response = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId.trim(),
          text: message,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
      },
    );
    await response.text();
    return response.ok;
  } catch {
    // Visit/booking must never fail because Telegram is down.
    return false;
  }
};

/**
 * Message to us, the people running BezPoziva: site leads, demo bookings,
 * subscriptions about to expire. Salon owners are reached through
 * notifySalonTelegram in salon-notify.
 */
export const notifyOperatorTelegram = (text: string) =>
  sendTelegramMessage(process.env.TELEGRAM_CHAT_ID?.trim() ?? "", text);

/** `Name <address>` with the salon's name in front of our sending address. */
export const emailFromSalon = (from: string, salonName?: string) => {
  const name = (salonName ?? "").replace(/["<>\r\n]/g, "").trim();
  if (!name) return from;
  const address = from.match(/<([^>]+)>/)?.[1] ?? from;
  return `"${name}" <${address.trim()}>`;
};

/** True once Resend has accepted the email. Never throws. */
export const notifyGuestEmail = async (input: {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
  /** Shown as the sender's name; the address stays ours. */
  fromName?: string;
}) => {
  try {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    const from = process.env.RESEND_FROM?.trim();
    const to = input.to.trim();
    if (!apiKey || !from || !to) return false;

    const resend = new Resend(apiKey);
    const replyTo = input.replyTo?.trim();
    const { error } = await resend.emails.send({
      from: emailFromSalon(from, input.fromName),
      to,
      subject: input.subject,
      text: input.text,
      ...(replyTo ? { replyTo } : {}),
    });
    return !error;
  } catch {
    // Confirming a reservation must never fail because email is down.
    return false;
  }
};
