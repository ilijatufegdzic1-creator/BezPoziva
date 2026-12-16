"use server";

import {
  type Appointment,
  type AppointmentStatus,
  addCalendarDays,
  appointmentServiceIds,
  BOOKING_FIELD_LIMITS,
  canMarkNoShow,
  earliestCalendarMonthStartIso,
  employeeCanTake,
  hasCapacity,
  isClosedDay,
  isValidEmail,
  MAX_APPOINTMENT_DURATION,
  MIN_APPOINTMENT_DURATION,
  normalizeDateKey,
  normalizePhone,
  todayInSalon,
  toDateKey,
  toDateTime,
} from "@/lib/booking";
import {
  type ClientLoyalty,
  loyaltyActiveOn,
} from "@/lib/loyalty";
import {
  APPOINTMENT_COLUMNS,
  APPOINTMENT_WITH_SERVICES_COLUMNS,
  mapAppointment,
  mapAppointmentWithServices,
  withAppointmentServices,
} from "@/lib/appointments-data";
import {
  adminScope,
  adminWriteScope,
  resolveAppointmentId,
} from "@/lib/admin/scope";
import {
  fetchClientLoyalty,
  getEmployees,
  getServices,
  readLoyaltySettings,
  readSiteAppearance,
  readStaffSchedule,
} from "@/lib/admin/catalog";
import { expireUnconfirmedAppointments } from "@/lib/expire-pending";
import {
  appointmentDuration,
  busyExcept,
  candidateIdsFor,
  loadSchedulingCatalog,
  moveAppointment,
  offeringCandidateIds,
  placementProblem,
  type SchedulingCatalog,
} from "@/lib/scheduling";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllPages } from "@/lib/supabase/paginate";
import { formatConfirmedGuestEmail, notifyGuestEmail } from "@/lib/notify";
import { createManageToken, manageAppointmentUrl } from "@/lib/manage-token";
import { linkedServiceIds, serviceNamesByIds } from "@/lib/appointment-services";

const employeeIdsOfferingAll = async (
  supabase: ReturnType<typeof createAdminClient>,
  serviceIds: string[],
) => {
  const { data, error } = await supabase
    .from("employee_services")
    .select("employee_id, service_id")
    .in("service_id", serviceIds);
  if (error) throw new Error(error.message);
  const byEmployee = new Map<string, Set<string>>();
  for (const row of data ?? []) {
    const id = row.employee_id as string;
    const set = byEmployee.get(id) ?? new Set<string>();
    set.add(row.service_id as string);
    byEmployee.set(id, set);
  }
  return [...byEmployee.entries()]
    .filter(([, offered]) => serviceIds.every((id) => offered.has(id)))
    .map(([id]) => id);
};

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
  staffId?: string,
) => {
  const supabase = createAdminClient();
  const fromIso = earliestCalendarMonthStartIso();
  const rows = await fetchAllPages((from, to) => {
    let query = supabase
      .from("appointments")
      .select(APPOINTMENT_WITH_SERVICES_COLUMNS)
      .eq("workspace_id", workspaceId)
      .in("status", ["confirmed", "completed"])
      .gte("start_time", fromIso)
      .order("start_time", { ascending: true })
      .order("id");
    if (staffId) query = query.eq("staff_id", staffId);
    return query.range(from, to);
  });
  return (
    rows as Parameters<typeof mapAppointmentWithServices>[0][]
  ).map(mapAppointmentWithServices);
};

const getPendingCount = async (workspaceId: string) => {
  const supabase = createAdminClient();
  const { count, error } = await supabase
    .from("appointments")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", workspaceId)
    .eq("status", "pending");
  if (error) throw new Error(error.message);
  return count ?? 0;
};

export const getAdminNavPendingCount = async () => {
  try {
    const { workspaceId } = await adminScope();
    return await getPendingCount(workspaceId);
  } catch {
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
  const [employees, services, appointments, schedule, employeeServices] =
    await Promise.all([
      getEmployees(workspaceId),
      getServices(workspaceId),
      getCalendarAppointments(workspaceId),
      readStaffSchedule(workspaceId),
      getEmployeeServiceLinks(workspaceId),
    ]);

  return { employees, services, appointments, schedule, employeeServices };
};

export const getPendingReservations = async () => {
  const { supabase, workspaceId } = await adminScope();
  const [employees, services, appointments] = await Promise.all([
    getEmployees(workspaceId),
    getServices(workspaceId),
    getAppointmentsByStatus(workspaceId, "pending"),
  ]);
  const employeeIds = employees.map((item) => item.id);
  const links =
    employeeIds.length === 0
      ? { data: [], error: null }
      : await supabase
          .from("employee_services")
          .select("employee_id, service_id")
          .in("employee_id", employeeIds);

  if (links.error) throw new Error(links.error.message);

  return {
    employees,
    services,
    appointments,
    employeeServices: (links.data ?? []).map((item) => ({
        employeeId: item.employee_id as string,
        serviceId: item.service_id as string,
      })),
  };
};
export const getEmployeeAppointments = async (employeeId: string) => {
  const { workspaceId, remapEmployee } = await adminScope();
  const id = remapEmployee(employeeId);
  const [employees, services, appointments, schedule, employeeServices] =
    await Promise.all([
      getEmployees(workspaceId),
      getServices(workspaceId),
      getCalendarAppointments(workspaceId, id),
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
  const { supabase, workspaceId } = scope;
  const appointmentId = await resolveAppointmentId(scope, id);
  if (status === "no_show") {
    const { data: row, error: loadError } = await supabase
      .from("appointments")
      .select("id, status, start_time")
      .eq("id", appointmentId)
      .eq("workspace_id", workspaceId)
      .maybeSingle();
    if (loadError) return { ok: false as const, error: loadError.message };
    if (
      !row ||
      !canMarkNoShow(row.start_time as string, row.status as AppointmentStatus)
    ) {
      return { ok: false as const, error: "Termin nije pronađen." };
    }
  }
  const statusPatch =
    status === "cancelled"
      ? { status, client_reschedule_requested: false }
      : { status };
  let query = supabase
    .from("appointments")
    .update(statusPatch)
    .eq("id", appointmentId)
    .eq("workspace_id", workspaceId);
  if (status === "no_show") {
    query = query.in("status", ["confirmed", "completed"]);
  }
  const { data, error } = await query.select("id");
  if (error) return { ok: false as const, error: error.message };
  if (!data?.length) {
    return { ok: false as const, error: "Termin nije pronađen." };
  }
  return { ok: true as const };
};

const appointmentForReschedule = async (
  supabase: ReturnType<typeof createAdminClient>,
  workspaceId: string,
  id: string,
  allowPending = false,
) => {
  const { data: row, error } = await supabase
    .from("appointments")
    .select(APPOINTMENT_COLUMNS)
    .eq("id", id)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (error) return { ok: false as const, error: error.message };
  if (!row) return { ok: false as const, error: "Termin nije pronađen." };
  const mapped = mapAppointment(row as Parameters<typeof mapAppointment>[0]);
  const appointments = await withAppointmentServices(supabase, [mapped]);
  const appointment = appointments[0];
  if (!appointment) return { ok: false as const, error: "Termin nije pronađen." };
  const movable =
    appointment.status === "confirmed" ||
    (allowPending && appointment.status === "pending");
  if (!movable) {
    return { ok: false as const, error: "Samo potvrđen termin može da se pomeri." };
  }
  return { ok: true as const, appointment };
};

/** Optional changes made together with a move, from the reschedule dialog. */
export type RescheduleOptions = {
  /** New length in minutes; the current length is kept when left out. */
  minutes?: number;
  /**
   * Move it even where it overlaps another appointment or leaves working
   * hours: the owner saw the warning and chose to.
   */
  force?: boolean;
};

const SAME_START_ERROR =
  "Dva termina kod istog zaposlenog ne mogu da počnu u isto vreme. Pomerite početak za 5 minuta.";

const SLOT_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const DURATION_ERROR = "Unesite trajanje od 15 do 480 minuta, u koracima od 5.";

const isValidDuration = (minutes: number) =>
  Number.isInteger(minutes) &&
  minutes >= MIN_APPOINTMENT_DURATION &&
  minutes <= MAX_APPOINTMENT_DURATION &&
  minutes % 5 === 0;

/**
 * What the reschedule dialog shows for one day: the people who could take the
 * appointment, their working hours, and everything else booked with them.
 */
export const getRescheduleDay = async (appointmentId: string, date: string) => {
  const dateKey = normalizeDateKey(date);
  if (!dateKey) return { ok: false as const, error: "Izaberite datum." };
  const scope = await adminScope();
  const { supabase, workspaceId } = scope;
  const id = await resolveAppointmentId(scope, appointmentId);
  const loaded = await appointmentForReschedule(supabase, workspaceId, id, true);
  if (!loaded.ok) return loaded;
  const { appointment } = loaded;
  const from = toDateTime(dateKey, "00:00").toISOString();
  const to = toDateTime(addCalendarDays(dateKey, 1), "00:00").toISOString();
  try {
    const [employees, schedule, offeringIds, rows] = await Promise.all([
      getEmployees(workspaceId),
      readStaffSchedule(workspaceId),
      employeeIdsOfferingAll(supabase, appointmentServiceIds(appointment)),
      supabase
        .from("appointments")
        .select(APPOINTMENT_WITH_SERVICES_COLUMNS)
        .eq("workspace_id", workspaceId)
        .in("status", ["pending", "confirmed", "completed"])
        .neq("id", id)
        .gt("end_time", from)
        .lt("start_time", to)
        .order("start_time", { ascending: true }),
    ]);
    if (rows.error) throw new Error(rows.error.message);

    const candidates = employees
      .filter((item) =>
        appointment.staffId
          ? item.id === appointment.staffId
          : offeringIds.includes(item.id),
      )
      .map((item) => ({ id: item.id, name: item.name }));
    const candidateIds = new Set(candidates.map((item) => item.id));
    // With one person to choose from, bookings not tied to anyone are theirs
    // in practice, so they are shown in that person's column.
    const only = candidates.length === 1 ? candidates[0].id : null;
    const appointments = (
      (rows.data ?? []) as Parameters<typeof mapAppointmentWithServices>[0][]
    )
      .map(mapAppointmentWithServices)
      .map((item) => (item.staffId || !only ? item : { ...item, staffId: only }))
      .filter((item) => !item.staffId || candidateIds.has(item.staffId));

    return {
      ok: true as const,
      day: {
        employees: candidates,
        // Everyone in the salon, in order: keeps each person the same colour
        // as on the appointments page.
        staffOrder: employees.map((item) => item.id),
        appointments,
        schedule,
      },
    };
  } catch (error) {
    return {
      ok: false as const,
      error: error instanceof Error ? error.message : "Greška pri učitavanju.",
    };
  }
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
  const dateKey = normalizeDateKey(date);
  if (!dateKey) return { ok: false as const, error: "Izaberite datum." };
  if (options.minutes !== undefined && !isValidDuration(options.minutes)) {
    return { ok: false as const, error: DURATION_ERROR };
  }
  if (!SLOT_PATTERN.test(slot) || Number(slot.slice(3)) % 5 !== 0) {
    return {
      ok: false as const,
      error: "Izaberite vreme u koracima od 5 minuta.",
    };
  }
  const scope = await adminWriteScope({ publicData: false });
  const { supabase, workspaceId } = scope;
  const nextAppointmentId = await resolveAppointmentId(scope, appointmentId);
  const loaded = await appointmentForReschedule(
    supabase,
    workspaceId,
    nextAppointmentId,
    true,
  );
  if (!loaded.ok) return loaded;
  await expireUnconfirmedAppointments(workspaceId, supabase);
  const catalog = await loadSchedulingCatalog(supabase, workspaceId, dateKey);
  const start = toDateTime(dateKey, slot);
  if (Number.isNaN(start.getTime())) {
    return { ok: false as const, error: "Izaberite termin." };
  }
  const minutes =
    options.minutes ?? appointmentDuration(loaded.appointment, catalog);
  const end = new Date(start.getTime() + minutes * 60 * 1000);
  if (start.getTime() <= Date.now()) {
    return { ok: false as const, error: "To vreme je već prošlo." };
  }
  if (toDateKey(new Date(end.getTime() - 1)) !== dateKey) {
    return { ok: false as const, error: "Termin mora da se završi istog dana." };
  }
  if (isClosedDay(dateKey, catalog.closedDays)) {
    return { ok: false as const, error: "Salon ne radi tog dana." };
  }
  const pending = loaded.appointment.status === "pending";
  const problem = placementProblem(loaded.appointment, catalog, dateKey, start, end);
  if (problem && !options.force) {
    // `conflict` lets the dialog offer the move anyway.
    return {
      ok: false as const,
      conflict: true as const,
      error:
        problem === "off_hours"
          ? "Van radnog vremena."
          : "Termin se preklapa sa drugim.",
    };
  }

  if (pending || problem) {
    // A reservation waiting for confirmation only gets a new time; it stays
    // pending and is confirmed from its card as usual. A confirmed one comes
    // this way only when forced: the checked move below would refuse it.
    const status = pending ? "pending" : "confirmed";
    const { data: moved, error } = await supabase
      .from("appointments")
      .update({ start_time: start.toISOString(), end_time: end.toISOString() })
      .eq("id", nextAppointmentId)
      .eq("workspace_id", workspaceId)
      .eq("status", status)
      .select("id");
    if (error) {
      return {
        ok: false as const,
        error: error.code === "23505" ? SAME_START_ERROR : error.message,
      };
    }
    if (!moved?.length) {
      return {
        ok: false as const,
        error: pending
          ? "Rezervacija više nije na čekanju."
          : "Samo potvrđen termin može da se pomeri.",
      };
    }
    return { ok: true as const };
  }

  const outcome = await moveAppointment(supabase, {
    id: nextAppointmentId,
    workspaceId,
    start,
    end,
    candidateIds: offeringCandidateIds(
      loaded.appointment,
      catalog,
      dateKey,
      start,
      end,
    ),
    clientRequest: false,
  });
  if (outcome === "slot_taken") {
    return {
      ok: false as const,
      conflict: true as const,
      error: "Termin više nije slobodan.",
    };
  }
  if (outcome === "not_confirmed") {
    return { ok: false as const, error: "Samo potvrđen termin može da se pomeri." };
  }
  return { ok: true as const };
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
const guestEmailLoyalty = async (
  supabase: ReturnType<typeof createAdminClient>,
  workspaceId: string,
  phone: string,
): Promise<ClientLoyalty | null> => {
  try {
    const phoneKey = normalizePhone(phone ?? "");
    if (!phoneKey) return null;
    const settings = await readLoyaltySettings(supabase, workspaceId);
    if (!loyaltyActiveOn(settings, todayInSalon())) return null;
    const loyalty = await fetchClientLoyalty(supabase, workspaceId, [phoneKey]);
    return loyalty.get(phoneKey) ?? null;
  } catch {
    return null;
  }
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
  const { data: row, error: loadError } = await supabase
    .from("appointments")
    .select(APPOINTMENT_COLUMNS)
    .eq("id", appointmentId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (loadError) return { ok: false as const, error: loadError.message };
  if (!row) return { ok: false as const, error: "Rezervacija nije pronađena." };
  if (row.status !== "pending") {
    return { ok: false as const, error: "Rezervacija više nije na čekanju." };
  }
  if (new Date(row.start_time as string).getTime() <= Date.now()) {
    await expireUnconfirmedAppointments(workspaceId, supabase);
    return {
      ok: false as const,
      error: "Termin je već počeo, rezervacija je otkazana.",
    };
  }

  let serviceIds: string[];
  let offeringIds: string[];
  try {
    serviceIds = await linkedServiceIds(
      supabase,
      appointmentId,
      row.service_id as string,
    );
    offeringIds = await employeeIdsOfferingAll(supabase, serviceIds);
  } catch (error) {
    return {
      ok: false as const,
      error: error instanceof Error ? error.message : "Greška pri proveri usluga.",
    };
  }

  let assignedStaffId = (row.staff_id as string | null) ?? null;
  if (!assignedStaffId) {
    let nextStaffId = remapEmployee(staffId?.trim() ?? "");
    if (!nextStaffId && offeringIds.length === 1) {
      nextStaffId = offeringIds[0] ?? "";
    }
    if (!nextStaffId) {
      return { ok: false as const, error: "Izaberite zaposlenog pre potvrde." };
    }

    const { data: employee, error: employeeError } = await supabase
      .from("employees")
      .select("id")
      .eq("id", nextStaffId)
      .eq("workspace_id", workspaceId)
      .maybeSingle();

    if (employeeError) return { ok: false as const, error: employeeError.message };
    if (!employee) return { ok: false as const, error: "Nepoznat zaposleni." };
    if (!offeringIds.includes(nextStaffId)) {
      return {
        ok: false as const,
        error: "Zaposleni ne radi sve izabrane usluge.",
      };
    }
    assignedStaffId = nextStaffId;
  } else if (!offeringIds.includes(assignedStaffId)) {
    return {
      ok: false as const,
      error: "Zaposleni ne radi sve izabrane usluge.",
    };
  }

  const { data: conflicts, error: conflictError } = await supabase
    .from("appointments")
    .select("id, client_name, start_time, end_time")
    .eq("workspace_id", workspaceId)
    .eq("staff_id", assignedStaffId)
    .not("status", "in", "(cancelled,no_show)")
    .neq("id", appointmentId)
    .lt("start_time", row.end_time)
    .gt("end_time", row.start_time)
    .order("start_time")
    .limit(5);

  if (conflictError) return { ok: false as const, error: conflictError.message };
  if (conflicts && conflicts.length > 0) {
    const ownStart = new Date(row.start_time as string).getTime();
    const ownEnd = new Date(row.end_time as string).getTime();
    if (
      conflicts.some(
        (item) => new Date(item.start_time as string).getTime() === ownStart,
      )
    ) {
      return { ok: false as const, error: SAME_START_ERROR };
    }
    if (!options.allowOverlap) {
      const shared = conflicts.map((item) => {
        const from = Math.max(ownStart, new Date(item.start_time as string).getTime());
        const to = Math.min(ownEnd, new Date(item.end_time as string).getTime());
        return `${item.client_name as string} (${Math.round((to - from) / 60000)} min)`;
      });
      return {
        ok: false as const,
        conflict: true as const,
        error: `Preklapa se sa: ${shared.join(", ")}.`,
      };
    }
  }

  const existingToken =
    typeof row.manage_token === "string" && row.manage_token.trim()
      ? row.manage_token.trim()
      : "";
  const manageToken = existingToken || createManageToken();

  const patch: {
    status: "confirmed";
    staff_id?: string;
    manage_token: string;
    client_reschedule_requested: boolean;
  } = {
    status: "confirmed",
    manage_token: manageToken,
    client_reschedule_requested: false,
  };
  if (assignedStaffId !== row.staff_id) {
    patch.staff_id = assignedStaffId;
  }

  const { data: updated, error } = await supabase
    .from("appointments")
    .update(patch)
    .eq("id", appointmentId)
    .eq("workspace_id", workspaceId)
    .eq("status", "pending")
    .select("id");
  if (error) {
    return {
      ok: false as const,
      error: error.code === "23505" ? SAME_START_ERROR : error.message,
    };
  }
  if (!updated?.length) {
    return { ok: false as const, error: "Rezervacija više nije na čekanju." };
  }

  if (isOwner) {
    await sendConfirmedEmail(supabase, workspaceId, {
      staffId: assignedStaffId,
      serviceIds,
      manageToken,
      clientName: row.client_name as string,
      phone: row.phone as string,
      email: (row.email as string | null) ?? "",
      startTime: row.start_time as string,
      note: (row.note as string | null) ?? "",
    });
  }

  return { ok: true as const };
};

/** The "your appointment is confirmed" email; a failed send is ignored. */
const sendConfirmedEmail = async (
  supabase: ReturnType<typeof createAdminClient>,
  workspaceId: string,
  input: {
    staffId: string;
    serviceIds: string[];
    manageToken: string;
    clientName: string;
    phone: string;
    email: string;
    startTime: string;
    note: string;
  },
) => {
  if (!input.email.trim()) return;
  try {
    const [{ data: employee }, appearance, serviceName, manageUrl, loyalty] =
      await Promise.all([
        supabase
          .from("employees")
          .select("name")
          .eq("id", input.staffId)
          .maybeSingle(),
        readSiteAppearance(workspaceId),
        serviceNamesByIds(supabase, input.serviceIds),
        manageAppointmentUrl(input.manageToken),
        guestEmailLoyalty(supabase, workspaceId, input.phone),
      ]);
    const salon = appearance.salonName || "Salon";
    await notifyGuestEmail({
      to: input.email,
      subject: `${salon}: termin je potvrđen`,
      text: formatConfirmedGuestEmail({
        clientName: input.clientName,
        phone: input.phone,
        email: input.email,
        serviceName,
        startTime: input.startTime,
        note: input.note,
        staffName: (employee?.name as string | undefined) ?? undefined,
        manageUrl,
        loyalty,
      }),
      replyTo: appearance.contactEmail,
      fromName: appearance.salonName,
    });
  } catch {
    // The appointment is already saved.
  }
};

export type NewAppointmentInput = {
  staffId: string;
  serviceIds: string[];
  /** Salon date, YYYY-MM-DD. */
  date: string;
  /** Start, HH:MM on the five-minute grid. */
  slot: string;
  minutes: number;
  clientName: string;
  phone?: string;
  email?: string;
  note?: string;
  /**
   * Save it even where it overlaps another appointment or leaves working
   * hours: the owner saw the warning and chose to.
   */
  force?: boolean;
};

/**
 * An appointment the salon writes in itself (a walk-in, a phone call): it is
 * confirmed at once. Only the name is required. Today's earlier hours are
 * allowed, so a client already in the chair can be recorded too.
 */
export const createAdminAppointment = async (input: NewAppointmentInput) => {
  const dateKey = normalizeDateKey(input.date);
  if (!dateKey) return { ok: false as const, error: "Izaberite datum." };
  const slot = input.slot.trim();
  if (!SLOT_PATTERN.test(slot) || Number(slot.slice(3)) % 5 !== 0) {
    return {
      ok: false as const,
      error: "Izaberite vreme u koracima od 5 minuta.",
    };
  }
  if (!isValidDuration(input.minutes)) {
    return { ok: false as const, error: DURATION_ERROR };
  }
  const clientName = input.clientName.trim();
  const phone = (input.phone ?? "").trim();
  const email = (input.email ?? "").trim();
  const note = (input.note ?? "").trim();
  if (!clientName) return { ok: false as const, error: "Upišite ime klijenta." };
  if (
    clientName.length > BOOKING_FIELD_LIMITS.clientName ||
    phone.length > BOOKING_FIELD_LIMITS.phone ||
    email.length > BOOKING_FIELD_LIMITS.email ||
    note.length > BOOKING_FIELD_LIMITS.note
  ) {
    return { ok: false as const, error: "Neko polje je predugačko." };
  }
  if (email && !isValidEmail(email)) {
    return { ok: false as const, error: "Unesite ispravan email ili ga ostavite prazno." };
  }
  if (dateKey < todayInSalon()) {
    return { ok: false as const, error: "Taj dan je prošao." };
  }

  const scope = await adminWriteScope({ publicData: false });
  const { supabase, workspaceId, isOwner, remapEmployee, remapService } = scope;
  const staffId = remapEmployee(input.staffId.trim());
  const serviceIds = [
    ...new Set(input.serviceIds.map((id) => remapService(id.trim())).filter(Boolean)),
  ];
  if (!staffId) return { ok: false as const, error: "Izaberite zaposlenog." };
  if (serviceIds.length === 0) {
    return { ok: false as const, error: "Izaberite uslugu." };
  }

  let catalog: SchedulingCatalog;
  try {
    catalog = await loadSchedulingCatalog(supabase, workspaceId, dateKey);
  } catch (error) {
    return {
      ok: false as const,
      error: error instanceof Error ? error.message : "Greška pri proveri termina.",
    };
  }
  const staff = catalog.employees.find((item) => item.id === staffId);
  if (!staff) return { ok: false as const, error: "Nepoznat zaposleni." };
  if (!serviceIds.every((id) => catalog.services.some((item) => item.id === id))) {
    return { ok: false as const, error: "Nepoznata usluga." };
  }
  if (!serviceIds.every((id) => staff.serviceIds.includes(id))) {
    return { ok: false as const, error: "Zaposleni ne radi sve izabrane usluge." };
  }

  const start = toDateTime(dateKey, slot);
  if (Number.isNaN(start.getTime())) {
    return { ok: false as const, error: "Izaberite termin." };
  }
  const end = new Date(start.getTime() + input.minutes * 60 * 1000);
  if (toDateKey(new Date(end.getTime() - 1)) !== dateKey) {
    return { ok: false as const, error: "Termin mora da se završi istog dana." };
  }
  if (isClosedDay(dateKey, catalog.closedDays)) {
    return { ok: false as const, error: "Salon ne radi tog dana." };
  }

  const { data: overlaps, error: overlapError } = await supabase
    .from("appointments")
    .select("client_name, start_time, end_time")
    .eq("workspace_id", workspaceId)
    .eq("staff_id", staffId)
    .not("status", "in", "(cancelled,no_show)")
    .lt("start_time", end.toISOString())
    .gt("end_time", start.toISOString())
    .order("start_time")
    .limit(5);
  if (overlapError) return { ok: false as const, error: overlapError.message };
  const startMs = start.getTime();
  const endMs = end.getTime();
  if (
    (overlaps ?? []).some(
      (item) => new Date(item.start_time as string).getTime() === startMs,
    )
  ) {
    return { ok: false as const, error: SAME_START_ERROR };
  }
  if (!input.force) {
    const problems: string[] = [];
    if (!employeeCanTake(staff, dateKey, start, end)) {
      problems.push(`${staff.name} ne radi u to vreme.`);
    }
    if (overlaps && overlaps.length > 0) {
      const shared = overlaps.map((item) => {
        const from = Math.max(startMs, new Date(item.start_time as string).getTime());
        const to = Math.min(endMs, new Date(item.end_time as string).getTime());
        return `${item.client_name as string} (${Math.round((to - from) / 60000)} min)`;
      });
      problems.push(`Preklapa se sa: ${shared.join(", ")}.`);
    }
    if (problems.length > 0) {
      // `conflict` lets the dialog offer to save it anyway.
      return { ok: false as const, conflict: true as const, error: problems.join(" ") };
    }
  }

  const id = crypto.randomUUID();
  const manageToken = createManageToken();
  const { error: insertError } = await supabase.from("appointments").insert({
    id,
    workspace_id: workspaceId,
    client_name: clientName,
    phone: phone ? normalizePhone(phone) || phone : "",
    email,
    service_id: serviceIds[0],
    staff_id: staffId,
    start_time: start.toISOString(),
    end_time: end.toISOString(),
    note,
    status: "confirmed",
    manage_token: manageToken,
  });
  if (insertError) {
    if (insertError.code === "23505") {
      const text = `${insertError.message} ${insertError.details ?? ""}`;
      return {
        ok: false as const,
        error: /email_start/i.test(text)
          ? email
            ? "Ovaj klijent već ima termin u to vreme."
            : "U to vreme već postoji termin bez emaila. Pomerite početak za 5 minuta ili upišite email."
          : SAME_START_ERROR,
      };
    }
    return { ok: false as const, error: insertError.message };
  }
  const { error: linkError } = await supabase.from("appointment_services").insert(
    serviceIds.map((serviceId, index) => ({
      appointment_id: id,
      service_id: serviceId,
      sort_order: index,
    })),
  );
  if (linkError) {
    await supabase.from("appointments").delete().eq("id", id);
    return { ok: false as const, error: linkError.message };
  }

  if (isOwner && email) {
    await sendConfirmedEmail(supabase, workspaceId, {
      staffId,
      serviceIds,
      manageToken,
      clientName,
      phone,
      email,
      startTime: start.toISOString(),
      note,
    });
  }

  const appointment: Appointment = {
    id,
    clientName,
    phone: phone ? normalizePhone(phone) || phone : "",
    email,
    serviceId: serviceIds[0] ?? "",
    serviceIds,
    staffId,
    startTime: start.toISOString(),
    endTime: end.toISOString(),
    note,
    status: "confirmed",
  };
  return { ok: true as const, appointment };
};
