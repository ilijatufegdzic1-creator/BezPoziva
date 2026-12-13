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
  hoursForEmployee,
  mapServiceRow,
  SERVICE_SELECT_COLUMNS,
  serviceIdsByEmployee,
  toDateTime,
} from "@/lib/booking";
import type { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

export const loadSchedulingCatalog = async (
  supabase: AdminClient,
  workspaceId: string,
  dayKey?: string,
) => {
  const { data: employees, error: employeeError } = await supabase
    .from("employees")
    .select("id, name")
    .eq("workspace_id", workspaceId)
    .order("created_at");
  if (employeeError) throw new Error(employeeError.message);
  const employeeIds = (employees ?? []).map((item) => item.id as string);
  let appointmentQuery = supabase
    .from("appointments")
    .select("id, staff_id, start_time, end_time, status")
    .eq("workspace_id", workspaceId)
    .not("status", "in", "(cancelled,no_show)");
  if (dayKey) {
    const start = toDateTime(dayKey, "00:00").toISOString();
    const end = toDateTime(addCalendarDays(dayKey, 1), "00:00").toISOString();
    appointmentQuery = appointmentQuery.gt("end_time", start).lt("start_time", end);
  } else {
    appointmentQuery = appointmentQuery.gte("end_time", new Date().toISOString());
  }
  const [
    hoursResult,
    linksResult,
    { data: services, error: servicesError },
    { data: appointments, error: appointmentError },
    { data: closedRows, error: closedError },
    { data: salonRows, error: salonError },
  ] = await Promise.all([
    employeeIds.length === 0
      ? Promise.resolve({ data: [], error: null })
      : supabase
          .from("employee_hours")
          .select("employee_id, day, enabled, start_time, end_time")
          .in("employee_id", employeeIds),
    employeeIds.length === 0
      ? Promise.resolve({ data: [], error: null })
      : supabase
          .from("employee_services")
          .select("employee_id, service_id")
          .in("employee_id", employeeIds),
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
      .select("day, enabled, start_time, end_time")
      .eq("workspace_id", workspaceId),
  ]);

  if (hoursResult.error) throw new Error(hoursResult.error.message);
  if (linksResult.error) throw new Error(linksResult.error.message);
  if (servicesError) throw new Error(servicesError.message);
  if (appointmentError) throw new Error(appointmentError.message);
  if (closedError) throw new Error(closedError.message);
  if (salonError) throw new Error(salonError.message);

  const serviceMap = serviceIdsByEmployee(
    (linksResult.data ?? []) as Array<{ employee_id: string; service_id: string }>,
  );
  const salonHours = bookableSalonHours(salonRows ?? []);

  return {
    employees: (employees ?? []).map((item) => ({
      id: item.id as string,
      name: item.name as string,
      hours: clampHoursToSalon(
        hoursForEmployee(hoursResult.data ?? [], item.id as string),
        salonHours,
      ),
      serviceIds: serviceMap.get(item.id as string) ?? [],
    })) satisfies Employee[],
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

export const busyExcept = (
  catalog: SchedulingCatalog,
  appointmentId: string,
): BusyInterval[] =>
  catalog.appointments
    .filter((item) => item.id !== appointmentId)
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

export const slotsForAppointment = (
  appointment: Appointment,
  dateKey: string,
  catalog: SchedulingCatalog,
) => {
  const primary = selectedServices(appointment, catalog)[0];
  if (!primary) return [] as string[];
  return getAvailableSlots({
    service: { ...primary, duration: appointmentDuration(appointment, catalog) },
    date: dateKey,
    employees: catalog.employees,
    appointments: busyExcept(catalog, appointment.id),
    staffId: appointment.staffId,
    closedDays: catalog.closedDays,
    requiredServiceIds: appointmentServiceIds(appointment),
  });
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

/** Moves a confirmed appointment under the same DB lock as new bookings. */
export const moveAppointment = async (
  supabase: AdminClient,
  input: {
    id: string;
    workspaceId: string;
    start: Date;
    end: Date;
    candidateIds: string[];
    clientRequest: boolean;
  },
) => {
  const { data, error } = await supabase.rpc("reschedule_appointment", {
    p_id: input.id,
    p_workspace_id: input.workspaceId,
    p_start: input.start.toISOString(),
    p_end: input.end.toISOString(),
    p_candidate_ids: input.candidateIds,
    p_client_request: input.clientRequest,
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
