import {
  type BookingHorizon,
  type SlotRules,
  DEFAULT_SLOT_RULES,
  employeeStarts,
  horizonLabel,
  isPlainGrid,
  thinStarts,
} from "@/lib/slot-rules";

export type Service = {
  id: string;
  name: string;
  duration: number;
  price: string;
  sortOrder: number;
  category: string;
  details: string;
  /** No longer offered; kept for the appointments it is written into. */
  archived?: boolean;
};

export type ServiceCategory = {
  id: string;
  name: string;
  sortOrder: number;
};

export const CURRENCIES = ["RSD", "EUR"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const isCurrency = (value: string): value is Currency =>
  CURRENCIES.includes(value as Currency);

export const parsePrice = (price: string) => {
  const trimmed = price.trim();
  const match = trimmed.match(/^(.*?)\s*(RSD|EUR)$/i);
  if (match) {
    return {
      amount: match[1].trim(),
      currency: match[2].toUpperCase() as Currency,
    };
  }
  return { amount: trimmed, currency: "RSD" as const };
};

export const formatPrice = (amount: string, currency: Currency) => {
  const cleaned = amount.replace(/\s*(RSD|EUR)\s*$/i, "").trim();
  return cleaned ? `${cleaned} ${currency}` : "";
};

export type AppointmentStatus =
  | "pending"
  | "confirmed"
  | "cancelled"
  | "no_show"
  | "completed";

export const occupiesSlot = (status: AppointmentStatus) =>
  status !== "cancelled" && status !== "no_show";

export const normalizePhone = (value: string) => {
  const digits = value.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("381") && digits.length > 3) {
    return `0${digits.slice(3)}`;
  }
  return digits;
};

export const BOOKING_FIELD_LIMITS = {
  clientName: 80,
  phone: 30,
  email: 120,
  note: 500,
} as const;

export const isValidEmail = (value: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

/**
 * A phone somebody can be called on: digits with the usual separators, and
 * 8 to 15 of them. Stops "abc" and half-typed numbers, not real formats.
 */
export const isValidPhone = (value: string) => {
  const trimmed = value.trim();
  if (!/^\+?[\d\s()./-]+$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "").length;
  return digits >= 8 && digits <= 15;
};

export type AppointmentChange = {
  /** The confirmed appointment that would move. */
  appointmentId: string;
  /** When it starts now. */
  from: string;
  /** Until when the salon can answer. */
  answerBy: string;
};

export type Appointment = {
  id: string;
  clientName: string;
  phone: string;
  email: string;
  serviceId: string;
  serviceIds?: string[];
  /**
   * What each service cost when the appointment was made, by service id.
   * Only where the server asked for prices; see appointmentServicePrices.
   */
  servicePrices?: Record<string, string>;
  staffId: string | null;
  startTime: string;
  endTime: string;
  note: string;
  status: AppointmentStatus;
  clientRescheduleRequested?: boolean;
  /**
   * Set on a client's request to move a confirmed appointment: this one only
   * holds the new time, and goes away with the salon's answer.
   */
  change?: AppointmentChange;
  /** When the reservation was made. */
  createdAt?: string;
};

export type BusyInterval = {
  staffId: string | null;
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
};

export type DayBreak = { start: string; end: string };

export type BusinessHours = {
  day: number;
  label: string;
  enabled: boolean;
  start: string;
  end: string;
  /** Pause inside the working day ("13:00"); both empty when there is none. */
  breakStart?: string;
  breakEnd?: string;
  /** The salon's own pause, which holds for every employee; set by clampHoursToSalon. */
  salonBreak?: DayBreak;
};

const validBreak = (start?: string, end?: string): DayBreak | null =>
  start && end && start < end ? { start, end } : null;

/** The day's own pause, or null when none is set. */
export const ownBreak = (hours: BusinessHours) =>
  validBreak(hours.breakStart, hours.breakEnd);

/** Every pause nothing can be booked into on that day: the day's own and the salon's. */
export const dayBreaks = (hours: BusinessHours): DayBreak[] =>
  [ownBreak(hours), hours.salonBreak ?? null].filter(
    (item): item is DayBreak => item !== null,
  );

export const HOURS_COLUMNS =
  "day, enabled, start_time, end_time, break_start, break_end";

/**
 * Odmor: whole days one employee takes no appointments while the salon stays
 * open. Date keys ("2026-12-21"), both ends included.
 */
export type TimeOff = { start: string; end: string };

export const isOnTimeOff = (dateKey: string, timeOff: TimeOff[] | undefined) =>
  Boolean(
    timeOff?.some((item) => item.start <= dateKey && dateKey <= item.end),
  );

/** The period that covers `dateKey`, joined with the ones that follow it without a gap. */
export const timeOffAround = (
  dateKey: string,
  timeOff: TimeOff[] | undefined,
): TimeOff | null => {
  const sorted = [...(timeOff ?? [])].sort((a, b) =>
    a.start.localeCompare(b.start),
  );
  const first = sorted.find(
    (item) => item.start <= dateKey && dateKey <= item.end,
  );
  if (!first) return null;
  let { end } = first;
  for (const item of sorted) {
    if (item.start <= addCalendarDays(end, 1) && item.end > end) end = item.end;
  }
  return { start: first.start, end };
};

export type Employee = {
  id: string;
  name: string;
  /** Where the photo is stored; the booking page turns it into photoUrl. */
  photoPath?: string | null;
  photoUrl?: string | null;
  hours: BusinessHours[];
  serviceIds: string[];
  /** Days this person is away; nothing can be booked with them then. */
  timeOff?: TimeOff[];
};

export const FIRST_AVAILABLE_ID = "first-available";

export const INITIAL_HOURS: BusinessHours[] = [
  { day: 1, label: "Ponedeljak", enabled: true, start: "09:00", end: "18:00" },
  { day: 2, label: "Utorak", enabled: true, start: "09:00", end: "18:00" },
  { day: 3, label: "Sreda", enabled: true, start: "09:00", end: "18:00" },
  { day: 4, label: "Četvrtak", enabled: true, start: "09:00", end: "18:00" },
  { day: 5, label: "Petak", enabled: true, start: "09:00", end: "19:00" },
  { day: 6, label: "Subota", enabled: true, start: "10:00", end: "16:00" },
  { day: 0, label: "Nedelja", enabled: false, start: "10:00", end: "16:00" },
];

export type HoursSummaryLine = {
  key: string;
  label: string;
  value: string;
  enabled: boolean;
};

const sameHours = (a: BusinessHours, b: BusinessHours) =>
  a.enabled === b.enabled &&
  (!a.enabled || (a.start === b.start && a.end === b.end));

export const summarizeBusinessHours = (
  hours: BusinessHours[],
): HoursSummaryLine[] => {
  if (hours.length === 0) return [];

  const groups: BusinessHours[][] = [];
  for (const item of hours) {
    const current = groups[groups.length - 1];
    if (current && sameHours(current[0], item)) {
      current.push(item);
    } else {
      groups.push([item]);
    }
  }

  return groups.map((group) => {
    const first = group[0];
    const last = group[group.length - 1];
    return {
      key: `${first.day}-${last.day}-${group.length}`,
      label: group.length === 1 ? first.label : `${first.label} – ${last.label}`,
      value: first.enabled ? `${first.start} – ${first.end}` : "Neradno",
      enabled: first.enabled,
    };
  });
};

/**
 * What the landing page says about today: „Danas 09:00 – 18:00“, or that the
 * salon does not work. Empty when the hours do not cover that weekday.
 */
export const todayHoursLine = (
  hours: BusinessHours[],
  dateKey: string,
  closed = false,
) => {
  const weekday = weekdayInSalon(dateKey);
  const today = hours.find((item) => item.day === weekday);
  if (!today) return "";
  return closed || !today.enabled
    ? "Danas ne radimo"
    : `Danas ${today.start} – ${today.end}`;
};

export const DAY_SHORT = ["Ned", "Pon", "Uto", "Sre", "Čet", "Pet", "Sub"];

export const MONTH_SHORT = [
  "jan",
  "feb",
  "mar",
  "apr",
  "maj",
  "jun",
  "jul",
  "avg",
  "sep",
  "okt",
  "nov",
  "dec",
];

export const MONTH_FULL = [
  "januar",
  "februar",
  "mart",
  "april",
  "maj",
  "jun",
  "jul",
  "avgust",
  "septembar",
  "oktobar",
  "novembar",
  "decembar",
];

export const DAY_FULL = [
  "nedelja",
  "ponedeljak",
  "utorak",
  "sreda",
  "četvrtak",
  "petak",
  "subota",
];

export const SALON_TIME_ZONE = "Europe/Belgrade";

// One formatter for every call: making a new one costs about ten times more
// than using it, and a calendar asks for thousands of dates.
const zoneFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: SALON_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const zoneParts = (value: Date) => {
  if (Number.isNaN(value.getTime())) {
    return { date: "1970-01-01", time: "00:00" };
  }
  const parts = zoneFormat.formatToParts(value);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  const hour = read("hour") === "24" ? "00" : read("hour");
  return {
    date: `${read("year")}-${read("month")}-${read("day")}`,
    time: `${hour}:${read("minute")}`,
  };
};

export const toDateKey = (value: Date) => zoneParts(value).date;

export const toDateTime = (date: string, time: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}/.test(time)) {
    return new Date(NaN);
  }
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0);
  const shown = zoneParts(new Date(utcGuess));
  const shownUtc = Date.UTC(
    Number(shown.date.slice(0, 4)),
    Number(shown.date.slice(5, 7)) - 1,
    Number(shown.date.slice(8, 10)),
    Number(shown.time.slice(0, 2)),
    Number(shown.time.slice(3, 5)),
  );
  return new Date(utcGuess - (shownUtc - utcGuess));
};

export const formatTime = (value: Date) => zoneParts(value).time;

const calendarParts = (dateKey: string) => {
  const [year, month, day] = dateKey.split("-").map(Number);
  return {
    day,
    monthIndex: month - 1,
    weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay(),
  };
};

export const weekdayInSalon = (date: string) => calendarParts(date).weekday;

export const addCalendarDays = (dateKey: string, days: number) => {
  const [year, month, day] = dateKey.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-${String(next.getUTCDate()).padStart(2, "0")}`;
};

export const weekStartMonday = (dateKey: string) => {
  const dow = toDateTime(dateKey, "12:00").getUTCDay();
  return addCalendarDays(dateKey, -((dow + 6) % 7));
};

export const formatDayLabel = (dateKey: string) => {
  const { day, monthIndex, weekday } = calendarParts(dateKey);

  return {
    short: DAY_SHORT[weekday],
    day,
    month: MONTH_SHORT[monthIndex],
    date: `${day}. ${MONTH_FULL[monthIndex]}`,
    full: `${DAY_FULL[weekday]}, ${day}. ${MONTH_FULL[monthIndex]}`,
  };
};

/**
 * Asked before an appointment is cancelled: whose and when, so the wrong
 * one is not cancelled. "Otkazati termin: Milica Nikolić, sre 23. dec u 13:45?"
 */
export const cancelQuestion = (
  appointment: { clientName: string; startTime: string } | null | undefined,
) => {
  const start = appointment ? new Date(appointment.startTime) : null;
  if (!appointment || !start || Number.isNaN(start.getTime())) {
    return "Otkazati termin?";
  }
  const { short, day, month } = formatDayLabel(toDateKey(start));
  const who = appointment.clientName.trim();
  return `Otkazati termin: ${who ? `${who}, ` : ""}${short.toLowerCase()} ${day}. ${month} u ${formatTime(start)}?`;
};

/** The buttons under that question: the safe one says what is kept. */
export const CANCEL_APPOINTMENT_LABELS = {
  message: "Vreme se oslobađa za druge klijente.",
  confirmLabel: "Otkaži termin",
  cancelLabel: "Zadrži termin",
} as const;

export const formatClosedDateLabel = (dateKey: string) =>
  formatDayLabel(dateKey).full;

export const todayInSalon = () => toDateKey(new Date());

export const canMarkNoShow = (
  startTime: string,
  status: AppointmentStatus,
) => {
  if (status === "confirmed") return true;
  if (status !== "completed") return false;
  const key = toDateKey(new Date(startTime));
  const today = todayInSalon();
  return key === today || key === addCalendarDays(today, -1);
};

export const addCalendarMonths = (dateKey: string, months: number) => {
  const [year, month] = dateKey.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1 + months, 1));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-01`;
};

export const earliestCalendarMonthStart = () =>
  addCalendarMonths(todayInSalon(), -1);

export const monthPartsFromDateKey = (dateKey: string) => {
  const [year, month] = dateKey.split("-").map(Number);
  return { year, month: month - 1 };
};

export const isMonthBefore = (
  year: number,
  month: number,
  minYear: number,
  minMonth: number,
) => year < minYear || (year === minYear && month < minMonth);

export type PromoDeal = {
  serviceId: string;
  price: string;
  /** Empty = every day. Otherwise 0–6 matching BusinessHours.day / weekdayInSalon. */
  weekdays: number[];
};

export type PromoContent = {
  path?: string | null;
  text?: string | null;
  deals?: PromoDeal[];
  expiresOn?: string | null;
};

const PROMO_WEEKDAY_INSTRUMENTAL: Record<number, string> = {
  1: "Ponedeljkom",
  2: "Utorkom",
  3: "Sredom",
  4: "Četvrtkom",
  5: "Petkom",
  6: "Subotom",
  0: "Nedeljom",
};

const PROMO_WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export const normalizeDateKey = (value: string | null | undefined) => {
  if (!value) return null;
  const key = String(value).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(key) ? key : null;
};

const normalizePromoWeekdays = (value: unknown): number[] => {
  if (!Array.isArray(value)) return [];
  const next = value
    .map((item) => Number(item))
    .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6);
  return [...new Set(next)].sort(
    (a, b) => PROMO_WEEKDAY_ORDER.indexOf(a) - PROMO_WEEKDAY_ORDER.indexOf(b),
  );
};

export const mapPromoDealRows = (
  rows?: Array<{
    service_id?: string | null;
    price?: string | null;
    weekdays?: number[] | null;
  }> | null,
): PromoDeal[] =>
  (rows ?? [])
    .map((row) => ({
      serviceId: row.service_id ?? "",
      price: (row.price ?? "").trim(),
      weekdays: normalizePromoWeekdays(row.weekdays),
    }))
    .filter((row) => row.serviceId && row.price);

export const hasPromoContent = (promo: PromoContent) =>
  Boolean(
    promo.path ||
      promo.text?.trim() ||
      promo.deals?.some((deal) => deal.serviceId && deal.price.trim()),
  );

export const isPromoUnexpired = (expiresOn: string | null | undefined) => {
  const key = normalizeDateKey(expiresOn);
  return !key || key >= todayInSalon();
};

export const isPromoActive = (promo: PromoContent) =>
  hasPromoContent(promo) && isPromoUnexpired(promo.expiresOn);

export const promoDealIsAllDays = (deal: PromoDeal) =>
  deal.weekdays.length === 0;

export const formatPromoWeekdaysInstrumental = (days: number[]) => {
  const labels = normalizePromoWeekdays(days)
    .map((day) => PROMO_WEEKDAY_INSTRUMENTAL[day])
    .filter((label): label is string => Boolean(label));
  if (labels.length === 0) return "";
  if (labels.length === 1) return labels[0] ?? "";
  if (labels.length === 2) return `${labels[0]} i ${labels[1]}`;
  return `${labels.slice(0, -1).join(", ")} i ${labels[labels.length - 1]}`;
};

export const promoWeekdayHintForServices = (
  serviceIds: string[],
  deals: PromoDeal[],
) => {
  const selected = new Set(serviceIds);
  const weekdayDeals = deals.filter(
    (deal) =>
      selected.has(deal.serviceId) &&
      deal.price.trim() &&
      !promoDealIsAllDays(deal),
  );
  if (weekdayDeals.length === 0) return "";
  const days = normalizePromoWeekdays(
    weekdayDeals.flatMap((deal) => deal.weekdays),
  );
  const dayLabel = formatPromoWeekdaysInstrumental(days);
  if (!dayLabel) return "";
  const weekdayServiceCount = new Set(
    weekdayDeals.map((deal) => deal.serviceId),
  ).size;
  const prefix =
    weekdayServiceCount > 1
      ? "Za izabrane usluge imate popust"
      : "Za izabranu uslugu imate popust";
  return `${prefix} ${dayLabel}!`;
};

const dealAppliesOnDate = (deal: PromoDeal, dateKey?: string | null) => {
  if (promoDealIsAllDays(deal)) return true;
  if (!dateKey) return false;
  return deal.weekdays.includes(weekdayInSalon(dateKey));
};

export const promoPriceFor = (
  service: Service,
  promo: { active: boolean; deals: PromoDeal[]; dateKey?: string | null },
) => {
  if (!promo.active) {
    return { current: service.price, original: null as string | null };
  }
  const deal = promo.deals.find((item) => item.serviceId === service.id);
  if (!deal) {
    return { current: service.price, original: null as string | null };
  }
  if (!dealAppliesOnDate(deal, promo.dateKey)) {
    return { current: service.price, original: null as string | null };
  }
  const sale = deal.price.trim();
  if (!sale || sale === service.price.trim()) {
    return { current: service.price, original: null as string | null };
  }
  return { current: sale, original: service.price };
};

export const formatPromoUntil = (dateKey: string) => {
  const key = normalizeDateKey(dateKey);
  if (!key) return "";
  const [, month, day] = key.split("-");
  return `${day},${month}`;
};

export const CLOSED_DAY_PAST_MESSAGE = "Izabran dan je prošao";

export const dateKeyFromDmy = (day: string, month: string, year: string) => {
  const dayNum = Number(day);
  const monthNum = Number(month);
  const yearNum = Number(year);
  if (
    !Number.isInteger(dayNum) ||
    !Number.isInteger(monthNum) ||
    !Number.isInteger(yearNum)
  ) {
    return null;
  }
  if (
    yearNum < 1000 ||
    yearNum > 9999 ||
    monthNum < 1 ||
    monthNum > 12 ||
    dayNum < 1 ||
    dayNum > 31
  ) {
    return null;
  }

  const utc = new Date(Date.UTC(yearNum, monthNum - 1, dayNum));
  if (
    utc.getUTCFullYear() !== yearNum ||
    utc.getUTCMonth() !== monthNum - 1 ||
    utc.getUTCDate() !== dayNum
  ) {
    return null;
  }

  return `${String(yearNum).padStart(4, "0")}-${String(monthNum).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
};

export const isClosedDay = (dateKey: string, closedDays: string[]) =>
  closedDays.includes(dateKey);

export const bookingHorizonMessage = (horizon: BookingHorizon) =>
  `Rezervacije su moguće najviše ${horizonLabel(horizon)} unapred.`;

const utcFromDateKey = (dateKey: string) => {
  const [year, month, day] = dateKey.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
};

/**
 * The last day a client can book: two weeks from today, or the same day of a
 * later month (clamped to month end), as the salon chose.
 */
export const lastBookableDate = (
  today = todayInSalon(),
  horizon: BookingHorizon = DEFAULT_SLOT_RULES.horizon,
) => {
  if (horizon === "2w") return addCalendarDays(today, 14);
  const [year, month, day] = today.split("-").map(Number);
  const targetMonth = month - 1 + Number(horizon[0]);
  const monthLength = new Date(Date.UTC(year, targetMonth + 1, 0)).getUTCDate();
  const target = new Date(Date.UTC(year, targetMonth, Math.min(day, monthLength)));
  return `${target.getUTCFullYear()}-${String(target.getUTCMonth() + 1).padStart(2, "0")}-${String(target.getUTCDate()).padStart(2, "0")}`;
};

export const bookingHorizonDays = (
  today = todayInSalon(),
  horizon: BookingHorizon = DEFAULT_SLOT_RULES.horizon,
) =>
  Math.round((utcFromDateKey(lastBookableDate(today, horizon)) - utcFromDateKey(today)) / 86_400_000) + 1;

export const isWithinBookingHorizon = (
  dateKey: string,
  today = todayInSalon(),
  horizon: BookingHorizon = DEFAULT_SLOT_RULES.horizon,
) => dateKey >= today && dateKey <= lastBookableDate(today, horizon);

export const getUpcomingDates = (count: number, fromDate = new Date()) => {
  const dates: string[] = [];
  let cursor = toDateKey(fromDate);

  while (dates.length < count) {
    dates.push(cursor);
    cursor = addCalendarDays(cursor, 1);
  }

  return dates;
};

/** "13. dec", with the year when it is not this year: "13. dec 2025." */
export const shortDayLabel = (dateKey: string, today: string) => {
  const { day, month } = formatDayLabel(dateKey);
  const year = dateKey.slice(0, 4);
  return year === today.slice(0, 4)
    ? `${day}. ${month}`
    : `${day}. ${month} ${year}.`;
};

export const toTimeInput = (value: string) => value.slice(0, 5);

export const staffLabel = (
  employees: Employee[],
  staffId: string | null | undefined,
) => {
  if (!staffId || staffId === FIRST_AVAILABLE_ID) return "Prvi slobodni";
  return employees.find((item) => item.id === staffId)?.name ?? "Prvi slobodni";
};

export const SERVICE_SELECT_COLUMNS =
  "id, name, duration, price, sort_order, category, details, archived_at";

export const UNCATEGORIZED_LABEL = "Ostalo";

export const mapServiceRow = (item: {
  id: string;
  name: string;
  duration: number;
  price: string;
  sort_order: number;
  category?: string | null;
  details?: string | null;
  archived_at?: string | null;
}): Service => ({
  id: item.id,
  name: item.name,
  duration: item.duration,
  price: item.price,
  sortOrder: item.sort_order,
  category: item.category?.trim() ?? "",
  details: item.details?.trim() ?? "",
  ...(item.archived_at ? { archived: true } : {}),
});

export const categoryKey = (service: Service) =>
  service.category.trim() || UNCATEGORIZED_LABEL;

export const uniqueCategories = (services: Service[]) => {
  const seen = new Set<string>();
  const keys: string[] = [];
  for (const item of services) {
    const key = categoryKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    keys.push(key);
  }
  return keys;
};

export const hasCategoryStep = (services: Service[]) =>
  uniqueCategories(services).length >= 2;

export const servicesInCategory = (services: Service[], key: string) =>
  services.filter((item) => categoryKey(item) === key);

export const combinedDuration = (services: Service[]) =>
  services.reduce((sum, item) => sum + item.duration, 0);

/** How long an appointment's services take together, from the price list. */
export const serviceDurationFor = (services: Service[], appointment: Appointment) =>
  combinedDuration(
    appointmentServiceIds(appointment)
      .map((id) => services.find((item) => item.id === id))
      .filter((item): item is Service => Boolean(item)),
  );

export const MIN_APPOINTMENT_DURATION = 15;
export const MAX_APPOINTMENT_DURATION = 480;

export const appointmentDurationMinutes = (
  startTime: string,
  endTime: string,
) => {
  const start = new Date(startTime);
  const end = new Date(endTime);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 60000));
};

export const combinedServiceName = (services: Service[]) =>
  services.map((item) => item.name).join(" + ");

export const uslugaCountLabel = (count: number) => {
  if (count === 1) return "1 usluga";
  if (count >= 2 && count <= 4) return `${count} usluge`;
  return `${count} usluga`;
};

export const selectedUslugaLabel = (count: number) => {
  if (count === 1) return "Izabrali ste 1 uslugu";
  if (count >= 2 && count <= 4) return `Izabrali ste ${count} usluge`;
  return `Izabrali ste ${count} usluga`;
};

export const detailsPreview = (details: string) => {
  const text = details.trim();
  if (!text) return "";
  return text.split(/\r?\n/, 1)[0] ?? "";
};

export const appointmentServiceIds = (appointment: Appointment) =>
  appointment.serviceIds && appointment.serviceIds.length > 0
    ? appointment.serviceIds
    : [appointment.serviceId];

export const appointmentServiceLabel = (
  services: Service[],
  appointment: Appointment,
) => {
  const names = appointmentServiceIds(appointment)
    .map((id) => services.find((item) => item.id === id)?.name)
    .filter((name): name is string => Boolean(name));
  return names.join(" + ") || "Usluga";
};

/** Prices kept with the appointment; today's price list where there is none. */
export const appointmentServicePrices = (
  services: Service[],
  appointment: Appointment,
) =>
  appointmentServiceIds(appointment)
    .map(
      (id) =>
        appointment.servicePrices?.[id]?.trim() ||
        (services.find((item) => item.id === id)?.price.trim() ?? ""),
    )
    .filter(Boolean);

export const employeesOfferingAll = (
  employees: Employee[],
  serviceIds: string[],
) =>
  employees.filter((employee) =>
    serviceIds.every((id) => employee.serviceIds.includes(id)),
  );

export const amountNumber = (amount: string) => {
  const compact = amount.replace(/\s/g, "");
  if (/^\d{1,3}(\.\d{3})+$/.test(compact)) {
    return Number(compact.replace(/\./g, ""));
  }
  if (compact.includes(",") && compact.includes(".")) {
    return Number(compact.replace(/\./g, "").replace(",", "."));
  }
  if (compact.includes(",")) return Number(compact.replace(",", "."));
  return Number(compact) || 0;
};

const formatAmount = (value: number) =>
  new Intl.NumberFormat("sr-RS", { maximumFractionDigits: 0 }).format(value);

/**
 * A price the way it is shown everywhere: "2500 RSD" and "2500" both read
 * "2.500 RSD", like the totals. Anything that is not a plain whole number
 * ("12,50 EUR", "po dogovoru") stays as the salon typed it.
 */
export const displayPrice = (price: string) =>
  price
    .split(" · ")
    .map((part) => {
      const trimmed = part.trim();
      if (!trimmed) return "";
      const { amount, currency } = parsePrice(trimmed);
      const compact = amount.replace(/\s/g, "");
      if (!/^\d{4,}$/.test(compact)) return trimmed;
      return formatPrice(formatAmount(Number(compact)), currency);
    })
    .filter(Boolean)
    .join(" · ");

export const sumPrices = (prices: string[]) =>
  prices.some((price) => price.trim()) ? formatEarningsByCurrency(prices) : "";

export const formatEarningsByCurrency = (prices: string[]) => {
  const totals: Record<Currency, number> = { RSD: 0, EUR: 0 };
  const seen: Record<Currency, boolean> = { RSD: false, EUR: false };
  for (const price of prices) {
    if (!price.trim()) continue;
    const parsed = parsePrice(price);
    seen[parsed.currency] = true;
    totals[parsed.currency] += amountNumber(parsed.amount);
  }
  const currencies = CURRENCIES.filter((currency) => seen[currency]);
  if (currencies.length === 0) {
    return formatPrice(formatAmount(0), "RSD");
  }
  return currencies
    .map((currency) => formatPrice(formatAmount(totals[currency]), currency))
    .join(" · ");
};

export const sumPriceAmounts = (prices: string[]) =>
  prices.reduce((sum, price) => {
    if (!price.trim()) return sum;
    return sum + amountNumber(parsePrice(price).amount);
  }, 0);

export const discountLabel = (current: string, original: string | null) => {
  if (!original) return null;
  const sale = amountNumber(parsePrice(current).amount);
  const full = amountNumber(parsePrice(original).amount);
  if (full <= 0 || sale >= full) return "Popust";
  return `Popust ${Math.round((1 - sale / full) * 100)}%`;
};

export const serviceIdsByEmployee = (
  links: Array<{ employee_id: string; service_id: string }>,
) => {
  const map = new Map<string, string[]>();
  for (const link of links) {
    const current = map.get(link.employee_id) ?? [];
    current.push(link.service_id);
    map.set(link.employee_id, current);
  }
  return map;
};

export const servicesForStaffChoice = (
  services: Service[],
  employees: Employee[],
  staffId: string | null,
) => {
  if (!staffId) {
    const offered = new Set(employees.flatMap((item) => item.serviceIds));
    return services.filter((item) => offered.has(item.id));
  }
  const employee = employees.find((item) => item.id === staffId);
  if (!employee) return [];
  return services.filter((item) => employee.serviceIds.includes(item.id));
};

export type HoursRow = {
  day: number;
  enabled: boolean;
  start_time: string;
  end_time: string;
  break_start?: string | null;
  break_end?: string | null;
};

export const hoursFromRows = (hoursRows: HoursRow[]): BusinessHours[] =>
  INITIAL_HOURS.map((template) => {
    const row = hoursRows.find((item) => item.day === template.day);
    return {
      ...template,
      enabled: row?.enabled ?? template.enabled,
      start: row ? toTimeInput(row.start_time) : template.start,
      end: row ? toTimeInput(row.end_time) : template.end,
      breakStart: row?.break_start ? toTimeInput(row.break_start) : "",
      breakEnd: row?.break_end ? toTimeInput(row.break_end) : "",
    };
  });

export type TimeOffRow = { start_date: string; end_date: string };

/** Periods that are not over yet, earliest first; past ones cannot affect anything shown. */
export const timeOffFromRows = (
  rows: TimeOffRow[] | null | undefined,
  from = todayInSalon(),
): TimeOff[] =>
  (rows ?? [])
    .map((row) => ({
      start: String(row.start_date).slice(0, 10),
      end: String(row.end_date).slice(0, 10),
    }))
    .filter((item) => item.end >= from)
    .sort((a, b) => a.start.localeCompare(b.start));

export const hoursForEmployee = (
  hoursRows: Array<HoursRow & { employee_id: string }>,
  employeeId: string,
): BusinessHours[] =>
  hoursFromRows(hoursRows.filter((item) => item.employee_id === employeeId));

/** Salon hours cap booking only once the salon has saved its own schedule. */
export const bookableSalonHours = (rows: HoursRow[]): BusinessHours[] =>
  rows.length > 0 ? hoursFromRows(rows) : [];

export const clampHoursToSalon = (
  hours: BusinessHours[],
  salonHours: BusinessHours[],
): BusinessHours[] =>
  hours.map((item) => {
    const salon = salonHours.find((entry) => entry.day === item.day);
    if (!salon || !item.enabled) return item;
    if (!salon.enabled) return { ...item, enabled: false };
    const start = item.start > salon.start ? item.start : salon.start;
    const end = item.end < salon.end ? item.end : salon.end;
    if (start >= end) return { ...item, enabled: false };
    const salonBreak = ownBreak(salon);
    return salonBreak
      ? { ...item, start, end, salonBreak }
      : { ...item, start, end };
  });

const intervalOverlaps = (item: BusyInterval, start: Date, end: Date) => {
  if (!occupiesSlot(item.status)) return false;
  const itemStart = new Date(item.startTime);
  const itemEnd = new Date(item.endTime);
  return start < itemEnd && end > itemStart;
};

export const employeeCanTake = (
  employee: Employee,
  date: string,
  start: Date,
  end: Date,
) => {
  if (isOnTimeOff(date, employee.timeOff)) return false;
  const day = weekdayInSalon(date);
  const hours = employee.hours.find((item) => item.day === day);
  if (!hours?.enabled) return false;
  const open = toDateTime(date, hours.start);
  const close = toDateTime(date, hours.end);
  if (start < open || end > close) return false;
  return dayBreaks(hours).every(
    (pause) =>
      start >= toDateTime(date, pause.end) ||
      end <= toDateTime(date, pause.start),
  );
};

export const hasCapacity = ({
  employees,
  appointments,
  staffId,
  date,
  start,
  end,
}: {
  employees: Employee[];
  appointments: BusyInterval[];
  staffId: string | null;
  date: string;
  start: Date;
  end: Date;
}) => {
  const candidates = employees.filter((item) =>
    employeeCanTake(item, date, start, end),
  );
  if (staffId && !candidates.some((item) => item.id === staffId)) return false;

  const assignedBusy = new Set(
    appointments
      .filter((item) => item.staffId && intervalOverlaps(item, start, end))
      .map((item) => item.staffId as string)
      .filter((id) => candidates.some((item) => item.id === id)),
  );
  const unassigned = appointments.filter(
    (item) => !item.staffId && intervalOverlaps(item, start, end),
  ).length;
  const free = candidates.length - assignedBusy.size - unassigned;
  if (free <= 0) return false;
  if (staffId && assignedBusy.has(staffId)) return false;
  return true;
};

/** Longer than any pause between appointments. */
const DAY_MARGIN_MS = 60 * 60_000;

/** Appointments with the salon's pause around each of them. */
const withBuffer = (appointments: BusyInterval[], minutes: number) =>
  minutes === 0
    ? appointments
    : appointments.map((item) => ({
        ...item,
        startTime: new Date(
          new Date(item.startTime).getTime() - minutes * 60_000,
        ).toISOString(),
        endTime: new Date(
          new Date(item.endTime).getTime() + minutes * 60_000,
        ).toISOString(),
      }));

/**
 * The start times offered on one day. `rules` are the salon's own; without
 * them the plain half hours are offered.
 */
export const getAvailableSlots = ({
  service,
  date,
  employees,
  appointments,
  staffId,
  closedDays = [],
  requiredServiceIds,
  services = [],
  rules = DEFAULT_SLOT_RULES,
  now = Date.now(),
}: {
  service: Service | undefined;
  date: string;
  employees: Employee[];
  appointments: BusyInterval[];
  staffId: string | null;
  closedDays?: string[];
  requiredServiceIds?: string[];
  /** All of the salon's services, for the shortest one an employee does. */
  services?: Service[];
  rules?: SlotRules;
  now?: number;
}) => {
  if (!service || !date || employees.length === 0) return [];
  if (isClosedDay(date, closedDays)) return [];

  const needed =
    requiredServiceIds && requiredServiceIds.length > 0
      ? requiredServiceIds
      : [service.id];
  const offering = employees.filter((item) =>
    needed.every((id) => item.serviceIds.includes(id)),
  );
  const selected = staffId
    ? offering.filter((item) => item.id === staffId)
    : offering;
  if (selected.length === 0) return [];

  const day = weekdayInSalon(date);
  const dayHours = selected
    .filter((item) => !isOnTimeOff(date, item.timeOff))
    .map((item) => item.hours.find((entry) => entry.day === day))
    .filter((item): item is BusinessHours => Boolean(item?.enabled));
  if (dayHours.length === 0) return [];

  const windowStart = dayHours.reduce(
    (min, item) => (item.start < min ? item.start : min),
    dayHours[0].start,
  );
  const windowEnd = dayHours.reduce(
    (max, item) => (item.end > max ? item.end : max),
    dayHours[0].end,
  );

  const startDate = toDateTime(date, windowStart);
  const endDate = toDateTime(date, windowEnd);
  const slots: string[] = [];
  const earliest = Math.max(now + 1, now + rules.minNoticeMinutes * 60_000);

  if (!isPlainGrid(rules)) {
    const dayFrom = startDate.getTime();
    const dayTo = endDate.getTime();
    const buffered = withBuffer(
      appointments.filter(
        (item) =>
          occupiesSlot(item.status) &&
          new Date(item.endTime).getTime() > dayFrom - DAY_MARGIN_MS &&
          new Date(item.startTime).getTime() < dayTo + DAY_MARGIN_MS,
      ),
      rules.bufferMinutes,
    );
    const starts = selected.flatMap((employee) => {
      if (isOnTimeOff(date, employee.timeOff)) return [];
      const hours = employee.hours.find((entry) => entry.day === day);
      if (!hours?.enabled) return [];
      const durations = services
        .filter((item) => employee.serviceIds.includes(item.id))
        .map((item) => item.duration)
        .filter((minutes) => minutes > 0);
      return employeeStarts({
        open: toDateTime(date, hours.start).getTime(),
        close: toDateTime(date, hours.end).getTime(),
        blocks: [
          ...dayBreaks(hours).map((pause) => ({
            start: toDateTime(date, pause.start).getTime(),
            end: toDateTime(date, pause.end).getTime(),
            appointment: false,
          })),
          ...appointments
            .filter(
              (item) =>
                item.staffId === employee.id && occupiesSlot(item.status),
            )
            .map((item) => ({
              start: new Date(item.startTime).getTime(),
              end: new Date(item.endTime).getTime(),
              appointment: true,
            })),
        ],
        anchor: dayFrom,
        earliest,
        durationMinutes: service.duration,
        shortestMinutes: Math.min(service.duration, ...durations),
        fill: rules,
      });
    });
    // Reservations nobody is assigned to yet take someone's time as well,
    // which only the count of free employees knows.
    const free = starts.filter(({ at }) =>
      hasCapacity({
        employees: offering,
        appointments: buffered,
        staffId,
        date,
        start: new Date(at),
        end: new Date(at + service.duration * 60_000),
      }),
    );
    return thinStarts(free, dayFrom, rules.stepMinutes).map((at) =>
      formatTime(new Date(at)),
    );
  }

  for (
    let cursor = new Date(startDate);
    cursor < endDate;
    cursor = new Date(cursor.getTime() + rules.stepMinutes * 60 * 1000)
  ) {
    const appointmentEnd = new Date(
      cursor.getTime() + service.duration * 60 * 1000,
    );
    if (appointmentEnd > endDate) continue;
    if (cursor.getTime() < earliest) continue;

    if (
      hasCapacity({
        employees: offering,
        appointments,
        staffId,
        date,
        start: cursor,
        end: appointmentEnd,
      })
    ) {
      slots.push(formatTime(cursor));
    }
  }

  return slots;
};

/**
 * The earliest free time from `fromDate` to the end of the booking horizon,
 * or null when nothing is free in it.
 */
export const findFirstAvailable = ({
  rules = DEFAULT_SLOT_RULES,
  fromDate = todayInSalon(),
  lastDate = lastBookableDate(fromDate, rules.horizon),
  ...options
}: Omit<Parameters<typeof getAvailableSlots>[0], "date"> & {
  fromDate?: string;
  lastDate?: string;
}) => {
  for (
    let date = fromDate;
    date <= lastDate;
    date = addCalendarDays(date, 1)
  ) {
    const [slot] = getAvailableSlots({ ...options, rules, date });
    if (slot) return { date, slot };
  }
  return null;
};

export const isWorkingDay = (
  dateKey: string,
  employees: Employee[],
  staffId: string | null,
  serviceIds: string[] = [],
  closedDays: string[] = [],
) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return false;
  if (isClosedDay(dateKey, closedDays)) return false;
  const day = weekdayInSalon(dateKey);
  const list = (staffId
    ? employees.filter((item) => item.id === staffId)
    : employees
  ).filter(
    (item) =>
      serviceIds.length === 0 ||
      serviceIds.every((id) => item.serviceIds.includes(id)),
  );
  return list.some(
    (item) =>
      !isOnTimeOff(dateKey, item.timeOff) &&
      item.hours.find((entry) => entry.day === day)?.enabled,
  );
};

export const sortAppointmentsUpcomingFirst = (items: Appointment[]) => {
  const now = Date.now();
  return [...items].sort((left, right) => {
    const leftTime = new Date(left.startTime).getTime();
    const rightTime = new Date(right.startTime).getTime();
    const leftUpcoming = leftTime >= now;
    const rightUpcoming = rightTime >= now;
    if (leftUpcoming !== rightUpcoming) return leftUpcoming ? -1 : 1;
    if (leftUpcoming) return leftTime - rightTime;
    return rightTime - leftTime;
  });
};
