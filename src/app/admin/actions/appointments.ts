"use server";

import {
  type AppointmentStatus,
  canMarkNoShow,
  combinedServiceName,
  earliestCalendarMonthStartIso,
  employeeCanTake,
  hasCapacity,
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
  slotsForAppointment,
} from "@/lib/scheduling";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllPages } from "@/lib/supabase/paginate";
import { formatConfirmedGuestEmail, notifyGuestEmail } from "@/lib/notify";
import { createManageToken, manageAppointmentUrl } from "@/lib/manage-token";

const linkedServiceIds = async (
  supabase: ReturnType<typeof createAdminClient>,
  appointmentId: string,
  fallbackId: string,
) => {
  const { data, error } = await supabase
    .from("appointment_services")
    .select("service_id, sort_order")
    .eq("appointment_id", appointmentId)
    .order("sort_order");
  if (error) throw new Error(error.message);
  const ids = (data ?? []).map((item) => item.service_id as string);
  return ids.length > 0 ? ids : [fallbackId];
};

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

const serviceNamesByIds = async (
  supabase: ReturnType<typeof createAdminClient>,
  serviceIds: string[],
) => {
  if (serviceIds.length === 0) return "Usluga";
  const { data, error } = await supabase
    .from("services")
    .select("id, name")
    .in("id", serviceIds);
  if (error) throw new Error(error.message);
  const names = serviceIds
    .map((id) => (data ?? []).find((item) => item.id === id)?.name)
    .filter((name): name is string => Boolean(name));
  return combinedServiceName(
    names.map((name, index) => ({
      id: serviceIds[index] ?? String(index),
      name,
      duration: 0,
      price: "",
      sortOrder: index,
      category: "",
      details: "",
    })),
  );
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
export const getReservationsCalendar = async () => {
  const { workspaceId } = await adminScope();
  const [employees, services, appointments, schedule] = await Promise.all([
    getEmployees(workspaceId),
    getServices(workspaceId),
    getCalendarAppointments(workspaceId),
    readStaffSchedule(workspaceId),
  ]);

  return { employees, services, appointments, schedule };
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
  const [employees, services, appointments, schedule] = await Promise.all([
    getEmployees(workspaceId),
    getServices(workspaceId),
    getCalendarAppointments(workspaceId, id),
    readStaffSchedule(workspaceId),
  ]);
  const employee = employees.find((item) => item.id === id);
  if (!employee) return null;

  return {
    employee: { id: employee.id, name: employee.name },
    employees,
    services,
    appointments,
    schedule,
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
  /** Employee to assign to a pending reservation that has none yet. */
  staffId?: string;
};

const DURATION_ERROR = "Unesite trajanje od 15 do 480 minuta, u koracima od 5.";

const isValidDuration = (minutes: number) =>
  Number.isInteger(minutes) &&
  minutes >= MIN_APPOINTMENT_DURATION &&
  minutes <= MAX_APPOINTMENT_DURATION &&
  minutes % 5 === 0;

export const getRescheduleSlots = async (
  appointmentId: string,
  date: string,
  options: RescheduleOptions = {},
) => {
  const dateKey = normalizeDateKey(date);
  if (!dateKey) return { ok: false as const, error: "Izaberite datum." };
  if (options.minutes !== undefined && !isValidDuration(options.minutes)) {
    return { ok: false as const, error: DURATION_ERROR };
  }
  const scope = await adminScope();
  const { supabase, workspaceId, remapEmployee } = scope;
  const loaded = await appointmentForReschedule(
    supabase,
    workspaceId,
    await resolveAppointmentId(scope, appointmentId),
    true,
  );
  if (!loaded.ok) return loaded;
  const catalog = await loadSchedulingCatalog(supabase, workspaceId, dateKey);
  return {
    ok: true as const,
    slots: slotsForAppointment(loaded.appointment, dateKey, catalog, {
      minutes: options.minutes,
      staffId: options.staffId ? remapEmployee(options.staffId) : null,
    }),
  };
};

/**
 * Moves an appointment to a new date and time, optionally with a new length.
 * A reservation still waiting for confirmation is confirmed in the same step
 * (with the employee given in `options` when it has none), and the client
 * gets the usual confirmation email with the new time.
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
  const scope = await adminWriteScope({ publicData: false });
  const { supabase, workspaceId, remapEmployee } = scope;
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
  const available = slotsForAppointment(loaded.appointment, dateKey, catalog, {
    minutes: options.minutes,
    staffId: options.staffId ? remapEmployee(options.staffId) : null,
  });
  if (!available.includes(slot)) {
    return { ok: false as const, error: "Termin više nije slobodan." };
  }
  const start = toDateTime(dateKey, slot);
  if (Number.isNaN(start.getTime())) {
    return { ok: false as const, error: "Izaberite termin." };
  }
  const minutes =
    options.minutes ?? appointmentDuration(loaded.appointment, catalog);
  const end = new Date(start.getTime() + minutes * 60 * 1000);

  if (loaded.appointment.status === "pending") {
    return confirmInScope(scope, nextAppointmentId, options.staffId, {
      start,
      end,
    });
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
    return { ok: false as const, error: "Termin više nije slobodan." };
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

export const confirmReservation = async (id: string, staffId?: string) => {
  const scope = await adminWriteScope({ publicData: false });
  return confirmInScope(scope, await resolveAppointmentId(scope, id), staffId);
};

/**
 * Confirms a pending reservation. With `move`, the new start and end are
 * written in the same update, so a reservation moved from the pending list
 * is never left half done; the email then names the new time.
 */
const confirmInScope = async (
  scope: Awaited<ReturnType<typeof adminWriteScope>>,
  appointmentId: string,
  staffId?: string,
  move?: { start: Date; end: Date },
) => {
  const { supabase, workspaceId, isOwner, remapEmployee } = scope;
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

  const startTime = move ? move.start.toISOString() : (row.start_time as string);
  const endTime = move ? move.end.toISOString() : (row.end_time as string);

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
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("staff_id", assignedStaffId)
    .not("status", "in", "(cancelled,no_show)")
    .neq("id", appointmentId)
    .lt("start_time", endTime)
    .gt("end_time", startTime)
    .limit(1);

  if (conflictError) return { ok: false as const, error: conflictError.message };
  if (conflicts && conflicts.length > 0) {
    return { ok: false as const, error: "Zaposleni je zauzet u tom terminu." };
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
    start_time?: string;
    end_time?: string;
  } = {
    status: "confirmed",
    manage_token: manageToken,
    client_reschedule_requested: false,
  };
  if (assignedStaffId !== row.staff_id) {
    patch.staff_id = assignedStaffId;
  }
  if (move) {
    patch.start_time = startTime;
    patch.end_time = endTime;
  }

  const { data: updated, error } = await supabase
    .from("appointments")
    .update(patch)
    .eq("id", appointmentId)
    .eq("workspace_id", workspaceId)
    .eq("status", "pending")
    .select("id");
  if (error) return { ok: false as const, error: error.message };
  if (!updated?.length) {
    return { ok: false as const, error: "Rezervacija više nije na čekanju." };
  }

  if (isOwner) {
    try {
      const [{ data: employee }, appearance, serviceName, manageUrl, loyalty] =
        await Promise.all([
          supabase
            .from("employees")
            .select("name")
            .eq("id", assignedStaffId)
            .maybeSingle(),
          readSiteAppearance(workspaceId),
          serviceNamesByIds(supabase, serviceIds),
          manageAppointmentUrl(manageToken),
          guestEmailLoyalty(supabase, workspaceId, row.phone as string),
        ]);
      const salon = appearance.salonName || "Salon";
      await notifyGuestEmail({
        to: row.email as string,
        subject: `${salon}: termin je potvrđen`,
        text: formatConfirmedGuestEmail({
          clientName: row.client_name as string,
          phone: row.phone as string,
          email: (row.email as string | null) ?? "",
          serviceName,
          startTime,
          note: (row.note as string | null) ?? "",
          staffName: (employee?.name as string | undefined) ?? undefined,
          manageUrl,
          loyalty,
        }),
        replyTo: appearance.contactEmail,
      });
    } catch {
      // Reservation is already confirmed.
    }
  }

  return { ok: true as const };
};
