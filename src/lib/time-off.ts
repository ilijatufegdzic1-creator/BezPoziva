import {
  type BusinessHours,
  type TimeOff,
  addCalendarDays,
  DAY_SHORT,
  isClosedDay,
  shortDayLabel,
  weekdayInSalon,
} from "@/lib/booking";

/** The longest single period of time off (odmor), in days. */
export const MAX_TIME_OFF_DAYS = 366;

const dayNumber = (dateKey: string) => {
  const [year, month, day] = dateKey.split("-").map(Number);
  return Math.round(Date.UTC(year, month - 1, day) / 86_400_000);
};

/** Days in the period, both ends counted. */
export const timeOffLength = (item: TimeOff) =>
  dayNumber(item.end) - dayNumber(item.start) + 1;

/** What stops a period from being saved, in words for the owner; "" when nothing does. */
export const timeOffProblem = (
  start: string | null,
  end: string | null,
  today: string,
) => {
  if (!start || !end) return "Izaberite prvi i poslednji dan odmora.";
  if (start > end) return "Prvi dan mora biti pre poslednjeg.";
  if (end < today) return "Taj period je već prošao.";
  if (timeOffLength({ start, end }) > MAX_TIME_OFF_DAYS) {
    return "Odmor može trajati najviše godinu dana.";
  }
  return "";
};

/** "21. dec – 24. dec", or "21. dec" for a single day. */
export const timeOffLabel = (item: TimeOff, today: string) =>
  item.start === item.end
    ? shortDayLabel(item.start, today)
    : `${shortDayLabel(item.start, today)} – ${shortDayLabel(item.end, today)}`;

/** "čet 24. dec": the last day away, for "Na odmoru do …". */
export const timeOffUntilLabel = (end: string, today: string) =>
  `${DAY_SHORT[weekdayInSalon(end)].toLowerCase()} ${shortDayLabel(end, today)}`;

/**
 * Days in the period on which the person would otherwise work: their own
 * working days (as booking sees them) that the salon is not closed on.
 */
export const workingDaysIn = (
  item: TimeOff,
  hours: BusinessHours[],
  closedDays: string[] = [],
) => {
  let count = 0;
  const length = Math.min(timeOffLength(item), MAX_TIME_OFF_DAYS);
  for (let offset = 0; offset < length; offset += 1) {
    const dateKey = addCalendarDays(item.start, offset);
    const day = hours.find((entry) => entry.day === weekdayInSalon(dateKey));
    if (day?.enabled && !isClosedDay(dateKey, closedDays)) count += 1;
  }
  return count;
};

/** "1 radni dan", "3 radna dana", "5 radnih dana", "21 radni dan". */
export const workingDaysLabel = (count: number) => {
  const lastTwo = count % 100;
  const last = count % 10;
  if (last === 1 && lastTwo !== 11) return `${count} radni dan`;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) {
    return `${count} radna dana`;
  }
  return `${count} radnih dana`;
};
