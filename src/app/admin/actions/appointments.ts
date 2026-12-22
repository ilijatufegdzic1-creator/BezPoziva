"use server";

import {
  type AppointmentStatus,
  addCalendarDays,
  earliestCalendarMonthStart,
  employeeCanTake,
  hasCapacity,
  normalizeDateKey,
  todayInSalon,
  toDateKey,
  toDateTime,
} from "@/lib/booking";
import {
  APPOINTMENT_WITH_SERVICES_COLUMNS,
  mapAppointmentWithServices,
} from "@/lib/appointments-data";
import {
  appointmentForReschedule,
  createSalonAppointment,
  DURATION_ERROR,
  isValidDuration,
  loadRescheduleDay,
  moveSalonAppointment,
  setAppointmentStatus,
  type NewAppointmentInput as SalonAppointmentInput,
  type RescheduleOptions as MoveOptions,
} from "@/lib/appointments-write";
import {
  adminScope,
  adminWriteScope,
  resolveAppointmentId,
} from "@/lib/admin/scope";
import {
  getEmployees,
  getServices,
  readStaffSchedule,
} from "@/lib/admin/catalog";
import {
  type CalendarRange,
  openingCalendarRange,
} from "@/lib/calendar-range";
import { expireUnconfirmedAppointments } from "@/lib/expire-pending";
import { reportError } from "@/lib/report-error";
import {
  busyExcept,
  candidateIdsFor,
  loadSchedulingCatalog,
  moveAppointment,
} from "@/lib/scheduling";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllPages } from "@/lib/supabase/paginate";
import { readBookingAutomation } from "@/lib/booking-automation";
import { assignAppointmentStaff } from "@/lib/staff-choice";
import {
  NOT_PENDING_ERROR,
  confirmPendingAppointment,
  rejectPendingAppointment,
} from "@/lib/confirm-appointment";

const getAppointmentsByStatus = async (
  workspaceId: string,
  status: AppointmentStatus,
  fromIso?: string,
) => {
  const supabase = createAdminClient();
  let query = supabase
    .from("appointments")
    .select(APPOINTMENT_WITH_SERVICES_COLUMNS)
    .eq("workspace_id", workspaceId)
    .eq("status", status)
    .order("start_time", { ascending: true });
  if (fromIso) query = query.gte("start_time", fromIso);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (
    (data ?? []) as Parameters<typeof mapAppointmentWithServices>[0][]
  ).map(mapAppointmentWithServices);
};

const getCalendarAppointments = async (
  workspaceId: string,
  range: CalendarRange,
  staffId?: string,
) => {
  const supabase = createAdminClient();
  const fromIso = toDateTime(range.from, "00:00").toISOString();
  const untilIso = toDateTime(
    addCalendarDays(range.to, 1),
    "00:00",
  ).toISOString();
  const rows = await fetchAllPages((from, to) => {
    let query = supabase
      .from("appointments")
      .select(APPOINTMENT_WITH_SERVICES_COLUMNS)
      .eq("workspace_id", workspaceId)
      .in("status", ["confirmed", "completed"])
      .gte("start_time", fromIso)
      .lt("start_time", untilIso)
      .order("start_time", { ascending: true })
      .order("id");
    if (staffId) query = query.eq("staff_id", staffId);
    return query.range(from, to);
  });
  return (
    rows as Parameters<typeof mapAppointmentWithServices>[0][]
  ).map(mapAppointmentWithServices);
};

/**
 * Confirmed appointments nobody is assigned to, from the start of today on:
 * a salon that confirms at once and picks the employee itself has these.
 * Today's earlier ones stay listed, since an employee can be picked after the
 * start too.
 */
const getUnassignedAppointments = async (workspaceId: string) => {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("appointments")
    .select(APPOINTMENT_WITH_SERVICES_COLUMNS)
    .eq("workspace_id", workspaceId)
    .in("status", ["confirmed", "completed"])
    .is("staff_id", null)
    .gte("start_time", toDateTime(todayInSalon(), "00:00").toISOString())
    .order("start_time", { ascending: true });
  if (error) throw new Error(error.message);
  return (
    (data ?? []) as Parameters<typeof mapAppointmentWithServices>[0][]
  ).map(mapAppointmentWithServices);
};

/**
 * What still needs the owner: reservations waiting for an answer, and
 * confirmed ones ahead that have no employee yet.
 */
const getPendingCount = async (workspaceId: string) => {
  const supabase = createAdminClient();
  const [pending, unassigned] = await Promise.all([
    supabase
      .from("appointments")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .eq("status", "pending"),
    supabase
      .from("appointments")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .eq("status", "confirmed")
      .is("staff_id", null)
      .gt("start_time", new Date().toISOString()),
  ]);
  if (pending.error) throw new Error(pending.error.message);
  if (unassigned.error) throw new Error(unassigned.error.message);
  return (pending.count ?? 0) + (unassigned.count ?? 0);
};

export const getAdminNavPendingCount = async () => {
  try {
    const { workspaceId } = await adminScope();
    return await getPendingCount(workspaceId);
  } catch (error) {
    reportError("[admin nav] waiting count", error);
    return 0;
  }
};
/** Which employee does which service, for the new-appointment form. */
const getEmployeeServiceLinks = async (workspaceId: string) => {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("employees")
    .select("id, employee_services(service_id)")
    .eq("workspace_id", workspaceId);
  if (error) throw new Error(error.message);
  return (
    (data ?? []) as Array<{
      id: string;
      employee_services: Array<{ service_id: string }> | null;
    }>
  ).flatMap((row) =>
    (row.employee_services ?? []).map((link) => ({
      employeeId: row.id,
      serviceId: link.service_id,
    })),
  );
};

export const getReservationsCalendar = async () => {
  const { workspaceId } = await adminScope();
  const range = openingCalendarRange(todayInSalon());
  const [employees, services, appointments, schedule, employeeServices] =
    await Promise.all([
      // Days that passed name who worked then and what was done.
      getEmployees(workspaceId, { withArchived: true }),
      getServices(workspaceId, { withArchived: true }),
      getCalendarAppointments(workspaceId, range),
      readStaffSchedule(workspaceId),
      getEmployeeServiceLinks(workspaceId),
    ]);

  return {
    employees,
    services,
    appointments,
    /** The days those appointments cover; see useCalendarAppointments. */
    range,
    schedule,
    employeeServices,
  };
};

/**
 * Only the appointments of the calendar, for the days asked for. The pages
 * call this after a change and when other days are opened: employees,
 * services and working hours stay as loaded, so one query replaces the five
 * of a full reload.
 */
export const getCalendarAppointmentsOnly = async (
  range: CalendarRange,
  employeeId?: string,
) => {
  const { workspaceId, remapEmployee } = await adminScope();
  const from = normalizeDateKey(range?.from);
  const to = normalizeDateKey(range?.to);
  if (!from || !to || to < from) throw new Error("Nepoznat period.");
  const earliest = earliestCalendarMonthStart();
  return getCalendarAppointments(
    workspaceId,
    { from: from < earliest ? earliest : from, to },
    employeeId ? remapEmployee(employeeId) : undefined,
  );
};

export const getPendingReservations = async () => {
  const { supabase, workspaceId } = await adminScope();
  const [
    employees,
    services,
    appointments,
    unassigned,
    employeeServices,
    automation,
  ] = await Promise.all([
    getEmployees(workspaceId),
    getServices(workspaceId, { withArchived: true }),
    getAppointmentsByStatus(workspaceId, "pending"),
    getUnassignedAppointments(workspaceId),
    getEmployeeServiceLinks(workspaceId),
    readBookingAutomation(supabase, workspaceId),
  ]);
  return {
    employees,
    services,
    appointments,
    /** Confirmed, but still without an employee. */
    unassigned,
    employeeServices,
    automation,
  };
};

/**
 * Only the requests still waiting and the confirmed ones without an
 * employee; see getCalendarAppointmentsOnly.
 */
export const getPendingAppointmentsOnly = async () => {
  const { workspaceId } = await adminScope();
  const [appointments, unassigned] = await Promise.all([
    getAppointmentsByStatus(workspaceId, "pending"),
    getUnassignedAppointments(workspaceId),
  ]);
  return { appointments, unassigned };
};
export const getEmployeeAppointments = async (employeeId: string) => {
  const { workspaceId, remapEmployee } = await adminScope();
  const id = remapEmployee(employeeId);
  const range = openingCalendarRange(todayInSalon());
  const [employees, services, appointments, schedule, employeeServices] =
    await Promise.all([
      // Days that passed name who worked then and what was done.
      getEmployees(workspaceId, { withArchived: true }),
      getServices(workspaceId, { withArchived: true }),
      getCalendarAppointments(workspaceId, range, id),
      readStaffSchedule(workspaceId),
      getEmployeeServiceLinks(workspaceId),
    ]);
  const employee = employees.find((item) => item.id === id);
  if (!employee) return null;

  return {
    employee: { id: employee.id, name: employee.name },
    employees,
    services,
    appointments,
    range,
    schedule,
    employeeServices,
  };
};
export type ReservationsCalendarData = Awaited<
  ReturnType<typeof getReservationsCalendar>
>;
export type PendingReservationsData = Awaited<
  ReturnType<typeof getPendingReservations>
>;
export type EmployeeAppointmentsData = Awaited<
  ReturnType<typeof getEmployeeAppointments>
>;

export const updateAppointmentStatus = async (
  id: string,
  status: AppointmentStatus,
) => {
  const scope = await adminWriteScope({ publicData: false });
  const appointmentId = await resolveAppointmentId(scope, id);
  if (status === "cancelled") {
    // A request that still waits is turned down, and the client is told so.
    // Anything else is an appointment being cancelled, below.
    const rejected = await rejectPendingAppointment(
      scope.supabase,
      scope.workspaceId,
      appointmentId,
      // A guest's sandbox holds copies of demo bookings; nobody is emailed.
      { sendEmail: scope.isOwner },
    );
    if (rejected.ok) return rejected;
    if (rejected.error !== NOT_PENDING_ERROR) return rejected;
  }
  return setAppointmentStatus(
    scope.supabase,
    scope.workspaceId,
    appointmentId,
    status,
    { sendEmail: scope.isOwner },
  );
};

/** Optional changes made together with a move, from the reschedule dialog. */
export type RescheduleOptions = MoveOptions;

/**
 * What the reschedule dialog shows for one day: the people who could take the
 * appointment, their working hours, and everything else booked with them.
 */
export const getRescheduleDay = async (appointmentId: string, date: string) => {
  const scope = await adminScope();
  const id = await resolveAppointmentId(scope, appointmentId);
  return loadRescheduleDay(scope.supabase, scope.workspaceId, id, date);
};
export type RescheduleDayResult = Awaited<ReturnType<typeof getRescheduleDay>>;

/**
 * Moves an appointment to a new date and time, optionally with a new length.
 * Any five-minute start is accepted as long as it fits, and with `force`
 * even onto another appointment or outside working hours. A reservation
 * still waiting for confirmation can be moved too; it stays pending.
 */
export const rescheduleAppointment = async (
  appointmentId: string,
  date: string,
  slot: string,
  options: RescheduleOptions = {},
) => {
  const scope = await adminWriteScope({ publicData: false });
  const id = await resolveAppointmentId(scope, appointmentId);
  return moveSalonAppointment(
    scope.supabase,
    scope.workspaceId,
    id,
    date,
    slot,
    options,
    // A guest's sandbox holds copies of demo bookings; nobody is emailed.
    { sendEmail: scope.isOwner },
  );
};

export const updateAppointmentDuration = async (
  appointmentId: string,
  minutes: number,
) => {
  if (!isValidDuration(minutes)) {
    return { ok: false as const, error: DURATION_ERROR };
  }
  const scope = await adminWriteScope({ publicData: false });
  const { supabase, workspaceId } = scope;
  const nextAppointmentId = await resolveAppointmentId(scope, appointmentId);
  const loaded = await appointmentForReschedule(
    supabase,
    workspaceId,
    nextAppointmentId,
  );
  if (!loaded.ok) return loaded;
  const appointment = loaded.appointment;
  const start = new Date(appointment.startTime);
  if (Number.isNaN(start.getTime())) {
    return { ok: false as const, error: "Termin nije pronađen." };
  }
  await expireUnconfirmedAppointments(workspaceId, supabase);
  const catalog = await loadSchedulingCatalog(
    supabase,
    workspaceId,
    toDateKey(start),
  );
  const end = new Date(start.getTime() + minutes * 60 * 1000);
  const dateKey = toDateKey(start);
  const busy = busyExcept(catalog, appointment.id);

  const staff = appointment.staffId
    ? catalog.employees.find((item) => item.id === appointment.staffId)
    : undefined;
  if (appointment.staffId) {
    if (!staff || !employeeCanTake(staff, dateKey, start, end)) {
      return { ok: false as const, error: "Van radnog vremena." };
    }
  } else if (
    !catalog.employees.some((item) => employeeCanTake(item, dateKey, start, end))
  ) {
    return { ok: false as const, error: "Van radnog vremena." };
  }

  if (
    !hasCapacity({
      employees: catalog.employees,
      appointments: busy,
      staffId: appointment.staffId,
      date: dateKey,
      start,
      end,
    })
  ) {
    return { ok: false as const, error: "Termin se preklapa sa drugim." };
  }

  const outcome = await moveAppointment(supabase, {
    id: nextAppointmentId,
    workspaceId,
    start,
    end,
    candidateIds: candidateIdsFor(catalog.employees, dateKey, start, end),
    clientRequest: false,
  });
  if (outcome === "slot_taken") {
    return { ok: false as const, error: "Termin se preklapa sa drugim." };
  }
  if (outcome === "not_confirmed") {
    return { ok: false as const, error: "Samo potvrđen termin može da se menja." };
  }
  return { ok: true as const };
};
/**
 * Confirms a waiting reservation. When it overlaps another appointment of the
 * same employee the answer carries `conflict`, and the caller may confirm it
 * anyway with `allowOverlap`.
 */
export const confirmReservation = async (
  id: string,
  staffId?: string,
  options: { allowOverlap?: boolean } = {},
) => {
  const scope = await adminWriteScope({ publicData: false });
  const { supabase, workspaceId, isOwner, remapEmployee } = scope;
  const appointmentId = await resolveAppointmentId(scope, id);
  return confirmPendingAppointment(supabase, workspaceId, appointmentId, {
    staffId: remapEmployee(staffId?.trim() ?? ""),
    allowOverlap: options.allowOverlap,
    // A guest's sandbox holds copies of demo bookings; nobody is emailed.
    sendEmail: isOwner,
  });
};

/**
 * Gives a confirmed appointment that has no employee to one: a salon that
 * confirms at once and picks the employee itself. An overlap with another
 * appointment of that employee answers with `conflict`, and the caller may
 * assign anyway with `allowOverlap`.
 */
export const assignReservationStaff = async (
  id: string,
  staffId: string,
  options: { allowOverlap?: boolean } = {},
) => {
  const scope = await adminWriteScope({ publicData: false });
  const { supabase, workspaceId, remapEmployee } = scope;
  const appointmentId = await resolveAppointmentId(scope, id);
  return assignAppointmentStaff(
    supabase,
    workspaceId,
    appointmentId,
    remapEmployee(staffId.trim()),
    { allowOverlap: options.allowOverlap },
  );
};

export type NewAppointmentInput = SalonAppointmentInput;

/**
 * An appointment the salon writes in itself (a walk-in, a phone call): it is
 * confirmed at once. Only the name is required. Today's earlier hours are
 * allowed, so a client already in the chair can be recorded too.
 */
export const createAdminAppointment = async (input: NewAppointmentInput) => {
  const { supabase, workspaceId, isOwner, remapEmployee, remapService } =
    await adminWriteScope({ publicData: false });
  return createSalonAppointment(
    supabase,
    workspaceId,
    {
      ...input,
      staffId: remapEmployee(input.staffId.trim()),
      serviceIds: input.serviceIds.map((id) => remapService(id.trim())),
    },
    // A guest's sandbox holds copies of demo bookings; nobody is emailed.
    { sendEmail: isOwner },
  );
};
