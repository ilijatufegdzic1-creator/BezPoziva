"use server";

import {
  type BusinessHours,
  addCalendarDays,
  formatTime,
  hoursForEmployee,
  hoursFromRows,
  INITIAL_HOURS,
  mapServiceRow,
  SERVICE_SELECT_COLUMNS,
  shortDayLabel,
  timeOffAround,
  toDateKey,
  toDateTime,
  todayInSalon,
  weekStartMonday,
} from "@/lib/booking";
import { saveEmployeeHours } from "@/lib/employee-hours";
import { readEmployeeReviews } from "@/lib/employee-reviews";
import { timeToMinutes } from "@/lib/day-grid";
import { createManageToken, getAppOrigin } from "@/lib/manage-token";
import {
  type BookedTime,
  dayLoad,
  freeFrom,
  nextWorkingDay,
} from "@/lib/employee-load";
import { ADD_FAILED, refused } from "@/lib/refused";
import { reportError } from "@/lib/report-error";
import { fetchAllPages } from "@/lib/supabase/paginate";
import { siteAssetUrl } from "@/lib/theme";
import {
  adminScope,
  adminWriteScope,
} from "@/lib/admin/scope";
import {
  getEmployees,
  hoursInputError,
  readClosedDays,
  readSalonHours,
  readStaffSchedule,
  readTimeOff,
} from "@/lib/admin/catalog";

const MAX_EMPLOYEE_NAME = 60;

/**
 * The „Zaposleni“ list: how full each employee is today and on each day of
 * this week (Monday first).
 */
export const getEmployeesOverview = async () => {
  const { supabase, workspaceId } = await adminScope();
  const today = todayInSalon();
  const weekStart = weekStartMonday(today);
  const weekDays = Array.from({ length: 7 }, (_, index) =>
    addCalendarDays(weekStart, index),
  );
  // Through the next seven days, so "works again on Friday" can say how many
  // appointments already wait there.
  const until = addCalendarDays(today, 8);
  const [everyone, schedule, access, rows] = await Promise.all([
    getEmployees(workspaceId, { withArchived: true }),
    readStaffSchedule(workspaceId),
    supabase
      .from("employee_access")
      .select("employee_id")
      .eq("workspace_id", workspaceId),
    fetchAllPages((from, to) =>
      supabase
        .from("appointments")
        .select("id, staff_id, start_time, end_time")
        .eq("workspace_id", workspaceId)
        .not("status", "in", "(cancelled,no_show)")
        .gte("start_time", toDateTime(weekStart, "00:00").toISOString())
        .lt("start_time", toDateTime(until, "00:00").toISOString())
        .order("start_time")
        .order("id")
        .range(from, to),
    ),
  ]);
  const booked: BookedTime[] = (
    rows as Array<{ staff_id: string | null; start_time: string; end_time: string }>
  ).map((row) => ({
    staffId: row.staff_id,
    startTime: row.start_time,
    endTime: row.end_time,
  }));
  const nowMinutes = timeToMinutes(formatTime(new Date()));
  // Only a mark on the list: without it the page still has to open.
  if (access.error) reportError("[employees] access", access.error.message);
  const withLink = new Set(
    (access.data ?? []).map((row) => row.employee_id as string),
  );

  return {
    today,
    /** No longer in the salon; the owner can bring them back. */
    archived: everyone
      .filter((employee) => employee.archived)
      .map(({ id, name }) => ({ id, name })),
    employees: everyone.filter((employee) => !employee.archived).map((employee) => {
      const hours = schedule.hoursByEmployee[employee.id];
      const timeOff = schedule.timeOffByEmployee?.[employee.id] ?? [];
      const own = booked.filter((item) => item.staffId === employee.id);
      const load = (dateKey: string) =>
        dayLoad(hours, schedule.closedDays, own, dateKey, timeOff);
      const todayLoad = load(today);
      const next = todayLoad.working
        ? null
        : nextWorkingDay(hours, schedule.closedDays, today, timeOff);
      return {
        id: employee.id,
        name: employee.name,
        /** The last day of the time off (odmor) that covers today; null when working. */
        timeOffUntil: timeOffAround(today, timeOff)?.end ?? null,
        /** Has a personal link to /tim. */
        hasLink: withLink.has(employee.id),
        today: todayLoad,
        /** Minutes from midnight; null when nothing is free any more today. */
        freeFrom: freeFrom(todayLoad, nowMinutes),
        freeNow:
          todayLoad.working !== null &&
          freeFrom(todayLoad, nowMinutes) === Math.ceil(nowMinutes / 5) * 5,
        next: next ? { ...next, count: load(next.dateKey).count } : null,
        week: weekDays.map(load),
      };
    }),
  };
};
export type EmployeesOverview = Awaited<ReturnType<typeof getEmployeesOverview>>;

type AccessRow = { token: string; last_seen_at: string | null };

/**
 * An employee's personal link as the owner sees it: the address to hand
 * over, and when it was last used.
 */
const accessView = async (row: AccessRow | null) => {
  if (!row) return null;
  const seen = row.last_seen_at ? new Date(row.last_seen_at) : null;
  return {
    link: `${await getAppOrigin()}/tim/${encodeURIComponent(row.token)}`,
    lastSeen: seen
      ? `${shortDayLabel(toDateKey(seen), todayInSalon())} u ${formatTime(seen)}`
      : "",
  };
};
export type EmployeeAccess = NonNullable<Awaited<ReturnType<typeof accessView>>>;

/** One employee's page: who they are, when they work and what they do. */
export const getEmployeeProfile = async (id: string) => {
  const { supabase, workspaceId, remapEmployee } = await adminScope();
  const employeeId = remapEmployee(id);
  const [
    employee,
    hours,
    links,
    services,
    salonHours,
    staffCount,
    reviews,
    access,
    timeOff,
    ahead,
  ] = await Promise.all([
      supabase
        .from("employees")
        .select("id, name, about_bio, photo_path, archived_at")
        .eq("id", employeeId)
        .eq("workspace_id", workspaceId)
        .maybeSingle(),
      supabase
        .from("employee_hours")
        .select("employee_id, day, enabled, start_time, end_time, break_start, break_end")
        .eq("employee_id", employeeId),
      supabase
        .from("employee_services")
        .select("service_id")
        .eq("employee_id", employeeId),
      supabase
        .from("services")
        .select("id, name")
        .eq("workspace_id", workspaceId)
        .is("archived_at", null)
        .order("sort_order")
        .order("created_at"),
      supabase
        .from("salon_hours")
        .select("day, enabled, start_time, end_time, break_start, break_end")
        .eq("workspace_id", workspaceId),
      supabase
        .from("employees")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", workspaceId)
        .is("archived_at", null),
      readEmployeeReviews(supabase, workspaceId, employeeId),
      supabase
        .from("employee_access")
        .select("token, last_seen_at")
        .eq("employee_id", employeeId)
        .eq("workspace_id", workspaceId)
        .maybeSingle(),
      readTimeOff(workspaceId, employeeId),
      supabase
        .from("appointments")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", workspaceId)
        .eq("staff_id", employeeId)
        .in("status", ["pending", "confirmed"])
        .gt("start_time", new Date().toISOString()),
    ]);
  if (employee.error) throw new Error(employee.error.message);
  if (!employee.data) return null;
  if (access.error) throw new Error(access.error.message);
  if (ahead.error) throw new Error(ahead.error.message);
  if (hours.error) throw new Error(hours.error.message);
  if (links.error) throw new Error(links.error.message);
  if (services.error) throw new Error(services.error.message);
  if (salonHours.error) throw new Error(salonHours.error.message);

  const done = new Set((links.data ?? []).map((item) => item.service_id as string));
  const all = services.data ?? [];
  return {
    id: employee.data.id as string,
    name: employee.data.name as string,
    aboutBio: ((employee.data.about_bio as string | null) ?? "").trim(),
    photoUrl: siteAssetUrl(
      employee.data.photo_path as string | null,
      process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    ),
    hours: hoursForEmployee(hours.data ?? [], employee.data.id as string),
    salonHours: hoursFromRows(salonHours.data ?? []),
    /** Odmor that is not over yet, earliest first. */
    timeOff,
    today: todayInSalon(),
    serviceNames: all
      .filter((item) => done.has(item.id as string))
      .map((item) => item.name as string),
    serviceCount: all.length,
    /** No longer in the salon: only what has passed is left to see. */
    archived: Boolean(employee.data.archived_at),
    /** Appointments still ahead: archiving leaves them without an employee. */
    aheadCount: ahead.count ?? 0,
    /** The last employee cannot be archived. */
    onlyEmployee: (staffCount.count ?? 0) <= 1,
    reviews,
    /** The personal link to /tim, if the owner has made one. */
    access: await accessView(access.data as AccessRow | null),
  };
};
export type EmployeeProfileData = Awaited<ReturnType<typeof getEmployeeProfile>>;

export const renameEmployee = async (employeeId: string, name: string) => {
  const trimmed = name.trim();
  if (!trimmed) return { ok: false as const, error: "Unesite ime zaposlenog." };
  if (trimmed.length > MAX_EMPLOYEE_NAME) {
    return {
      ok: false as const,
      error: `Ime može imati najviše ${MAX_EMPLOYEE_NAME} znakova.`,
    };
  }
  const { supabase, workspaceId, remapEmployee } =
    await adminWriteScope();
  const { data, error } = await supabase
    .from("employees")
    .update({ name: trimmed })
    .eq("id", remapEmployee(employeeId))
    .eq("workspace_id", workspaceId)
    .select("id")
    .maybeSingle();
  if (error) return refused("[employees] renameEmployee", error);
  if (!data) return { ok: false as const, error: "Nepoznat zaposleni." };
  return { ok: true as const, name: trimmed };
};

export const createEmployee = async (name: string) => {
  const { supabase, workspaceId } = await adminWriteScope();
  const trimmed = name.trim();
  if (!trimmed) return { ok: false as const, error: "Unesite ime zaposlenog." };
  if (trimmed.length > MAX_EMPLOYEE_NAME) {
    return {
      ok: false as const,
      error: `Ime može imati najviše ${MAX_EMPLOYEE_NAME} znakova.`,
    };
  }

  const { data, error } = await supabase
    .from("employees")
    .insert({ name: trimmed, workspace_id: workspaceId })
    .select("id")
    .single();

  if (error || !data) {
    return refused("[employees] createEmployee", error, ADD_FAILED);
  }

  // A new employee starts with the salon's hours (the salon's pause holds for
  // everyone anyway, so it is not copied).
  const salonHours = await readSalonHours(workspaceId).catch((readError) => {
    reportError("[employees] salon hours", readError);
    return INITIAL_HOURS;
  });
  const { error: hoursError } = await supabase.from("employee_hours").insert(
    (salonHours.length > 0 ? salonHours : INITIAL_HOURS).map((item) => ({
      employee_id: data.id,
      day: item.day,
      enabled: item.enabled,
      start_time: item.start,
      end_time: item.end,
    })),
  );

  if (hoursError) {
    return refused("[employees] createEmployee", hoursError, ADD_FAILED);
  }

  const { data: services, error: servicesError } = await supabase
    .from("services")
    .select("id")
    .eq("workspace_id", workspaceId);

  if (servicesError) {
    return refused("[employees] createEmployee", servicesError, ADD_FAILED);
  }

  if ((services ?? []).length > 0) {
    const { error: linkError } = await supabase.from("employee_services").insert(
      (services ?? []).map((item) => ({
        employee_id: data.id,
        service_id: item.id,
      })),
    );
    if (linkError) return refused("[employees] createEmployee", linkError, ADD_FAILED);
  }

  return { ok: true as const, id: data.id as string };
};

/**
 * Makes the employee's personal link to /tim. A link that already exists is
 * replaced, which signs out every phone that used the old one.
 */
export const createEmployeeAccess = async (id: string) => {
  const { supabase, workspaceId, remapEmployee } = await adminWriteScope({
    publicData: false,
  });
  const employeeId = remapEmployee(id);
  const { data: employee, error: employeeError } = await supabase
    .from("employees")
    .select("id")
    .eq("id", employeeId)
    .eq("workspace_id", workspaceId)
    .is("archived_at", null)
    .maybeSingle();
  if (employeeError) return refused("[employees] createEmployeeAccess", employeeError);
  if (!employee) return { ok: false as const, error: "Nepoznat zaposleni." };

  const row = { token: createManageToken(), last_seen_at: null };
  const { error } = await supabase.from("employee_access").upsert(
    {
      employee_id: employeeId,
      workspace_id: workspaceId,
      created_at: new Date().toISOString(),
      ...row,
    },
    { onConflict: "employee_id" },
  );
  if (error) return refused("[employees] createEmployeeAccess", error);
  const access = await accessView(row);
  if (!access) return { ok: false as const, error: "Link nije napravljen." };
  return { ok: true as const, access };
};

/** Takes the link away; whoever is signed in with it is out at once. */
export const revokeEmployeeAccess = async (id: string) => {
  const { supabase, workspaceId, remapEmployee } = await adminWriteScope({
    publicData: false,
  });
  const { error } = await supabase
    .from("employee_access")
    .delete()
    .eq("employee_id", remapEmployee(id))
    .eq("workspace_id", workspaceId);
  if (error) return refused("[employees] revokeEmployeeAccess", error);
  return { ok: true as const };
};

/**
 * For somebody who no longer works in the salon. Past appointments and
 * ratings keep their name; those still ahead wait for another employee.
 */
export const archiveEmployee = async (id: string) => {
  const { supabase, workspaceId, remapEmployee } = await adminWriteScope();
  const { data: outcome, error } = await supabase.rpc("archive_employee", {
    p_workspace_id: workspaceId,
    p_employee_id: remapEmployee(id),
  });
  if (error) return refused("[employees] archiveEmployee", error);
  if (outcome === "last") {
    return { ok: false as const, error: "Mora ostati bar jedan zaposleni." };
  }
  if (outcome !== "archived") {
    return { ok: false as const, error: "Nepoznat zaposleni." };
  }
  return { ok: true as const };
};

/** Back in the salon, with the same hours and services as before. */
export const restoreEmployee = async (id: string) => {
  const { supabase, workspaceId, remapEmployee } = await adminWriteScope();
  const { data, error } = await supabase
    .from("employees")
    .update({ archived_at: null })
    .eq("id", remapEmployee(id))
    .eq("workspace_id", workspaceId)
    .select("id")
    .maybeSingle();
  if (error) return refused("[employees] restoreEmployee", error);
  if (!data) return { ok: false as const, error: "Nepoznat zaposleni." };
  return { ok: true as const };
};

export const getEmployeeHours = async (id: string) => {
  const { supabase, workspaceId, remapEmployee } = await adminScope();
  const employeeId = remapEmployee(id);
  const { data: employee, error: employeeError } = await supabase
    .from("employees")
    .select("id, name, description")
    .eq("id", employeeId)
    .eq("workspace_id", workspaceId)
    .is("archived_at", null)
    .maybeSingle();

  if (employeeError) throw new Error(employeeError.message);
  if (!employee) return null;

  const [
    { data: hours, error: hoursError },
    { data: links, error: linksError },
    { data: services, error: servicesError },
    { data: salonHours, error: salonHoursError },
    timeOff,
    closedDays,
  ] = await Promise.all([
    supabase
      .from("employee_hours")
      .select("employee_id, day, enabled, start_time, end_time, break_start, break_end")
      .eq("employee_id", employeeId),
    supabase
      .from("employee_services")
      .select("employee_id, service_id")
      .eq("employee_id", employeeId),
    supabase
      .from("services")
      .select(SERVICE_SELECT_COLUMNS)
      .eq("workspace_id", workspaceId)
      .is("archived_at", null)
      .order("sort_order")
      .order("created_at"),
    supabase
      .from("salon_hours")
      .select("day, enabled, start_time, end_time, break_start, break_end")
      .eq("workspace_id", workspaceId),
    readTimeOff(workspaceId, employeeId),
    readClosedDays(workspaceId),
  ]);

  if (hoursError) throw new Error(hoursError.message);
  if (linksError) throw new Error(linksError.message);
  if (servicesError) throw new Error(servicesError.message);
  if (salonHoursError) throw new Error(salonHoursError.message);

  return {
    id: employee.id as string,
    name: employee.name as string,
    description: ((employee.description as string | null) ?? "").trim(),
    hours: hoursForEmployee(hours ?? [], employee.id as string),
    salonHours: hoursFromRows(salonHours ?? []),
    /** Odmor that is not over yet, earliest first. */
    timeOff,
    closedDays,
    today: todayInSalon(),
    serviceIds: (links ?? []).map((item) => item.service_id as string),
    services: (services ?? []).map((item) =>
      mapServiceRow(item as Parameters<typeof mapServiceRow>[0]),
    ),
  };
};
export const updateEmployeeHours = async (
  employeeId: string,
  hours: BusinessHours[],
) => {
  const hoursError = hoursInputError(hours);
  if (hoursError) return { ok: false as const, error: hoursError };
  const { supabase, workspaceId, remapEmployee } = await adminWriteScope();
  return saveEmployeeHours(
    supabase,
    workspaceId,
    remapEmployee(employeeId),
    hours,
  );
};

export const setEmployeeService = async (
  employeeId: string,
  serviceId: string,
  enabled: boolean,
) => {
  const { supabase, workspaceId, remapEmployee, remapService } =
    await adminWriteScope();
  const nextEmployeeId = remapEmployee(employeeId);
  const nextServiceId = remapService(serviceId);
  const [employee, service] = await Promise.all([
    supabase
      .from("employees")
      .select("id")
      .eq("id", nextEmployeeId)
      .eq("workspace_id", workspaceId)
      .maybeSingle(),
    supabase
      .from("services")
      .select("id")
      .eq("id", nextServiceId)
      .eq("workspace_id", workspaceId)
      .maybeSingle(),
  ]);
  const readError = employee.error ?? service.error;
  if (readError) return refused("[employees] setEmployeeService", readError);
  if (!employee.data || !service.data) {
    return { ok: false as const, error: "Nepoznat zaposleni ili usluga." };
  }

  if (enabled) {
    const { error } = await supabase
      .from("employee_services")
      .upsert({ employee_id: nextEmployeeId, service_id: nextServiceId });
    if (error) return refused("[employees] setEmployeeService", error);
    return { ok: true as const };
  }

  const { error } = await supabase
    .from("employee_services")
    .delete()
    .eq("employee_id", nextEmployeeId)
    .eq("service_id", nextServiceId);

  if (error) return refused("[employees] setEmployeeService", error);
  return { ok: true as const };
};

export type EmployeeHoursData = Awaited<ReturnType<typeof getEmployeeHours>>;
