import "server-only";

import {
  type Appointment,
  type BusinessHours,
  type TimeOff,
  addCalendarDays,
  todayInSalon,
  toDateTime,
} from "@/lib/booking";
import {
  APPOINTMENT_WITH_SERVICES_COLUMNS,
  mapAppointmentWithServices,
} from "@/lib/appointments-data";
import {
  getEmployees,
  getServices,
  readStaffSchedule,
} from "@/lib/admin/catalog";
import { clientPhoneKey } from "@/lib/booking-rules";
import { readEmployeeReviews } from "@/lib/employee-reviews";
import { fetchSiteAppearanceByWorkspace } from "@/lib/site-appearance";
import {
  colleagueBlocks,
  ownAppointmentForStaff,
  seesTeam,
} from "@/lib/staff-access";
import type { StaffScope } from "@/lib/staff/scope";
import { fetchAllPages } from "@/lib/supabase/paginate";

/** How far ahead the page holds appointments; yesterday is kept for no-shows. */
const DAYS_AHEAD = 60;

const asNumber = (value: unknown) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const money = (rsd: number, eur: number) => {
  const parts = [
    rsd ? `${Math.round(rsd).toLocaleString("sr-Latn-RS")} RSD` : "",
    eur ? `${Math.round(eur).toLocaleString("sr-Latn-RS")} €` : "",
  ].filter(Boolean);
  return parts.join(" + ") || "0 RSD";
};

/**
 * This month so far for one employee, from the same figures the owner's
 * statistics use. The earnings are read only when the salon lets the
 * employee see them.
 */
const readMonth = async (scope: StaffScope, today: string) => {
  const { data, error } = await scope.supabase.rpc("workspace_week_stats", {
    p_workspace_id: scope.workspaceId,
    p_from: `${today.slice(0, 8)}01`,
    p_to: today,
    p_staff_id: scope.employeeId,
    p_weekly: false,
  });
  if (error) {
    console.error("[tim] month", error.message);
    return null;
  }
  const payload = (data ?? {}) as {
    days?: Array<{ reservations?: unknown }>;
    services?: Array<{ rsd?: unknown; eur?: unknown; no_show?: unknown }>;
  };
  const services = payload.services ?? [];
  return {
    reservations: (payload.days ?? []).reduce(
      (sum, day) => sum + asNumber(day.reservations),
      0,
    ),
    noShow: services.reduce((sum, item) => sum + asNumber(item.no_show), 0),
    earningsLabel: scope.permissions.ownEarnings
      ? money(
          services.reduce((sum, item) => sum + asNumber(item.rsd), 0),
          services.reduce((sum, item) => sum + asNumber(item.eur), 0),
        )
      : null,
  };
};

/**
 * The salon's notes about the clients of these appointments, by appointment.
 * An empty text means the client has no note yet; an appointment that is
 * missing has no phone to keep one under, or its note could not be read, so
 * the page does not offer to write over it.
 */
const readClientNotes = async (scope: StaffScope, own: Appointment[]) => {
  const keyOf = new Map(
    own
      .map((item) => [item.id, clientPhoneKey(item.phone)] as const)
      .filter(([, key]) => key),
  );
  const keys = [...new Set(keyOf.values())].slice(0, 500);
  if (keys.length === 0) return {};
  const { data, error } = await scope.supabase
    .from("client_notes")
    .select("phone_key, note")
    .eq("workspace_id", scope.workspaceId)
    .in("phone_key", keys);
  if (error) {
    console.error("[tim] notes", error.message);
    return {};
  }
  const noteOf = new Map(keys.map((key) => [key, ""]));
  for (const row of data ?? []) {
    noteOf.set(row.phone_key as string, String(row.note ?? "").trim());
  }
  const result: Record<string, string> = {};
  for (const [id, key] of keyOf) {
    const note = noteOf.get(key);
    if (note !== undefined) result[id] = note;
  }
  return result;
};

/**
 * Everything the employee's page shows, already cut down to what the salon
 * allows: nothing the page may not show leaves the server.
 */
export const loadStaffHome = async (scope: StaffScope) => {
  const { supabase, workspaceId, employeeId, permissions } = scope;
  const today = todayInSalon();
  const fromIso = toDateTime(addCalendarDays(today, -1), "00:00").toISOString();
  const toIso = toDateTime(
    addCalendarDays(today, DAYS_AHEAD),
    "00:00",
  ).toISOString();
  const wholeTeam = permissions.teamCalendar !== "none";

  const [employees, services, schedule, links, rows, appearance, month, reviews] =
    await Promise.all([
      getEmployees(workspaceId),
      getServices(workspaceId),
      readStaffSchedule(workspaceId),
      supabase
        .from("employee_services")
        .select("service_id")
        .eq("employee_id", employeeId),
      fetchAllPages((from, to) => {
        let query = supabase
          .from("appointments")
          .select(APPOINTMENT_WITH_SERVICES_COLUMNS)
          .eq("workspace_id", workspaceId)
          .in("status", ["confirmed", "completed"])
          .gte("start_time", fromIso)
          .lt("start_time", toIso)
          .order("start_time", { ascending: true })
          .order("id");
        // Colleagues' rows are read only when the salon shows them at all.
        if (!wholeTeam) query = query.eq("staff_id", employeeId);
        return query.range(from, to);
      }),
      fetchSiteAppearanceByWorkspace(workspaceId),
      readMonth(scope, today),
      permissions.ownReviews
        ? readEmployeeReviews(supabase, workspaceId, employeeId)
        : null,
    ]);
  if (links.error) throw new Error(links.error.message);

  const all = (
    rows as Parameters<typeof mapAppointmentWithServices>[0][]
  ).map(mapAppointmentWithServices);
  const ownRaw = all.filter((item) => item.staffId === employeeId);

  const hoursByEmployee: Record<string, BusinessHours[]> = {};
  for (const [id, hours] of Object.entries(schedule.hoursByEmployee)) {
    if (id === employeeId || permissions.teamHours) hoursByEmployee[id] = hours;
  }
  // Colleagues' time off goes with their hours: shown only when those are.
  const timeOffByEmployee: Record<string, TimeOff[]> = {};
  for (const [id, timeOff] of Object.entries(schedule.timeOffByEmployee ?? {})) {
    if (id === employeeId || permissions.teamHours) {
      timeOffByEmployee[id] = timeOff;
    }
  }

  return {
    salonName: appearance.salonName.trim() || "Salon",
    employee: { id: employeeId, name: scope.employeeName },
    permissions,
    today,
    services,
    ownServiceIds: (links.data ?? []).map((item) => item.service_id as string),
    appointments: ownRaw.map((item) =>
      ownAppointmentForStaff(item, permissions),
    ),
    clientNotes: permissions.clientNote
      ? await readClientNotes(scope, ownRaw)
      : {},
    /** Colleagues, in the salon's order; empty when nothing of theirs is shown. */
    team: seesTeam(permissions)
      ? employees
          .filter((item) => item.id !== employeeId)
          .map((item) => ({ id: item.id, name: item.name }))
      : [],
    teamBlocks: colleagueBlocks(all, employeeId, permissions.teamCalendar),
    schedule: { ...schedule, hoursByEmployee, timeOffByEmployee },
    month,
    reviews:
      reviews && (reviews.enabled || reviews.count > 0)
        ? {
            count: reviews.count,
            average: reviews.average,
            // The client's name stays with the owner.
            recent: reviews.recent.map(({ id, rating, comment, day }) => ({
              id,
              rating,
              comment,
              day,
            })),
          }
        : null,
  };
};

export type StaffHome = Awaited<ReturnType<typeof loadStaffHome>>;
