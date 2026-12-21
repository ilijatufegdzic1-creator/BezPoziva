import {
  type BusinessHours,
  type TimeOff,
  addCalendarDays,
  dayBreaks,
  DAY_FULL,
  formatTime,
  isClosedDay,
  isOnTimeOff,
  toDateKey,
  weekdayInSalon,
} from "@/lib/booking";
import { minutesToTime, timeToMinutes } from "@/lib/day-grid";

/** Minutes from midnight, salon time. */
export type LoadRange = { start: number; end: number };

export type BookedTime = {
  staffId: string | null;
  startTime: string;
  endTime: string;
};

/** How full one employee's day is. */
export type DayLoad = {
  dateKey: string;
  /** Null when the employee does not work that day. */
  working: LoadRange | null;
  /** On time off (odmor) that day; `working` is null then. */
  timeOff: boolean;
  pauses: LoadRange[];
  /** Booked time, overlapping appointments merged. */
  blocks: LoadRange[];
  count: number;
  /** Booked minutes inside working time. */
  busyMinutes: number;
  /** Working minutes without the pauses. */
  workMinutes: number;
};

const DAY_MINUTES = 24 * 60;
/** A free stretch shorter than this is not worth pointing at. */
const MIN_FREE_MINUTES = 15;

const total = (ranges: LoadRange[]) =>
  ranges.reduce((sum, item) => sum + (item.end - item.start), 0);

const merge = (ranges: LoadRange[]) => {
  const merged: LoadRange[] = [];
  for (const item of [...ranges].sort((a, b) => a.start - b.start)) {
    const last = merged[merged.length - 1];
    if (last && item.start <= last.end) {
      last.end = Math.max(last.end, item.end);
    } else if (item.end > item.start) {
      merged.push({ ...item });
    }
  }
  return merged;
};

const clip = (ranges: LoadRange[], to: LoadRange) =>
  ranges
    .map((item) => ({
      start: Math.max(item.start, to.start),
      end: Math.min(item.end, to.end),
    }))
    .filter((item) => item.start < item.end);

const rangeOn = (item: BookedTime, dateKey: string): LoadRange | null => {
  const startDate = new Date(item.startTime);
  if (toDateKey(startDate) !== dateKey) return null;
  const start = timeToMinutes(formatTime(startDate));
  const length = Math.max(
    0,
    Math.round((new Date(item.endTime).getTime() - startDate.getTime()) / 60000),
  );
  return { start, end: Math.min(DAY_MINUTES, start + length) };
};

/**
 * One employee's day. `hours` are the employee's own hours already capped by
 * the salon's (as booking sees them); `booked` only that employee's appointments.
 */
export const dayLoad = (
  hours: BusinessHours[] | undefined,
  closedDays: string[],
  booked: BookedTime[],
  dateKey: string,
  timeOff: TimeOff[] = [],
): DayLoad => {
  const day = hours?.find((item) => item.day === weekdayInSalon(dateKey));
  const away = isOnTimeOff(dateKey, timeOff);
  const open =
    Boolean(day?.enabled) && !isClosedDay(dateKey, closedDays) && !away;
  const range =
    open && day
      ? { start: timeToMinutes(day.start), end: timeToMinutes(day.end) }
      : null;
  const working = range && range.start < range.end ? range : null;
  const pauses =
    working && day
      ? merge(
          clip(
            dayBreaks(day).map((pause) => ({
              start: timeToMinutes(pause.start),
              end: timeToMinutes(pause.end),
            })),
            working,
          ),
        )
      : [];
  const ranges = booked
    .map((item) => rangeOn(item, dateKey))
    .filter((item): item is LoadRange => item !== null);
  const blocks = merge(ranges);
  return {
    dateKey,
    working,
    timeOff: away,
    pauses,
    blocks,
    count: ranges.length,
    busyMinutes: working ? total(clip(blocks, working)) : total(blocks),
    workMinutes: working ? working.end - working.start - total(pauses) : 0,
  };
};

/**
 * The first time from `nowMinutes` on at which the employee is free for at
 * least a quarter of an hour; null when the rest of the day is full or over.
 */
export const freeFrom = (load: DayLoad, nowMinutes: number) => {
  if (!load.working) return null;
  let cursor = Math.max(load.working.start, Math.ceil(nowMinutes / 5) * 5);
  for (const taken of merge([...load.blocks, ...load.pauses])) {
    if (taken.end <= cursor) continue;
    if (taken.start - cursor >= MIN_FREE_MINUTES) break;
    cursor = Math.max(cursor, taken.end);
  }
  return load.working.end - cursor >= MIN_FREE_MINUTES ? cursor : null;
};

/** "sutra" or the weekday's name ("u petak" is left to the caller). */
export const nextWorkingDay = (
  hours: BusinessHours[] | undefined,
  closedDays: string[],
  today: string,
  timeOff: TimeOff[] = [],
) => {
  for (let offset = 1; offset <= 7; offset += 1) {
    const dateKey = addCalendarDays(today, offset);
    const load = dayLoad(hours, closedDays, [], dateKey, timeOff);
    if (load.working) {
      return {
        dateKey,
        label: offset === 1 ? "sutra" : DAY_FULL[weekdayInSalon(dateKey)].toLowerCase(),
        hours: `${minutesToTime(load.working.start)}–${minutesToTime(load.working.end)}`,
      };
    }
  }
  return null;
};
