import {
  type Appointment,
  type AppointmentStatus,
  type BusyInterval,
  type Employee,
  type Service,
  addCalendarDays,
  appointmentDurationMinutes,
  appointmentServiceIds,
  bookableSalonHours,
  clampHoursToSalon,
  combinedDuration,
  employeeCanTake,
  employeesOfferingAll,
  getAvailableSlots,
  hasCapacity,
  hoursForEmployee,
  type HoursRow,
  mapServiceRow,
  SERVICE_SELECT_COLUMNS,
  timeOffFromRows,
  type TimeOffRow,
  toDateTime,
} from "@/lib/booking";
import type { SlotRules } from "@/lib/slot-rules";
import type { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

/** One round trip: employees with their hours, time off and offered services embedded. */
export const STAFF_SCHEDULE_COLUMNS =
  "id, name, photo_path, employee_hours(employee_id, day, enabled, start_time, end_time, break_start, break_end), employee_services(service_id), employee_time_off(start_date, end_date)";

type StaffScheduleRow = {
  id: string;
  name: string;
  photo_path?: string | null;
  employee_hours: Array<HoursRow & { employee_id: string }> | null;
  employee_services: Array<{ service_id: string }> | null;
  employee_time_off: TimeOffRow[] | null;
};

type SalonHoursRow = HoursRow;

/**
 * `timeOffFrom` leaves out time off that ended before that day; pass "" to
 * keep every period (a day in the past is being looked at).
 */
export const mapStaffSchedule = (
  rows: unknown[] | null,
  salonRows: SalonHoursRow[] | null,
  timeOffFrom?: string,
): Employee[] => {
  const salonHours = bookableSalonHours(salonRows ?? []);
  return ((rows ?? []) as StaffScheduleRow[]).map((row) => ({
    id: row.id,
    name: row.name,
    photoPath: row.photo_path ?? null,
    hours: clampHoursToSalon(
      hoursForEmployee(row.employee_hours ?? [], row.id),
      salonHours,
    ),
    serviceIds: (row.employee_services ?? []).map((link) => link.service_id),
    timeOff: timeOffFromRows(row.employee_time_off, timeOffFrom),
  }));
};

/** One salon day: what ends after `from` and starts before `to` touches it. */
export const dayWindow = (dayKey: string) => ({
  from: toDateTime(dayKey, "00:00").toISOString(),
  to: toDateTime(addCalendarDays(dayKey, 1), "00:00").toISOString(),
});

export const loadSchedulingCatalog = async (
  supabase: AdminClient,
  workspaceId: string,
  dayKey?: string,
) => {
  let appointmentQuery = supabase
    .from("appointments")
    .select("id, staff_id, start_time, end_time, status")
    .eq("workspace_id", workspaceId)
    .not("status", "in", "(cancelled,no_show)");
  if (dayKey) {
    const { from, to } = dayWindow(dayKey);
    appointmentQuery = appointmentQuery.gt("end_time", from).lt("start_time", to);
  } else {
    appointmentQuery = appointmentQuery.gte("end_time", new Date().toISOString());
  }
  const [
    { data: staffRows, error: staffError },
    { data: services, error: servicesError },
    { data: appointments, error: appointmentError },
    { data: closedRows, error: closedError },
    { data: salonRows, error: salonError },
  ] = await Promise.all([
    supabase
      .from("employees")
      .select(STAFF_SCHEDULE_COLUMNS)
      .eq("workspace_id", workspaceId)
      .is("archived_at", null)
      .order("created_at"),
    supabase
      .from("services")
      .select(SERVICE_SELECT_COLUMNS)
      .eq("workspace_id", workspaceId)
      .order("sort_order")
      .order("created_at"),
    appointmentQuery,
    supabase
      .from("salon_closed_days")
      .select("closed_date")
      .eq("workspace_id", workspaceId),
    supabase
      .from("salon_hours")
      .select("day, enabled, start_time, end_time, break_start, break_end")
      .eq("workspace_id", workspaceId),
  ]);

  if (staffError) throw new Error(staffError.message);
  if (servicesError) throw new Error(servicesError.message);
  if (appointmentError) throw new Error(appointmentError.message);
  if (closedError) throw new Error(closedError.message);
  if (salonError) throw new Error(salonError.message);

  return {
    // Every period: the salon also places appointments on days that passed.
    employees: mapStaffSchedule(
      staffRows,
      salonRows as SalonHoursRow[] | null,
      "",
    ),
    // Archived ones too: an appointment booked before that can still be moved.
    services: (services ?? []).map((item) =>
      mapServiceRow(item as Parameters<typeof mapServiceRow>[0]),
    ),
    appointments: (appointments ?? []).map((item) => ({
      id: item.id as string,
      staffId: (item.staff_id as string | null) ?? null,
      startTime: item.start_time as string,
      endTime: item.end_time as string,
      status: item.status as AppointmentStatus,
    })),
    closedDays: (closedRows ?? [])
      .map((item) => String(item.closed_date).slice(0, 10))
      .sort(),
  };
};

export type SchedulingCatalog = Awaited<ReturnType<typeof loadSchedulingCatalog>>;

/**
 * Everything booked but the appointment being moved. For a client's request
 * for another time that is also the appointment it would move.
 */
export const busyExcept = (
  catalog: SchedulingCatalog,
  appointmentId: string,
  changeOf?: string,
): BusyInterval[] =>
  catalog.appointments
    .filter((item) => item.id !== appointmentId && item.id !== changeOf)
    .map(({ staffId, startTime, endTime, status }) => ({
      staffId,
      startTime,
      endTime,
      status,
    }));

const selectedServices = (appointment: Appointment, catalog: SchedulingCatalog) =>
  appointmentServiceIds(appointment)
    .map((id) => catalog.services.find((item) => item.id === id))
    .filter((item): item is Service => Boolean(item));

export const appointmentDuration = (
  appointment: Appointment,
  catalog: SchedulingCatalog,
) => {
  const stored = appointmentDurationMinutes(
    appointment.startTime,
    appointment.endTime,
  );
  return stored > 0
    ? stored
    : combinedDuration(selectedServices(appointment, catalog));
};

/**
 * Free start times for moving an appointment; `minutes` replaces its length,
 * and `rules` are the salon's own for what a client is offered.
 */
export const slotsForAppointment = (
  appointment: Appointment,
  dateKey: string,
  catalog: SchedulingCatalog,
  options: { minutes?: number; rules?: SlotRules } = {},
) => {
  const primary = selectedServices(appointment, catalog)[0];
  if (!primary) return [] as string[];
  return getAvailableSlots({
    service: {
      ...primary,
      duration: options.minutes ?? appointmentDuration(appointment, catalog),
    },
    date: dateKey,
    employees: catalog.employees,
    appointments: busyExcept(catalog, appointment.id),
    staffId: appointment.staffId,
    closedDays: catalog.closedDays,
    requiredServiceIds: appointmentServiceIds(appointment),
    services: catalog.services.filter((item) => !item.archived),
    rules: options.rules,
  });
};

/**
 * Why an appointment cannot simply sit at start–end: nobody who could take it
 * works then ("off_hours"), or everyone who could is booked ("busy"). Null
 * when it fits. Any start time counts, not only the half hours offered to
 * clients.
 */
export const placementProblem = (
  appointment: Appointment,
  catalog: SchedulingCatalog,
  dateKey: string,
  start: Date,
  end: Date,
): "off_hours" | "busy" | null => {
  const offering = employeesOfferingAll(
    catalog.employees,
    appointmentServiceIds(appointment),
  );
  const pool = appointment.staffId
    ? offering.filter((item) => item.id === appointment.staffId)
    : offering;
  if (!pool.some((item) => employeeCanTake(item, dateKey, start, end))) {
    return "off_hours";
  }
  return hasCapacity({
    employees: offering,
    appointments: busyExcept(
      catalog,
      appointment.id,
      appointment.change?.appointmentId,
    ),
    staffId: appointment.staffId,
    date: dateKey,
    start,
    end,
  })
    ? null
    : "busy";
};

export const candidateIdsFor = (
  employees: Employee[],
  dateKey: string,
  start: Date,
  end: Date,
) =>
  employees
    .filter((employee) => employeeCanTake(employee, dateKey, start, end))
    .map((employee) => employee.id);

export const offeringCandidateIds = (
  appointment: Appointment,
  catalog: SchedulingCatalog,
  dateKey: string,
  start: Date,
  end: Date,
) =>
  candidateIdsFor(
    employeesOfferingAll(catalog.employees, appointmentServiceIds(appointment)),
    dateKey,
    start,
    end,
  );

/**
 * Moves an appointment under the same DB lock as new bookings: a confirmed
 * one, or with `pending` a reservation that still waits and goes on waiting.
 */
export const moveAppointment = async (
  supabase: AdminClient,
  input: {
    id: string;
    workspaceId: string;
    start: Date;
    end: Date;
    candidateIds: string[];
    clientRequest: boolean;
    pending?: boolean;
  },
) => {
  const { data, error } = await supabase.rpc("reschedule_appointment", {
    p_id: input.id,
    p_workspace_id: input.workspaceId,
    p_start: input.start.toISOString(),
    p_end: input.end.toISOString(),
    p_candidate_ids: input.candidateIds,
    p_client_request: input.clientRequest,
    p_from_status: input.pending ? "pending" : "confirmed",
  });
  if (error) {
    const text = `${error.message} ${error.details ?? ""}`;
    if (
      error.code === "P0001" ||
      error.code === "23505" ||
      text.includes("slot_taken")
    ) {
      return "slot_taken" as const;
    }
    throw new Error(error.message);
  }
  return data === true ? ("moved" as const) : ("not_confirmed" as const);
};
