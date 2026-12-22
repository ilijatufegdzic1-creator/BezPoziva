import { addCalendarDays, weekStartMonday } from "@/lib/booking";

/** Days of the admin's calendar, both ends included, as date keys. */
export type CalendarRange = { from: string; to: string };

/** Whether a day's appointments are here, on their way, or did not arrive. */
export type CalendarDayState = "ready" | "loading" | "failed";

/**
 * What the calendar opens with: the week in view whatever day it is, and a
 * month ahead. Other days are read when they are opened.
 */
export const openingCalendarRange = (today: string): CalendarRange => ({
  from: addCalendarDays(today, -7),
  to: addCalendarDays(today, 31),
});

export const weekRange = (dateKey: string): CalendarRange => {
  const from = weekStartMonday(dateKey);
  return { from, to: addCalendarDays(from, 6) };
};

/** One stretch that holds both; `range` itself when it already holds `other`. */
export const widenRange = (
  range: CalendarRange,
  other: CalendarRange,
): CalendarRange =>
  other.from >= range.from && other.to <= range.to
    ? range
    : {
        from: other.from < range.from ? other.from : range.from,
        to: other.to > range.to ? other.to : range.to,
      };

export const rangeHolds = (range: CalendarRange, dateKey: string) =>
  dateKey >= range.from && dateKey <= range.to;
