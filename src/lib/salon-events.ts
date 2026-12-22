import {
  addCalendarDays,
  formatDayLabel,
  formatTime,
  toDateKey,
} from "@/lib/booking";

/**
 * What can happen in a salon and how the "Obaveštenja" page words it. The
 * rows themselves are written and read in salon-events-data.
 */
export const SALON_EVENT_TYPES = [
  /** A client booked online and waits for the salon's answer. */
  "booked",
  /** A client booked online in a salon that confirms at once. */
  "booked_confirmed",
  /** The salon confirmed a waiting reservation. */
  "confirmed",
  "client_cancelled",
  /** A client asked for another time; it waits for the salon's answer. */
  "client_move_request",
  /** A client took another time in a salon that confirms at once. */
  "client_moved",
  /** The client took back a request for another time. */
  "change_withdrawn",
  /** The salon turned down another time; the appointment stays as it was. */
  "change_declined",
  /** Nobody answered in time; the appointment stays as it was. */
  "change_expired",
  /** The salon cancelled an appointment or refused a reservation. */
  "salon_cancelled",
  "salon_moved",
  /** The salon wrote an appointment in itself. */
  "salon_added",
  "no_show",
  /** Nobody answered the reservation before its time came. */
  "expired",
  /** An email to the client has not gone out, so the salon can call them. */
  "email_failed",
  "review",
  "daily_review",
] as const;

export type SalonEventType = (typeof SALON_EVENT_TYPES)[number];

export const isSalonEventType = (value: unknown): value is SalonEventType =>
  (SALON_EVENT_TYPES as readonly string[]).includes(value as string);

/** What only some kinds of event carry. */
export type SalonEventMeta = {
  /** Where the appointment stood before a move. */
  previousStart?: string;
  /** The time a client asked for and did not get. */
  requestedStart?: string;
  /** The email cannot arrive: the address itself is no good. */
  badAddress?: boolean;
  rating?: number;
  comment?: string;
  /** The employee a rating is for, so the row can lead to their profile. */
  staffId?: string;
  /** The day's review. */
  completed?: number;
  noShow?: number;
  earnings?: string;
};

export type SalonEvent = {
  id: string;
  type: SalonEventType;
  appointmentId: string | null;
  clientName: string;
  serviceName: string;
  staffName: string;
  /** The appointment's start as it was when this happened. */
  startTime: string | null;
  /** The employee who did it from their own page; empty otherwise. */
  actorName: string;
  meta: SalonEventMeta;
  createdAt: string;
};

export type SalonEventFilter = "all" | "bookings" | "cancellations" | "reviews";

export const SALON_EVENT_FILTERS: Array<{
  id: SalonEventFilter;
  label: string;
}> = [
  { id: "all", label: "Sve" },
  { id: "bookings", label: "Rezervacije" },
  { id: "cancellations", label: "Otkazivanja" },
  { id: "reviews", label: "Ocene" },
];

const FILTER_TYPES: Record<
  Exclude<SalonEventFilter, "all">,
  SalonEventType[]
> = {
  bookings: [
    "booked",
    "booked_confirmed",
    "confirmed",
    "client_move_request",
    "client_moved",
    "change_withdrawn",
    "change_declined",
    "change_expired",
    "salon_moved",
    "salon_added",
    "email_failed",
  ],
  cancellations: ["client_cancelled", "salon_cancelled", "expired", "no_show"],
  reviews: ["review"],
};

export const isSalonEventFilter = (value: unknown): value is SalonEventFilter =>
  SALON_EVENT_FILTERS.some((item) => item.id === value);

/** The kinds a filter shows; null for everything. */
export const salonEventFilterTypes = (filter: SalonEventFilter) =>
  filter === "all" ? null : FILTER_TYPES[filter];

/** How the row is coloured: good news, bad news, something waiting, or plain. */
export type SalonEventTone = "good" | "bad" | "wait" | "plain";

export const salonEventTone = (type: SalonEventType): SalonEventTone => {
  switch (type) {
    case "booked":
    case "client_move_request":
      return "wait";
    case "booked_confirmed":
    case "confirmed":
      return "good";
    case "client_cancelled":
    case "salon_cancelled":
    case "no_show":
    case "expired":
    case "email_failed":
      return "bad";
    default:
      return "plain";
  }
};

const TITLES: Record<SalonEventType, string> = {
  booked: "Nova rezervacija čeka potvrdu",
  booked_confirmed: "Nova rezervacija, potvrđena odmah",
  confirmed: "Termin je potvrđen",
  client_cancelled: "Klijent je otkazao termin",
  client_move_request: "Klijent traži drugi termin",
  client_moved: "Klijent je promenio termin",
  change_withdrawn: "Klijent je odustao od promene termina",
  change_declined: "Promena nije prihvaćena, ostaje stari termin",
  change_expired: "Promena nije potvrđena na vreme, ostaje stari termin",
  salon_cancelled: "Termin je otkazan",
  salon_moved: "Termin je pomeren",
  salon_added: "Upisan je nov termin",
  no_show: "Klijent nije došao",
  expired: "Rezervacija je istekla bez potvrde",
  email_failed: "Email klijentu još nije poslat",
  review: "Nova ocena",
  daily_review: "Pregled dana",
};

/** The first line of a row: what happened. */
export const salonEventTitle = (event: SalonEvent) => {
  if (event.type === "review" && event.meta.rating) {
    return `Nova ocena: ${event.meta.rating}/5`;
  }
  if (event.type === "email_failed" && event.meta.badAddress) {
    return "Email klijentu nije poslat";
  }
  const title =
    event.type === "confirmed" && event.meta.previousStart
      ? "Promena termina je potvrđena"
      : TITLES[event.type];
  // The owner's own actions name nobody; an employee's name theirs.
  return event.actorName ? `${title} (zaposleni: ${event.actorName})` : title;
};

/** "sre 23. dec u 14:00", in salon time. */
export const formatEventWhen = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const label = formatDayLabel(toDateKey(date));
  return `${label.short.toLowerCase()} ${label.day}. ${label.month} u ${formatTime(date)}`;
};

/** The second line: who, what and when. */
export const salonEventDetail = (event: SalonEvent) => {
  if (event.type === "daily_review") {
    const parts = [`Završeno: ${event.meta.completed ?? 0}`];
    if (event.meta.noShow) parts.push(`Nisu došli: ${event.meta.noShow}`);
    if (event.meta.earnings) parts.push(`Zarada: ${event.meta.earnings}`);
    return parts.join(" · ");
  }
  if (event.type === "review") {
    return [
      event.staffName && `Zaposleni: ${event.staffName}`,
      event.clientName,
      event.serviceName,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  return [
    event.clientName,
    event.serviceName,
    event.startTime ? formatEventWhen(event.startTime) : "",
    event.staffName,
  ]
    .filter(Boolean)
    .join(" · ");
};

/** A third line where there is more to say; empty otherwise. */
export const salonEventExtra = (event: SalonEvent) => {
  if (event.type === "review") {
    const comment = event.meta.comment?.trim();
    return comment ? `„${comment}“` : "";
  }
  if (event.type === "email_failed") {
    return event.meta.badAddress
      ? "Email adresa nije ispravna. Javite klijentu telefonom."
      : "Pokušavamo ponovo. Ako je hitno, javite klijentu telefonom.";
  }
  if (event.meta.previousStart) {
    const before = formatEventWhen(event.meta.previousStart);
    if (!before) return "";
    // Until the salon answers, the old time is the one that holds.
    return event.type === "client_move_request"
      ? `Sadašnji termin: ${before}`
      : `Ranije: ${before}`;
  }
  if (event.meta.requestedStart) {
    const asked = formatEventWhen(event.meta.requestedStart);
    return asked ? `Traženo vreme: ${asked}` : "";
  }
  return "";
};

/** Where a tap on the row leads. */
export const salonEventHref = (event: SalonEvent) => {
  switch (event.type) {
    case "booked":
    case "client_move_request":
      return "/admin/rezervacije";
    case "review":
      return event.meta.staffId
        ? `/admin/zaposleni/${event.meta.staffId}`
        : "/admin/zaposleni";
    case "daily_review":
      return "/admin/statistika";
    default:
      return "/admin/termini";
  }
};

/** "Danas", "Juče", or the day written out. */
export const eventDayLabel = (dateKey: string, today: string) => {
  if (dateKey === today) return "Danas";
  if (dateKey === addCalendarDays(today, -1)) return "Juče";
  const full = formatDayLabel(dateKey).full;
  return full.charAt(0).toUpperCase() + full.slice(1);
};

/** When it happened, at the right of the row: "sada", "pre 5 min", "13:20". */
export const eventTimeLabel = (createdAt: string, nowMs: number) => {
  const at = new Date(createdAt);
  if (Number.isNaN(at.getTime())) return "";
  const minutes = Math.floor((nowMs - at.getTime()) / 60_000);
  if (minutes < 1) return "sada";
  if (minutes < 60) return `pre ${minutes} min`;
  return formatTime(at);
};

/** Rows as they come (newest first), cut into salon days. */
export const groupEventsByDay = (events: SalonEvent[]) => {
  const groups: Array<{ dateKey: string; events: SalonEvent[] }> = [];
  for (const event of events) {
    const dateKey = toDateKey(new Date(event.createdAt));
    const last = groups[groups.length - 1];
    if (last && last.dateKey === dateKey) last.events.push(event);
    else groups.push({ dateKey, events: [event] });
  }
  return groups;
};

/**
 * Whether the owner has not seen this yet. Without a "seen" mark (a new
 * device) only the last two days count, so the badge does not open on 99+.
 */
export const UNSEEN_WINDOW_MS = 48 * 60 * 60 * 1000;

export const unseenSince = (
  seenAt: string | null,
  nowMs: number,
  windowMs: number = UNSEEN_WINDOW_MS,
) => {
  const floor = nowMs - windowMs;
  const seen = seenAt ? new Date(seenAt).getTime() : NaN;
  return new Date(Number.isNaN(seen) ? floor : Math.max(seen, floor)).toISOString();
};
