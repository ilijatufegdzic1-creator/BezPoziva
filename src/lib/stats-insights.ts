import {
  type BusinessHours,
  DAY_FULL,
  DAY_SHORT,
  addCalendarDays,
  formatDayLabel,
  weekdayInSalon,
} from "@/lib/booking";

/** "1 termin", "2 termina", "11 termina", "21 termin". */
export const terminWord = (count: number) => {
  if (!Number.isInteger(count)) return "termina";
  const abs = Math.abs(count);
  return abs % 10 === 1 && abs % 100 !== 11 ? "termin" : "termina";
};

/** Section label over the comparison card. */
export const previousPeriodTitle = (daySpan: number) => {
  if (daySpan <= 1) return "U odnosu na prethodni dan";
  const mod10 = daySpan % 10;
  const mod100 = daySpan % 100;
  if (mod10 === 1 && mod100 !== 11) {
    return `U odnosu na prethodni ${daySpan} dan`;
  }
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `U odnosu na prethodna ${daySpan} dana`;
  }
  return `U odnosu na prethodnih ${daySpan} dana`;
};

/** "19. nov – 18. dec", or one date when the period is a single day. */
export const shortRangeLabel = (from: string, to: string) => {
  const short = (dateKey: string) => {
    const label = formatDayLabel(dateKey);
    return `${label.day}. ${label.month}`;
  };
  return from === to ? short(from) : `${short(from)} – ${short(to)}`;
};

const formatCount = (value: number) =>
  new Intl.NumberFormat("sr-RS", { maximumFractionDigits: 1 }).format(value);

export type StatsWeekday = {
  /** 0 = Sunday … 6 = Saturday, as in BusinessHours.day. */
  day: number;
  short: string;
  name: string;
  /** Reservations on this weekday in the period. */
  total: number;
  /** Dates of this weekday in the period on which the salon was open. */
  openDays: number;
  /** total / openDays. */
  average: number;
  averageLabel: string;
};

/** Monday first, the way the week is shown everywhere else. */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

/**
 * Average reservations per weekday. A weekday is divided by the number of its
 * dates on which the salon was open; if the salon is closed on that weekday
 * but reservations exist anyway (the hours were changed since), by all of its
 * dates in the period.
 */
export const weekdayAverages = (
  reservationsByDate: ReadonlyMap<string, number>,
  from: string,
  to: string,
  salonHours: BusinessHours[],
  closedDays: string[],
): StatsWeekday[] => {
  const openWeekdays = new Set(
    salonHours.filter((item) => item.enabled).map((item) => item.day),
  );
  const closed = new Set(closedDays);
  const rows = new Map(
    WEEK_ORDER.map((day) => [day, { total: 0, dates: 0, openDays: 0 }]),
  );
  for (let cursor = from; cursor <= to; cursor = addCalendarDays(cursor, 1)) {
    const weekday = weekdayInSalon(cursor);
    const row = rows.get(weekday);
    if (!row) continue;
    row.dates += 1;
    row.total += reservationsByDate.get(cursor) ?? 0;
    if (openWeekdays.has(weekday) && !closed.has(cursor)) row.openDays += 1;
  }
  return WEEK_ORDER.map((day) => {
    const row = rows.get(day) ?? { total: 0, dates: 0, openDays: 0 };
    const divisor = row.openDays || row.dates;
    const average = divisor > 0 ? row.total / divisor : 0;
    return {
      day,
      short: DAY_SHORT[day],
      name: DAY_FULL[day],
      total: row.total,
      openDays: row.openDays,
      average,
      averageLabel: formatCount(average),
    };
  });
};

/** The weekday with the highest average, or null when nothing was booked. */
export const strongestWeekday = (weekdays: StatsWeekday[]) => {
  let best: StatsWeekday | null = null;
  for (const item of weekdays) {
    if (item.average > 0 && (!best || item.average > best.average)) best = item;
  }
  return best;
};

const minutesOf = (time: string) => {
  const [hour, minute] = time.split(":").map(Number);
  if (!Number.isFinite(hour)) return null;
  return hour * 60 + (Number.isFinite(minute) ? minute : 0);
};

/**
 * First and last hour (the hour a cell starts at) that fall inside the
 * salon's working hours on any open day: 09:00–18:00 gives 9…17.
 */
export const workingHourSpan = (salonHours: BusinessHours[]) => {
  let first = Infinity;
  let last = -Infinity;
  for (const item of salonHours) {
    if (!item.enabled) continue;
    const start = minutesOf(item.start);
    const end = minutesOf(item.end);
    if (start === null || end === null || end <= start) continue;
    first = Math.min(first, Math.floor(start / 60));
    last = Math.max(last, Math.ceil(end / 60) - 1);
  }
  if (!Number.isFinite(first) || !Number.isFinite(last)) return null;
  return { first: Math.max(0, first), last: Math.min(23, last) };
};

export type StatsHour = {
  /** The hour the cell starts at, in the salon's time zone. */
  hour: number;
  /** Reservations that start within that hour. */
  count: number;
};

/**
 * One cell per working hour. Without saved working hours the span is the
 * hours that have reservations.
 */
export const hourCells = (
  countByHour: ReadonlyMap<number, number>,
  span: { first: number; last: number } | null,
): StatsHour[] => {
  let range = span;
  if (!range) {
    const used = [...countByHour.entries()]
      .filter(([, count]) => count > 0)
      .map(([hour]) => hour);
    if (used.length === 0) return [];
    range = { first: Math.min(...used), last: Math.max(...used) };
  }
  const cells: StatsHour[] = [];
  for (let hour = range.first; hour <= range.last; hour += 1) {
    cells.push({ hour, count: countByHour.get(hour) ?? 0 });
  }
  return cells;
};

export type StatsHourWindow = {
  /** Hour the window opens at. */
  from: number;
  /** Hour the window closes at (exclusive): 15 → 17 covers 15 h and 16 h. */
  to: number;
  count: number;
};

/**
 * The busiest and the quietest stretch of the day: two hours wide when the
 * day is long enough, otherwise one. The quietest one never overlaps the
 * busiest, and is left out when it is no quieter.
 */
export const hourWindows = (
  hours: StatsHour[],
): { busiest: StatsHourWindow | null; quietest: StatsHourWindow | null } => {
  const total = hours.reduce((sum, item) => sum + item.count, 0);
  if (hours.length === 0 || total === 0) {
    return { busiest: null, quietest: null };
  }
  const size = hours.length >= 4 ? 2 : 1;
  const windows: (StatsHourWindow & { index: number })[] = [];
  for (let index = 0; index + size <= hours.length; index += 1) {
    const slice = hours.slice(index, index + size);
    windows.push({
      index,
      from: slice[0].hour,
      to: slice[slice.length - 1].hour + 1,
      count: slice.reduce((sum, item) => sum + item.count, 0),
    });
  }
  let busiest = windows[0];
  for (const item of windows) {
    if (item.count > busiest.count) busiest = item;
  }
  let quietest: (typeof windows)[number] | null = null;
  for (const item of windows) {
    if (Math.abs(item.index - busiest.index) < size) continue;
    if (!quietest || item.count < quietest.count) quietest = item;
  }
  const strip = ({ from, to, count }: StatsHourWindow) => ({ from, to, count });
  return {
    busiest: strip(busiest),
    quietest:
      quietest && quietest.count < busiest.count ? strip(quietest) : null,
  };
};

/** Shade step of an hour cell: 0 (empty) … 4 (the busiest hour). */
export const hourShade = (count: number, max: number) => {
  if (max <= 0 || count <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((count / max) * 4)));
};

export type StatsChange = {
  direction: "up" | "down" | "same";
  /** "▲ 12%", "▼ 3 manje", "bez promene", "novo". */
  label: string;
};

const ARROW = { up: "▲", down: "▼" } as const;

/** Change of a "more is better" number, as a percentage of the earlier one. */
export const percentChange = (current: number, previous: number): StatsChange => {
  if (current === previous) return { direction: "same", label: "bez promene" };
  const direction = current > previous ? "up" : "down";
  if (previous <= 0) return { direction, label: `${ARROW[direction]} novo` };
  const percent = Math.round((Math.abs(current - previous) / previous) * 100);
  if (percent === 0) return { direction: "same", label: "bez promene" };
  return { direction, label: `${ARROW[direction]} ${percent}%` };
};

/** Change of a count, in whole units: "▼ 3 manje" / "▲ 2 više". */
export const countChange = (current: number, previous: number): StatsChange => {
  if (current === previous) return { direction: "same", label: "bez promene" };
  const direction = current > previous ? "up" : "down";
  const diff = formatCount(Math.abs(current - previous));
  return {
    direction,
    label: `${ARROW[direction]} ${diff} ${direction === "up" ? "više" : "manje"}`,
  };
};

/** Bar length in percent of the longest one; a non-zero value stays visible. */
export const barPercent = (value: number, max: number) => {
  if (!(value > 0) || !(max > 0)) return 0;
  return Math.min(100, Math.max(2, Math.round((value / max) * 100)));
};
