import {
  type SalonEvent,
  type SalonEventType,
  formatEventWhen,
  salonEventTitle,
} from "@/lib/salon-events";

/**
 * Which of the salon's notifications also go out as Telegram messages. The
 * owner chooses on top of "Obaveštenja"; the page itself always lists
 * everything. The choice is read and saved in telegram-notify-data.
 */
export const TELEGRAM_KINDS = [
  "bookings",
  "changes",
  "cancellations",
  "staff_pick",
  "daily_review",
  "reviews",
  "staff_actions",
] as const;

export type TelegramKind = (typeof TELEGRAM_KINDS)[number];

export const isTelegramKind = (value: unknown): value is TelegramKind =>
  (TELEGRAM_KINDS as readonly string[]).includes(value as string);

type KindInfo = {
  label: string;
  /** What the (i) next to the switch explains. */
  info: string;
  /**
   * On unless the owner turns it off. The kinds every salon got before the
   * choice existed stay on; the newer ones wait to be asked for.
   */
  defaultOn: boolean;
};

export const TELEGRAM_KIND_INFO: Record<TelegramKind, KindInfo> = {
  bookings: {
    label: "Nove rezervacije",
    info: "Stiže kad klijent zakaže termin preko sajta. Ako rezervacije čekaju Vašu potvrdu, ispod poruke su dugmad Potvrdi i Otkaži.",
    defaultOn: true,
  },
  changes: {
    label: "Promene termina",
    info: "Stiže kad klijent preko svog linka pomeri termin ili zatraži drugo vreme.",
    defaultOn: true,
  },
  cancellations: {
    label: "Otkazivanja",
    info: "Stiže kad klijent preko svog linka otkaže termin.",
    defaultOn: true,
  },
  staff_pick: {
    label: "Izbor zaposlenog",
    info: "Stiže 2 sata pre termina koji još nema zaposlenog, sa dugmadima da ga izaberete.",
    defaultOn: true,
  },
  daily_review: {
    label: "Pregled dana",
    info: "Stiže uveče, kad se završi radni dan: koliko je termina završeno, ko nije došao, kolika je zarada i šta Vas čeka sutra.",
    defaultOn: true,
  },
  reviews: {
    label: "Ocene",
    info: "Stiže kad klijent oceni uslugu, sa ocenom i komentarom.",
    defaultOn: false,
  },
  staff_actions: {
    label: "Radnje zaposlenih",
    info: "Stiže kad zaposleni sa svoje stranice upiše, pomeri ili otkaže termin, ili označi da klijent nije došao.",
    defaultOn: false,
  },
};

export type TelegramChoices = Record<TelegramKind, boolean>;

/**
 * The choice as it stands: what is stored (only the switches the owner has
 * touched) over the defaults. Anything else in the stored value is ignored.
 */
export const telegramChoices = (stored: unknown): TelegramChoices => {
  const saved =
    stored && typeof stored === "object" && !Array.isArray(stored)
      ? (stored as Record<string, unknown>)
      : {};
  return Object.fromEntries(
    TELEGRAM_KINDS.map((kind) => [
      kind,
      typeof saved[kind] === "boolean"
        ? (saved[kind] as boolean)
        : TELEGRAM_KIND_INFO[kind].defaultOn,
    ]),
  ) as TelegramChoices;
};

/**
 * The switches a salon is shown. The reminder to pick an employee exists
 * only where bookings are confirmed at once and the owner picks who takes
 * them; elsewhere that message is never sent, so its switch would do nothing.
 */
export const telegramKindsShown = (automation: {
  autoConfirm: boolean;
  manualStaffChoice: boolean;
}): TelegramKind[] =>
  TELEGRAM_KINDS.filter(
    (kind) =>
      kind !== "staff_pick" ||
      (automation.autoConfirm && automation.manualStaffChoice),
  );

const STAFF_ACTIONS: SalonEventType[] = [
  "salon_added",
  "salon_moved",
  "salon_cancelled",
  "no_show",
];

/**
 * The Telegram kind of something written to "Obaveštenja", for the kinds
 * that have no message of their own elsewhere: a rating, and what an
 * employee did from their own page. Null for everything else.
 */
export const telegramEventKind = (
  type: SalonEventType,
  actorName: string,
): TelegramKind | null => {
  if (type === "review") return "reviews";
  return actorName.trim() && STAFF_ACTIONS.includes(type)
    ? "staff_actions"
    : null;
};

/** The message for such an event: its first line and the "Label: value" rows. */
export const telegramEventNotice = (event: SalonEvent) => {
  const lines: string[] = [];
  const add = (label: string, value: string) => {
    if (value.trim()) lines.push(`${label}: ${value.trim()}`);
  };
  if (event.type === "review") {
    add("Zaposleni", event.staffName);
    add("Klijent", event.clientName);
    add("Usluga", event.serviceName);
    add("Komentar", event.meta.comment ?? "");
    return { title: `⭐ ${salonEventTitle(event)}`, lines };
  }
  add("Klijent", event.clientName);
  add("Usluga", event.serviceName);
  add("Termin", event.startTime ? formatEventWhen(event.startTime) : "");
  add(
    "Ranije",
    event.meta.previousStart ? formatEventWhen(event.meta.previousStart) : "",
  );
  return { title: salonEventTitle(event), lines };
};
