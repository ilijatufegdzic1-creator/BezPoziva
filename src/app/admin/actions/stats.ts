"use server";

import {
  type BusinessHours,
  SALON_TIME_ZONE,
  addCalendarDays,
  formatDayLabel,
  formatPrice,
  todayInSalon,
  toDateKey,
  toDateTime,
  weekdayInSalon,
} from "@/lib/booking";
import { adminScope } from "@/lib/admin/scope";
import {
  getEmployees,
  getServices,
  readDaysOff,
  readSalonHours,
} from "@/lib/admin/catalog";
import {
  type StatsHour,
  type StatsHourWindow,
  type StatsWeekday,
  hourCells,
  hourWindows,
  shortRangeLabel,
  weekdayAverages,
  workingHourSpan,
} from "@/lib/stats-insights";
import { fetchAllPages } from "@/lib/supabase/paginate";

export type StatsRange = "7" | "30" | "all";

const moneyLabel = (rsd: number, eur: number) => {
  const format = (value: number) =>
    new Intl.NumberFormat("sr-RS", { maximumFractionDigits: 0 }).format(value);
  const parts = [
    rsd ? formatPrice(format(rsd), "RSD") : "",
    eur ? formatPrice(format(eur), "EUR") : "",
  ].filter(Boolean);
  return parts.join(" · ") || formatPrice("0", "RSD");
};

export type WeekStatDay = {
  dateKey: string;
  label: string;
  reservations: number;
  earnings: number;
  earningsLabel: string;
  coversToday: boolean;
};

export type WeekStatBreakdown = {
  id: string;
  name: string;
  totalReservations: number;
  totalEarningsLabel: string;
  avgReservationsLabel: string;
  avgEarningsLabel: string;
  showedUp: number;
  noShow: number;
  /** Earnings as numbers, per currency: what the bars are sized by. */
  rsd: number;
  eur: number;
};

export type WeekStats = {
  rangeLabel: string;
  earliestDate: string;
  /** First and last day of the period (date keys) and its length in days. */
  from: string;
  to: string;
  daySpan: number;
  /** Days in the period on which the salon was open; never below 1. */
  workingDays: number;
  days: WeekStatDay[];
  totalReservations: number;
  /** Earnings of the period as numbers, per currency. */
  totalRsd: number;
  totalEur: number;
  totalEarningsLabel: string;
  avgReservationsLabel: string;
  avgEarningsLabel: string;
  showedUp: number;
  noShow: number;
  topService: { name: string; count: number; earningsLabel: string } | null;
  byService: WeekStatBreakdown[];
  byEmployee: WeekStatBreakdown[] | null;
  /**
   * Average reservations per weekday, Monday first. Null when the period is
   * longer than 90 days: its rows are weekly, and getStatsInsights returns
   * the weekdays instead.
   */
  weekdays: StatsWeekday[] | null;
};

/** The period of the same length right before the one on screen. */
export type StatsPreviousPeriod = {
  from: string;
  to: string;
  /** "20. okt – 18. nov" */
  rangeLabel: string;
  reservations: number;
  rsd: number;
  eur: number;
  earningsLabel: string;
  workingDays: number;
  /** reservations / workingDays */
  avgReservations: number;
  avgReservationsLabel: string;
  showedUp: number;
  noShow: number;
};

/** What the lower half of the statistics page shows. */
export type StatsInsights = {
  /** Set only when WeekStats.weekdays is null (periods over 90 days). */
  weekdays: StatsWeekday[] | null;
  /** One cell per working hour, with the reservations that start in it. */
  hours: StatsHour[];
  busiestHours: StatsHourWindow | null;
  quietestHours: StatsHourWindow | null;
  /** Null for "Od početka" and for a single day: nothing comes before them. */
  previous: StatsPreviousPeriod | null;
};

const formatAvgCount = (value: number) =>
  new Intl.NumberFormat("sr-RS", { maximumFractionDigits: 1 }).format(value);

const sortBreakdown = (left: WeekStatBreakdown, right: WeekStatBreakdown) => {
  if (right.totalReservations !== left.totalReservations) {
    return right.totalReservations - left.totalReservations;
  }
  return left.name.localeCompare(right.name, "sr");
};

const countDaySpan = (from: string, to: string) => {
  let count = 0;
  for (let cursor = from; cursor <= to; cursor = addCalendarDays(cursor, 1)) {
    count += 1;
  }
  return Math.max(1, count);
};

const statsBucketKeys = (from: string, to: string) => {
  const keys: string[] = [];
  for (let cursor = from; cursor <= to; cursor = addCalendarDays(cursor, 1)) {
    keys.push(cursor);
  }
  return keys;
};

const statsBucketLabel = (dateKey: string, daySpan: number) => {
  const label = formatDayLabel(dateKey);
  return daySpan === 7 ? label.short : `${label.day}.${label.month}`;
};

const statsCoversToday = (dateKey: string, today: string) => dateKey === today;

const countWorkingDays = (
  from: string,
  to: string,
  salonHours: BusinessHours[],
  closedDays: string[],
) => {
  const openWeekdays = new Set(
    salonHours.filter((item) => item.enabled).map((item) => item.day),
  );
  const closed = new Set(closedDays);
  let count = 0;
  for (let cursor = from; cursor <= to; cursor = addCalendarDays(cursor, 1)) {
    if (openWeekdays.has(weekdayInSalon(cursor)) && !closed.has(cursor)) {
      count += 1;
    }
  }
  return Math.max(1, count);
};

export type WeekStatsInput =
  | { range: StatsRange; employeeId?: string }
  | { day: string; employeeId?: string }
  | { from: string; to: string; employeeId?: string };

const clampStatsDate = (value: string, today: string, earliest: string) => {
  let day = value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) day = today;
  if (day > today) day = today;
  if (day < earliest) day = earliest;
  return day;
};

const clampedPeriod = (
  fromValue: string,
  toValue: string,
  today: string,
  earliest: string,
) => {
  let from = clampStatsDate(fromValue, today, earliest);
  let to = clampStatsDate(toValue, today, earliest);
  if (from > to) {
    const swapped = from;
    from = to;
    to = swapped;
  }
  return { from, to, daySpan: countDaySpan(from, to) };
};

const fetchEarliestAppointmentDate = async (
  supabase: Awaited<ReturnType<typeof adminScope>>["supabase"],
  workspaceId: string,
  fallback: string,
) => {
  const { data, error } = await supabase
    .from("appointments")
    .select("start_time")
    .eq("workspace_id", workspaceId)
    .neq("status", "cancelled")
    .order("start_time", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data?.start_time) return fallback;
  return toDateKey(new Date(data.start_time as string));
};

const resolveStatsWindow = (
  input: WeekStatsInput,
  today: string,
  firstAppointmentDate: string,
) => {
  const yearAgo = addCalendarDays(today, -364);
  if ("from" in input) {
    // Employee appointment page may look back a year; salon stats use first appointment.
    const earliest = input.employeeId ? yearAgo : firstAppointmentDate;
    return clampedPeriod(input.from, input.to, today, earliest);
  }
  if ("day" in input) {
    const day = clampStatsDate(input.day, today, yearAgo);
    return { from: day, to: day, daySpan: 1 };
  }
  if (input.range === "all") {
    return {
      from: firstAppointmentDate,
      to: today,
      daySpan: countDaySpan(firstAppointmentDate, today),
    };
  }
  if (input.range === "30") {
    const from = addCalendarDays(today, -29);
    return { from, to: today, daySpan: 30 };
  }
  const from = addCalendarDays(today, -6);
  return { from, to: today, daySpan: 7 };
};

const asNumber = (value: unknown) => {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number : 0;
};

const weekStartKey = (dateKey: string) => {
  const weekday = toDateTime(dateKey, "12:00").getUTCDay();
  const delta = weekday === 0 ? -6 : 1 - weekday;
  return addCalendarDays(dateKey, delta);
};

const statsBuckets = (from: string, to: string, weekly: boolean) => {
  if (!weekly) return statsBucketKeys(from, to);
  const keys: string[] = [];
  const last = weekStartKey(to);
  for (let cursor = weekStartKey(from); cursor <= last; cursor = addCalendarDays(cursor, 7)) {
    keys.push(cursor);
  }
  return keys;
};

type StatsRpcDay = { date: string; reservations: number; rsd: number; eur: number };
type StatsRpcGroup = {
  id: string | null;
  reservations: number;
  showed_up: number;
  no_show: number;
  rsd: number;
  eur: number;
};
type StatsRpc = {
  days: StatsRpcDay[];
  services: StatsRpcGroup[];
  employees: StatsRpcGroup[];
  showed_up: number;
  no_show: number;
};

const readStatsRpc = (value: unknown): StatsRpc => {
  const row = (value ?? {}) as Partial<StatsRpc>;
  return {
    days: Array.isArray(row.days) ? row.days : [],
    services: Array.isArray(row.services) ? row.services : [],
    employees: Array.isArray(row.employees) ? row.employees : [],
    showed_up: asNumber(row.showed_up),
    no_show: asNumber(row.no_show),
  };
};

export const listAdminEmployees = async () => {
  const { workspaceId } = await adminScope();
  const employees = await getEmployees(workspaceId);
  return employees.map(({ id, name }) => ({ id, name }));
};

/** Who is asking, and for which days. */
const resolveStatsRequest = async (
  input: WeekStatsInput,
  { readEarliest }: { readEarliest: boolean },
) => {
  const { supabase, workspaceId, remapEmployee } = await adminScope();
  const today = todayInSalon();
  // Only "all" and salon-wide custom periods are bounded by the first
  // appointment; 7/30-day and single-day windows can query right away.
  const windowNeedsEarliest =
    ("range" in input && input.range === "all") ||
    ("from" in input && !input.employeeId);
  const earliestPromise =
    readEarliest || windowNeedsEarliest
      ? fetchEarliestAppointmentDate(supabase, workspaceId, today)
      : Promise.resolve(today);
  const { from, to, daySpan } = resolveStatsWindow(
    input,
    today,
    windowNeedsEarliest ? await earliestPromise : today,
  );
  return {
    supabase,
    workspaceId,
    today,
    earliestPromise,
    from,
    to,
    daySpan,
    /** Periods over 90 days are charted by week. */
    weekly: daySpan > 90,
    staffFilter: input.employeeId ? remapEmployee(input.employeeId) : null,
  };
};

const reservationsByDate = (days: StatsRpcDay[]) =>
  new Map(
    days.map((day) => [
      String(day.date).slice(0, 10),
      asNumber(day.reservations),
    ]),
  );

const hourInSalon = new Intl.DateTimeFormat("en-GB", {
  timeZone: SALON_TIME_ZONE,
  hour: "2-digit",
  hourCycle: "h23",
});

/**
 * Reservations per hour of the day they start in. Counts what
 * workspace_week_stats counts as a reservation: every appointment in the
 * period that is not cancelled.
 */
const countByStartHour = async (
  supabase: Awaited<ReturnType<typeof adminScope>>["supabase"],
  workspaceId: string,
  from: string,
  to: string,
  staffFilter: string | null,
) => {
  const startAt = toDateTime(from, "00:00").toISOString();
  const endAt = toDateTime(addCalendarDays(to, 1), "00:00").toISOString();
  const rows = await fetchAllPages<{ start_time: string }>(
    (pageFrom, pageTo) => {
      let query = supabase
        .from("appointments")
        .select("start_time")
        .eq("workspace_id", workspaceId)
        .neq("status", "cancelled")
        // As in workspace_week_stats: a request for another time is not one
        // more appointment.
        .is("change_of", null)
        .gte("start_time", startAt)
        .lt("start_time", endAt);
      if (staffFilter) query = query.eq("staff_id", staffFilter);
      return query
        .order("start_time", { ascending: true })
        .order("id", { ascending: true })
        .range(pageFrom, pageTo);
    },
  );
  const counts = new Map<number, number>();
  for (const row of rows) {
    const at = new Date(row.start_time);
    if (Number.isNaN(at.getTime())) continue;
    const hour = Number(hourInSalon.format(at)) % 24;
    if (!Number.isInteger(hour)) continue;
    counts.set(hour, (counts.get(hour) ?? 0) + 1);
  }
  return counts;
};

export const getWeekStats = async (
  input: WeekStatsInput,
): Promise<WeekStats> => {
  const {
    supabase,
    workspaceId,
    today,
    earliestPromise,
    from,
    to,
    daySpan,
    weekly,
    staffFilter,
  } = await resolveStatsRequest(input, { readEarliest: true });
  const bucketKeys = statsBuckets(from, to, weekly);
  const [earliestDate, rpc, services, employees, salonHours, closedDays] =
    await Promise.all([
      earliestPromise,
      supabase.rpc("workspace_week_stats", {
        p_workspace_id: workspaceId,
        p_from: from,
        p_to: to,
        p_staff_id: staffFilter,
        p_weekly: weekly,
      }),
      getServices(workspaceId, { withArchived: true }),
      getEmployees(workspaceId, { withArchived: true }),
      readSalonHours(workspaceId),
      readDaysOff(workspaceId, staffFilter),
    ]);
  if (rpc.error) throw new Error(rpc.error.message);
  const payload = readStatsRpc(rpc.data);
  const dayRows = new Map(
    payload.days.map((day) => [
      String(day.date).slice(0, 10),
      {
        reservations: asNumber(day.reservations),
        rsd: asNumber(day.rsd),
        eur: asNumber(day.eur),
      },
    ]),
  );
  const days: WeekStatDay[] = bucketKeys.map((dateKey) => {
    const bucket = dayRows.get(dateKey) ?? { reservations: 0, rsd: 0, eur: 0 };
    const coversToday = weekly
      ? dateKey <= today && addCalendarDays(dateKey, 6) >= today
      : statsCoversToday(dateKey, today);
    return {
      dateKey,
      label: statsBucketLabel(dateKey, weekly ? daySpan : daySpan),
      reservations: bucket.reservations,
      earnings: bucket.rsd || bucket.eur,
      earningsLabel: moneyLabel(bucket.rsd, bucket.eur),
      coversToday,
    };
  });
  const totalReservations = days.reduce((sum, day) => sum + day.reservations, 0);
  const totalRsd = payload.services.reduce((sum, item) => sum + asNumber(item.rsd), 0);
  const totalEur = payload.services.reduce((sum, item) => sum + asNumber(item.eur), 0);
  const workingDayCount = countWorkingDays(from, to, salonHours, closedDays);
  const serviceRows = new Map(
    payload.services.map((item) => [String(item.id), item]),
  );
  const topServiceEntry = [...serviceRows.entries()].sort((left, right) => {
    const byCount = asNumber(right[1].reservations) - asNumber(left[1].reservations);
    if (byCount !== 0) return byCount;
    const leftName = services.find((item) => item.id === left[0])?.name ?? "";
    const rightName = services.find((item) => item.id === right[0])?.name ?? "";
    return leftName.localeCompare(rightName, "sr");
  })[0];
  const breakdownFrom = (
    id: string,
    name: string,
    row: StatsRpcGroup | undefined,
  ): WeekStatBreakdown => {
    const reservations = asNumber(row?.reservations);
    const rsd = asNumber(row?.rsd);
    const eur = asNumber(row?.eur);
    return {
      id,
      name,
      totalReservations: reservations,
      totalEarningsLabel: moneyLabel(rsd, eur),
      avgReservationsLabel: formatAvgCount(reservations / workingDayCount),
      avgEarningsLabel: moneyLabel(rsd / workingDayCount, eur / workingDayCount),
      showedUp: asNumber(row?.showed_up),
      noShow: asNumber(row?.no_show),
      rsd,
      eur,
    };
  };
  const catalogIds = new Set(services.map((service) => service.id));
  const byService = [
    // What is archived is listed only where the period still has some of it.
    ...services
      .filter((service) => !service.archived || serviceRows.has(service.id))
      .map((service) =>
        breakdownFrom(service.id, service.name, serviceRows.get(service.id)),
      ),
    ...[...serviceRows.keys()]
      .filter((id) => !catalogIds.has(id))
      .map((id) => breakdownFrom(id, "Usluga", serviceRows.get(id))),
  ].sort(sortBreakdown);
  const employeeRows = new Map(
    payload.employees
      .filter((item) => item.id)
      .map((item) => [String(item.id), item]),
  );
  const unassigned = payload.employees.find((item) => !item.id);
  const team = employees.filter(
    (employee) => !employee.archived || employeeRows.has(employee.id),
  );
  const byEmployee =
    staffFilter || team.length <= 1
      ? null
      : [
          ...team
            .map((employee) =>
              breakdownFrom(
                employee.id,
                employee.name,
                employeeRows.get(employee.id),
              ),
            )
            .sort(sortBreakdown),
          ...(unassigned && asNumber(unassigned.reservations) > 0
            ? [breakdownFrom("unassigned", "Nepodeljeno", unassigned)]
            : []),
        ];
  const top = topServiceEntry?.[1];
  return {
    rangeLabel:
      from === to
        ? formatDayLabel(from).date
        : `${formatDayLabel(from).date} – ${formatDayLabel(to).date}`,
    earliestDate,
    from,
    to,
    daySpan,
    workingDays: workingDayCount,
    days,
    totalReservations,
    totalRsd,
    totalEur,
    totalEarningsLabel: moneyLabel(totalRsd, totalEur),
    avgReservationsLabel: formatAvgCount(totalReservations / workingDayCount),
    avgEarningsLabel: moneyLabel(
      totalRsd / workingDayCount,
      totalEur / workingDayCount,
    ),
    showedUp: payload.showed_up,
    noShow: payload.no_show,
    topService: top
      ? {
          name: services.find((item) => item.id === topServiceEntry?.[0])?.name ?? "Usluga",
          count: asNumber(top.reservations),
          earningsLabel: moneyLabel(asNumber(top.rsd), asNumber(top.eur)),
        }
      : null,
    byService,
    byEmployee,
    weekdays: weekly
      ? null
      : weekdayAverages(
          reservationsByDate(payload.days),
          from,
          to,
          salonHours,
          closedDays,
        ),
  };
};

/**
 * The slower numbers of the statistics page, asked for apart from
 * getWeekStats so the tiles and the trend do not wait for them: busy hours,
 * the weekdays of a long period and the period right before this one.
 */
export const getStatsInsights = async (
  input: WeekStatsInput,
): Promise<StatsInsights> => {
  const { supabase, workspaceId, from, to, daySpan, weekly, staffFilter } =
    await resolveStatsRequest(input, { readEarliest: false });
  const hasPrevious =
    !("day" in input) && !("range" in input && input.range === "all");
  const previousTo = addCalendarDays(from, -1);
  const previousFrom = addCalendarDays(from, -daySpan);
  const statsRpc = (rangeFrom: string, rangeTo: string, byWeek: boolean) =>
    supabase.rpc("workspace_week_stats", {
      p_workspace_id: workspaceId,
      p_from: rangeFrom,
      p_to: rangeTo,
      p_staff_id: staffFilter,
      p_weekly: byWeek,
    });
  const [hourCounts, salonHours, closedDays, dailyRpc, previousRpc] =
    await Promise.all([
      countByStartHour(supabase, workspaceId, from, to, staffFilter),
      readSalonHours(workspaceId),
      readDaysOff(workspaceId, staffFilter),
      // getWeekStats asked for this period by week, so the weekdays need the
      // same numbers by day.
      weekly ? statsRpc(from, to, false) : null,
      hasPrevious ? statsRpc(previousFrom, previousTo, weekly) : null,
    ]);
  if (dailyRpc?.error) throw new Error(dailyRpc.error.message);
  if (previousRpc?.error) throw new Error(previousRpc.error.message);

  const hours = hourCells(hourCounts, workingHourSpan(salonHours));
  const { busiest, quietest } = hourWindows(hours);

  let previous: StatsPreviousPeriod | null = null;
  if (previousRpc) {
    const payload = readStatsRpc(previousRpc.data);
    const reservations = payload.days.reduce(
      (sum, day) => sum + asNumber(day.reservations),
      0,
    );
    const rsd = payload.services.reduce(
      (sum, item) => sum + asNumber(item.rsd),
      0,
    );
    const eur = payload.services.reduce(
      (sum, item) => sum + asNumber(item.eur),
      0,
    );
    const workingDays = countWorkingDays(
      previousFrom,
      previousTo,
      salonHours,
      closedDays,
    );
    const avgReservations = reservations / workingDays;
    previous = {
      from: previousFrom,
      to: previousTo,
      rangeLabel: shortRangeLabel(previousFrom, previousTo),
      reservations,
      rsd,
      eur,
      earningsLabel: moneyLabel(rsd, eur),
      workingDays,
      avgReservations,
      avgReservationsLabel: formatAvgCount(avgReservations),
      showedUp: payload.showed_up,
      noShow: payload.no_show,
    };
  }

  return {
    weekdays: dailyRpc
      ? weekdayAverages(
          reservationsByDate(readStatsRpc(dailyRpc.data).days),
          from,
          to,
          salonHours,
          closedDays,
        )
      : null,
    hours,
    busiestHours: busiest,
    quietestHours: quietest,
    previous,
  };
};

