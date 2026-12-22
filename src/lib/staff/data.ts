import "server-only";

import {
  type Appointment,
  type BusinessHours,
  type TimeOff,
  addCalendarDays,
  normalizeDateKey,
  todayInSalon,
  toDateTime,
  weekStartMonday,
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
import { reportError } from "@/lib/report-error";
import { fetchSiteAppearanceByWorkspace } from "@/lib/site-appearance";
import {
  STAFF_DAYS_AHEAD,
  STAFF_DAYS_BACK,
  colleagueBlocks,
  handlesRequests,
  ownAppointmentForStaff,
  requestsForStaff,
  seesTeam,
} from "@/lib/staff-access";
import type { StaffScope } from "@/lib/staff/scope";
import { fetchAllPages } from "@/lib/supabase/paginate";

/** The keys travel in the address of the request, which has its limits. */
const NOTE_KEYS_PER_READ = 300;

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
    reportError("[tim] month", error.message);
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
  const keys = [...new Set(keyOf.values())];
  const chunks = Array.from(
    { length: Math.ceil(keys.length / NOTE_KEYS_PER_READ) },
    (_, index) =>
      keys.slice(index * NOTE_KEYS_PER_READ, (index + 1) * NOTE_KEYS_PER_READ),
  );
  const reads = await Promise.all(
    chunks.map((chunk) =>
      scope.supabase
        .from("client_notes")
        .select("phone_key, note")
        .eq("workspace_id", scope.workspaceId)
        .in("phone_key", chunk),
    ),
  );
  const noteOf = new Map(keys.map((key) => [key, ""]));
  for (const { data, error } of reads) {
    if (error) {
      reportError("[tim] notes", error.message);
      return {};
    }
    for (const row of data ?? []) {
      noteOf.set(row.phone_key as string, String(row.note ?? "").trim());
    }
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
 * allows: nothing the page may not show leaves the server. `earlier` is the
 * first day to hold when the employee has gone further back than the page
 * starts with: this week, and always yesterday, kept for no-shows.
 */
export const loadStaffHome = async (scope: StaffScope, earlier?: string) => {
  const { supabase, workspaceId, employeeId, permissions } = scope;
  const today = todayInSalon();
  const yesterday = addCalendarDays(today, -1);
  const monday = weekStartMonday(today);
  const first = monday < yesterday ? monday : yesterday;
  const asked = normalizeDateKey(earlier);
  const oldest = addCalendarDays(today, -STAFF_DAYS_BACK);
  const from =
    !asked || asked > first ? first : asked < oldest ? oldest : asked;
  const fromIso = toDateTime(from, "00:00").toISOString();
  const toIso = toDateTime(
    addCalendarDays(today, STAFF_DAYS_AHEAD),
    "00:00",
  ).toISOString();
  const wholeTeam = permissions.teamCalendar !== "none";

  const [
    employees,
    services,
    schedule,
    links,
    rows,
    appearance,
    month,
    reviews,
    waiting,
  ] = await Promise.all([
      getEmployees(workspaceId),
      getServices(workspaceId, { withArchived: true }),
      readStaffSchedule(workspaceId),
      supabase
        .from("employee_services")
        .select("service_id")
        .eq("employee_id", employeeId),
      fetchAllPages((start, end) => {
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
        return query.range(start, end);
      }),
      fetchSiteAppearanceByWorkspace(workspaceId),
      readMonth(scope, today),
      permissions.ownReviews
        ? readEmployeeReviews(supabase, workspaceId, employeeId)
        : null,
      // Requests that wait for the salon: this employee's, and those asked
      // of nobody. Read only when the salon lets the employee answer them.
      handlesRequests(permissions)
        ? supabase
            .from("appointments")
            .select(APPOINTMENT_WITH_SERVICES_COLUMNS)
            .eq("workspace_id", workspaceId)
            .eq("status", "pending")
            .gt("start_time", new Date().toISOString())
            .or(`staff_id.eq.${employeeId},staff_id.is.null`)
            .order("start_time", { ascending: true })
            .limit(100)
        : null,
    ]);
  if (links.error) throw new Error(links.error.message);
  if (waiting?.error) throw new Error(waiting.error.message);
  const ownServiceIds = (links.data ?? []).map(
    (item) => item.service_id as string,
  );
  const requests = requestsForStaff(
    (
      (waiting?.data ?? []) as unknown as Parameters<
        typeof mapAppointmentWithServices
      >[0][]
    ).map(mapAppointmentWithServices),
    employeeId,
    ownServiceIds,
    permissions,
  );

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
    /** The first day whose appointments are here. */
    from,
    services,
    ownServiceIds,
    /** Waiting requests this employee may answer, the soonest first. */
    requests: requests.map((item) => ownAppointmentForStaff(item, permissions)),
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
