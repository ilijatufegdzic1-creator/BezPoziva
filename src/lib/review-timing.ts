import { addCalendarDays, toDateTime, weekdayInSalon } from "@/lib/booking";

/** How long after closing the day's review goes out. */
export const REVIEW_DELAY_MINUTES = 10;

/** A day with no salon_hours row has no salon limit, as in booking. */
export const FALLBACK_CLOSING_TIME = "20:00";

export type ReviewHoursRow = {
  day: number;
  enabled: boolean;
  start_time: string;
  end_time: string;
};

/**
 * The salon's closing time on a day ("HH:MM"), or null when it does not
 * work that day: switched off in its hours or marked as a closed day.
 */
export const closingTimeOn = (
  dateKey: string,
  hours: ReviewHoursRow[],
  closedDates: string[],
): string | null => {
  if (closedDates.includes(dateKey)) return null;
  const weekday = weekdayInSalon(dateKey);
  const row = hours.find((item) => Number(item.day) === weekday);
  if (!row) return FALLBACK_CLOSING_TIME;
  if (!row.enabled) return null;
  return String(row.end_time).slice(0, 5);
};

/**
 * When the review for a day is due: closing time, or the end of the last
 * appointment if one runs late, plus a short delay. A day the salon does
 * not work is closed quietly once it is over.
 */
export const reviewDueAt = (
  dateKey: string,
  closingTime: string | null,
  lastAppointmentEnd?: string | null,
) => {
  if (closingTime === null) {
    return toDateTime(addCalendarDays(dateKey, 1), "00:00");
  }
  const closing = toDateTime(dateKey, closingTime).getTime();
  const last = lastAppointmentEnd ? new Date(lastAppointmentEnd).getTime() : NaN;
  const end = Number.isFinite(last) && last > closing ? last : closing;
  return new Date(end + REVIEW_DELAY_MINUTES * 60_000);
};

/**
 * Days still waiting for a review, oldest first. Yesterday is caught up
 * only for a salon that has had a review before, so a new salon does not
 * get one for the day before it joined.
 */
export const pendingReviewDays = (today: string, stampedOn: string) => {
  const yesterday = addCalendarDays(today, -1);
  const days: string[] = [];
  if (stampedOn && stampedOn < yesterday) days.push(yesterday);
  if (!stampedOn || stampedOn < today) days.push(today);
  return days;
};
