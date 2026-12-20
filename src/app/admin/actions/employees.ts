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
  toDateKey,
  toDateTime,
  todayInSalon,
  weekStartMonday,
} from "@/lib/booking";
import { averageRating } from "@/lib/booking-rules";
import { readReviewSettings } from "@/lib/booking-rules-data";
import { timeToMinutes } from "@/lib/day-grid";
import {
  type BookedTime,
  dayLoad,
  freeFrom,
  nextWorkingDay,
} from "@/lib/employee-load";
import { fetchAllPages } from "@/lib/supabase/paginate";
import { siteAssetUrl } from "@/lib/theme";
import {
  adminScope,
  adminWriteScope,
} from "@/lib/admin/scope";
import {
  getEmployees,
  hoursInputError,
  hoursRowValues,
  readSalonHours,
  readStaffSchedule,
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
  const [employees, schedule, rows] = await Promise.all([
    getEmployees(workspaceId),
    readStaffSchedule(workspaceId),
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

  return {
    today,
    employees: employees.map((employee) => {
      const hours = schedule.hoursByEmployee[employee.id];
      const own = booked.filter((item) => item.staffId === employee.id);
      const load = (dateKey: string) =>
        dayLoad(hours, schedule.closedDays, own, dateKey);
      const todayLoad = load(today);
      const next = todayLoad.working
        ? null
        : nextWorkingDay(hours, schedule.closedDays, today);
      return {
        id: employee.id,
        name: employee.name,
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

const RECENT_REVIEWS = 5;

/**
 * What clients said about one employee: the average over every rating and
 * the newest few with their comments. The page opens without it if it
 * cannot be read.
 */
const readEmployeeReviews = async (
  supabase: Awaited<ReturnType<typeof adminScope>>["supabase"],
  workspaceId: string,
  employeeId: string,
) => {
  const [settings, ratings, recent] = await Promise.all([
    readReviewSettings(supabase, workspaceId),
    supabase
      .from("appointment_reviews")
      .select("rating")
      .eq("workspace_id", workspaceId)
      .eq("staff_id", employeeId)
      .limit(5000),
    supabase
      .from("appointment_reviews")
      .select("id, rating, comment, created_at, appointments(client_name)")
      .eq("workspace_id", workspaceId)
      .eq("staff_id", employeeId)
      .order("created_at", { ascending: false })
      .limit(RECENT_REVIEWS),
  ]);
  if (ratings.error || recent.error) {
    console.error(
      "[reviews] read employee",
      ratings.error?.message ?? recent.error?.message,
    );
    return { enabled: settings.enabled, count: 0, average: null, recent: [] };
  }
  const values = (ratings.data ?? []).map((item) => Number(item.rating));
  const today = todayInSalon();
  return {
    enabled: settings.enabled,
    count: values.length,
    average: averageRating(values),
    recent: (
      (recent.data ?? []) as unknown as Array<{
        id: string;
        rating: number;
        comment: string | null;
        created_at: string;
        appointments: { client_name: string | null } | null;
      }>
    ).map((item) => ({
      id: item.id,
      rating: Number(item.rating),
      comment: (item.comment ?? "").trim(),
      clientName: item.appointments?.client_name?.trim() || "Klijent",
      day: shortDayLabel(toDateKey(new Date(item.created_at)), today),
    })),
  };
};

/** One employee's page: who they are, when they work and what they do. */
export const getEmployeeProfile = async (id: string) => {
  const { supabase, workspaceId, remapEmployee } = await adminScope();
  const employeeId = remapEmployee(id);
  const [employee, hours, links, services, salonHours, staffCount, reviews] =
    await Promise.all([
      supabase
        .from("employees")
        .select("id, name, about_bio, photo_path")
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
        .order("sort_order")
        .order("created_at"),
      supabase
        .from("salon_hours")
        .select("day, enabled, start_time, end_time, break_start, break_end")
        .eq("workspace_id", workspaceId),
      supabase
        .from("employees")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", workspaceId),
      readEmployeeReviews(supabase, workspaceId, employeeId),
    ]);
  if (employee.error) throw new Error(employee.error.message);
  if (!employee.data) return null;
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
    serviceNames: all
      .filter((item) => done.has(item.id as string))
      .map((item) => item.name as string),
    serviceCount: all.length,
    /** The last employee cannot be deleted. */
    onlyEmployee: (staffCount.count ?? 0) <= 1,
    reviews,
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
  if (error) return { ok: false as const, error: error.message };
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
    return { ok: false as const, error: error?.message ?? "Neuspelo dodavanje." };
  }

  // A new employee starts with the salon's hours (the salon's pause holds for
  // everyone anyway, so it is not copied).
  const salonHours = await readSalonHours(workspaceId).catch(() => INITIAL_HOURS);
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
    return { ok: false as const, error: hoursError.message };
  }

  const { data: services, error: servicesError } = await supabase
    .from("services")
    .select("id")
    .eq("workspace_id", workspaceId);

  if (servicesError) {
    return { ok: false as const, error: servicesError.message };
  }

  if ((services ?? []).length > 0) {
    const { error: linkError } = await supabase.from("employee_services").insert(
      (services ?? []).map((item) => ({
        employee_id: data.id,
        service_id: item.id,
      })),
    );
    if (linkError) return { ok: false as const, error: linkError.message };
  }

  return { ok: true as const, id: data.id as string };
};

export const deleteEmployee = async (id: string) => {
  const { supabase, workspaceId, remapEmployee } = await adminWriteScope();
  const employeeId = remapEmployee(id);
  const { count, error: countError } = await supabase
    .from("employees")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", workspaceId);

  if (countError) return { ok: false as const, error: countError.message };
  if ((count ?? 0) <= 1) {
    return { ok: false as const, error: "Mora ostati bar jedan zaposleni." };
  }

  const { error } = await supabase
    .from("employees")
    .delete()
    .eq("id", employeeId)
    .eq("workspace_id", workspaceId);
  if (error) return { ok: false as const, error: error.message };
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
    .maybeSingle();

  if (employeeError) throw new Error(employeeError.message);
  if (!employee) return null;

  const [
    { data: hours, error: hoursError },
    { data: links, error: linksError },
    { data: services, error: servicesError },
    { data: salonHours, error: salonHoursError },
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
      .order("sort_order")
      .order("created_at"),
    supabase
      .from("salon_hours")
      .select("day, enabled, start_time, end_time, break_start, break_end")
      .eq("workspace_id", workspaceId),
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
  const id = remapEmployee(employeeId);
  const { data: employee } = await supabase
    .from("employees")
    .select("id")
    .eq("id", id)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (!employee) return { ok: false as const, error: "Nepoznat zaposleni." };

  const { error } = await supabase.from("employee_hours").upsert(
    hours.map((item) => ({
      employee_id: id,
      ...hoursRowValues(item),
    })),
    { onConflict: "employee_id,day" },
  );

  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const };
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
  const [{ data: employee }, { data: service }] = await Promise.all([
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
  if (!employee || !service) {
    return { ok: false as const, error: "Nepoznat zaposleni ili usluga." };
  }

  if (enabled) {
    const { error } = await supabase
      .from("employee_services")
      .upsert({ employee_id: nextEmployeeId, service_id: nextServiceId });
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  }

  const { error } = await supabase
    .from("employee_services")
    .delete()
    .eq("employee_id", nextEmployeeId)
    .eq("service_id", nextServiceId);

  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const };
};

export type EmployeeHoursData = Awaited<ReturnType<typeof getEmployeeHours>>;
