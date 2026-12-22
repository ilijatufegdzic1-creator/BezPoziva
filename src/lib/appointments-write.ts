import "server-only";

import { after } from "next/server";
import {
  type Appointment,
  type AppointmentStatus,
  addCalendarDays,
  appointmentServiceIds,
  BOOKING_FIELD_LIMITS,
  canMarkNoShow,
  employeeCanTake,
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
  APPOINTMENT_COLUMNS,
  APPOINTMENT_WITH_SERVICES_COLUMNS,
  mapAppointment,
  mapAppointmentWithServices,
  withAppointmentServices,
} from "@/lib/appointments-data";
import { getEmployees, readStaffSchedule } from "@/lib/admin/catalog";
import { sendSalonChangeEmail } from "@/lib/change-emails";
import {
  employeeIdsOfferingAll,
  lateStaffConflict,
  NOT_PENDING_ERROR,
  SAME_START_ERROR,
  sendConfirmedEmail,
  staffWriteError,
} from "@/lib/confirm-appointment";
import { expireUnconfirmedAppointments } from "@/lib/expire-pending";
import { createManageToken } from "@/lib/manage-token";
import { recordAppointmentEvent } from "@/lib/salon-events-data";
import {
  appointmentDuration,
  loadSchedulingCatalog,
  moveAppointment,
  offeringCandidateIds,
  placementProblem,
  type SchedulingCatalog,
} from "@/lib/scheduling";
import type { createAdminClient } from "@/lib/supabase/admin";

/**
 * What the salon does to its appointments, whoever is doing it: the owner in
 * the admin or an employee on their own page. Callers settle who is asking
 * and which salon; everything here takes that as given.
 */
type Db = ReturnType<typeof createAdminClient>;

export type SalonChangeOptions = {
  /** Email the client when their confirmed appointment is cancelled or moved. */
  sendEmail: boolean;
  /** The employee doing it from their own page; empty for the owner. */
  actorName?: string;
};

export const setAppointmentStatus = async (
  supabase: Db,
  workspaceId: string,
  appointmentId: string,
  status: AppointmentStatus,
  { sendEmail, actorName = "" }: SalonChangeOptions,
) => {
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
  // One that is cancelled already is left alone, so a second tap neither
  // records it nor emails the client again.
  if (status === "cancelled") query = query.neq("status", "cancelled");
  const { data, error } = await query.select("id, start_time");
  if (error) return { ok: false as const, error: error.message };
  if (!data?.length) {
    if (status === "cancelled") {
      const { data: row, error: loadError } = await supabase
        .from("appointments")
        .select("id")
        .eq("id", appointmentId)
        .eq("workspace_id", workspaceId)
        .maybeSingle();
      if (loadError) return { ok: false as const, error: loadError.message };
      if (row) return { ok: true as const };
    }
    return { ok: false as const, error: "Termin nije pronađen." };
  }
  if (status === "cancelled" || status === "no_show") {
    await recordAppointmentEvent(
      supabase,
      workspaceId,
      appointmentId,
      status === "cancelled" ? "salon_cancelled" : "no_show",
      { actorName },
    );
  }
  // Taking an old appointment off the calendar is nothing to write about.
  if (
    sendEmail &&
    status === "cancelled" &&
    new Date(data[0].start_time as string).getTime() > Date.now()
  ) {
    // Whoever cancelled it does not wait for the email.
    after(() =>
      sendSalonChangeEmail(supabase, workspaceId, appointmentId, {
        kind: "cancelled",
      }),
    );
  }
  return { ok: true as const };
};

export const appointmentForReschedule = async (
  supabase: Db,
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

const SLOT_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export const DURATION_ERROR = "Unesite trajanje od 15 do 480 minuta, u koracima od 5.";

export const isValidDuration = (minutes: number) =>
  Number.isInteger(minutes) &&
  minutes >= MIN_APPOINTMENT_DURATION &&
  minutes <= MAX_APPOINTMENT_DURATION &&
  minutes % 5 === 0;

/**
 * What the reschedule dialog shows for one day: the people who could take the
 * appointment, their working hours, and everything else booked with them.
 */
export const loadRescheduleDay = async (
  supabase: Db,
  workspaceId: string,
  id: string,
  date: string,
) => {
  const dateKey = normalizeDateKey(date);
  if (!dateKey) return { ok: false as const, error: "Izaberite datum." };
  const loaded = await appointmentForReschedule(supabase, workspaceId, id, true);
  if (!loaded.ok) return loaded;
  const { appointment } = loaded;
  const from = toDateTime(dateKey, "00:00").toISOString();
  const to = toDateTime(addCalendarDays(dateKey, 1), "00:00").toISOString();
  try {
    const [employees, schedule, offeringIds, rows] = await Promise.all([
      getEmployees(workspaceId, { withArchived: true }),
      readStaffSchedule(workspaceId),
      employeeIdsOfferingAll(supabase, appointmentServiceIds(appointment)),
      supabase
        .from("appointments")
        .select(APPOINTMENT_WITH_SERVICES_COLUMNS)
        .eq("workspace_id", workspaceId)
        .in("status", ["pending", "confirmed", "completed"])
        // Nor the appointment that a request for another time would move.
        .not(
          "id",
          "in",
          `(${[id, appointment.change?.appointmentId].filter(Boolean).join(",")})`,
        )
        .gt("end_time", from)
        .lt("start_time", to)
        .order("start_time", { ascending: true }),
    ]);
    if (rows.error) throw new Error(rows.error.message);

    const candidates = employees
      .filter((item) =>
        appointment.staffId
          ? item.id === appointment.staffId
          : !item.archived && offeringIds.includes(item.id),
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

/**
 * Moves an appointment to a new date and time, optionally with a new length.
 * Any five-minute start is accepted as long as it fits, and with `force`
 * even onto another appointment or outside working hours. A reservation
 * still waiting for confirmation can be moved too; it stays pending, and its
 * client hears of the new time when it is confirmed.
 */
export const moveSalonAppointment = async (
  supabase: Db,
  workspaceId: string,
  nextAppointmentId: string,
  date: string,
  slot: string,
  options: RescheduleOptions,
  { sendEmail, actorName = "" }: SalonChangeOptions,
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
  // Told on "Obaveštenja", and to the client of a confirmed one, only when the
  // start changes, not for a new length.
  const tellOfMove = async () => {
    const previousStart = loaded.appointment.startTime;
    if (start.getTime() === new Date(previousStart).getTime()) return;
    await recordAppointmentEvent(
      supabase,
      workspaceId,
      nextAppointmentId,
      "salon_moved",
      { actorName, meta: { previousStart } },
    );
    if (sendEmail && !pending) {
      after(() =>
        sendSalonChangeEmail(supabase, workspaceId, nextAppointmentId, {
          kind: "moved",
          previousStart,
        }),
      );
    }
  };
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

  if (problem) {
    // Only when forced: the checked move below would refuse it.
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
        error: staffWriteError(error),
      };
    }
    if (!moved?.length) {
      return {
        ok: false as const,
        error: pending
          ? NOT_PENDING_ERROR
          : "Samo potvrđen termin može da se pomeri.",
      };
    }
    await tellOfMove();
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
    // A reservation waiting for confirmation only gets a new time; it stays
    // pending and is confirmed from its card as usual.
    pending,
  });
  if (outcome === "slot_taken") {
    return {
      ok: false as const,
      conflict: true as const,
      error: "Termin više nije slobodan.",
    };
  }
  if (outcome === "not_confirmed") {
    return {
      ok: false as const,
      error: pending
        ? NOT_PENDING_ERROR
        : "Samo potvrđen termin može da se pomeri.",
    };
  }
  await tellOfMove();
  return { ok: true as const };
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
export const createSalonAppointment = async (
  supabase: Db,
  workspaceId: string,
  input: NewAppointmentInput,
  {
    sendEmail,
    actorName = "",
  }: {
    sendEmail: boolean;
    /** The employee writing it in from their own page; empty for the owner. */
    actorName?: string;
  },
) => {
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

  const staffId = input.staffId.trim();
  const serviceIds = [
    ...new Set(input.serviceIds.map((id) => id.trim()).filter(Boolean)),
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
  if (
    !serviceIds.every((id) =>
      catalog.services.some((item) => item.id === id && !item.archived),
    )
  ) {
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
  // Written under the same DB lock as clients' bookings, which looks for an
  // overlap once more: a client may have booked since the check above.
  const { data: outcome, error: insertError } = await supabase.rpc(
    "add_salon_appointment",
    {
      p_id: id,
      p_workspace_id: workspaceId,
      p_client_name: clientName,
      p_phone: phone ? normalizePhone(phone) || phone : "",
      p_email: email,
      p_service_ids: serviceIds,
      p_staff_id: staffId,
      p_start: start.toISOString(),
      p_end: end.toISOString(),
      p_note: note,
      p_manage_token: manageToken,
      p_allow_overlap: input.force === true,
    },
  );
  if (insertError) {
    if (insertError.code === "23505") {
      const text = `${insertError.message} ${insertError.details ?? ""}`;
      return {
        ok: false as const,
        error: /email_start/i.test(text)
          ? "Ovaj klijent već ima termin u to vreme."
          : SAME_START_ERROR,
      };
    }
    return { ok: false as const, error: staffWriteError(insertError) };
  }
  if (outcome !== "saved") {
    return lateStaffConflict(supabase, workspaceId, {
      appointmentId: id,
      staffId,
      startTime: start.toISOString(),
      endTime: end.toISOString(),
    });
  }

  await recordAppointmentEvent(supabase, workspaceId, id, "salon_added", {
    actorName,
  });

  if (sendEmail && email) {
    after(() =>
      sendConfirmedEmail(supabase, workspaceId, {
        appointmentId: id,
        staffId,
        serviceIds,
        manageToken,
        clientName,
        phone,
        email,
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        note,
      }),
    );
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
