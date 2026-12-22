import "server-only";

import { after } from "next/server";
import { normalizePhone, todayInSalon } from "@/lib/booking";
import { fetchClientLoyalty, readLoyaltySettings, readSiteAppearance } from "@/lib/admin/catalog";
import { linkedServiceIds, serviceNamesByIds } from "@/lib/appointment-services";
import { CHANGE_EXPIRED_ERROR } from "@/lib/appointment-change";
import { removeWaitingChange } from "@/lib/appointment-change-data";
import { APPOINTMENT_COLUMNS } from "@/lib/appointments-data";
import { guestEmailContext, sendChangeNotMadeEmail } from "@/lib/change-emails";
import { appointmentCalendarFile } from "@/lib/calendar-file";
import { expireUnconfirmedAppointments } from "@/lib/expire-pending";
import { type ClientLoyalty, loyaltyActiveOn } from "@/lib/loyalty";
import {
  calendarPath,
  createManageToken,
  getAppOrigin,
  manageAppointmentPath,
} from "@/lib/manage-token";
import {
  formatConfirmedGuestEmail,
  formatRejectedGuestEmail,
  notifyGuestEmail,
} from "@/lib/notify";
import { reportError } from "@/lib/report-error";
import { recordAppointmentEvent } from "@/lib/salon-events-data";
import type { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

export const NOT_PENDING_ERROR = "Rezervacija više nije na čekanju.";

export const SAME_START_ERROR =
  "Dva termina kod istog zaposlenog ne mogu da počnu u isto vreme. Pomerite početak za 5 minuta.";

/**
 * What the salon is told when the database refuses to write an appointment
 * into an employee's calendar.
 */
export const staffWriteError = (error: { code?: string; message: string }) => {
  if (error.code === "23505") return SAME_START_ERROR;
  // Archived a moment ago, while this was being answered.
  if (error.message.includes("slot_taken")) {
    return "Taj zaposleni više nije u salonu. Izaberite drugog.";
  }
  return error.message;
};

/** Employees who do every one of the given services, archived ones aside. */
export const employeeIdsOfferingAll = async (
  supabase: AdminClient,
  serviceIds: string[],
) => {
  const { data, error } = await supabase
    .from("employee_services")
    .select("employee_id, service_id, employees!inner(id)")
    .is("employees.archived_at", null)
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

/**
 * What stands in the way of giving an appointment to this employee: null when
 * nothing does. Another appointment of theirs starting the same minute always
 * refuses; any other overlap carries `conflict`, and `allowOverlap` lets it
 * through once the owner has seen it.
 */
export const staffConflict = async (
  supabase: AdminClient,
  workspaceId: string,
  input: {
    appointmentId: string;
    /** The appointment this one would move: it leaves its own time. */
    changeOf?: string | null;
    staffId: string;
    startTime: string;
    endTime: string;
    allowOverlap?: boolean;
  },
) => {
  const { data: conflicts, error } = await supabase
    .from("appointments")
    .select("id, client_name, start_time, end_time")
    .eq("workspace_id", workspaceId)
    .eq("staff_id", input.staffId)
    .not("status", "in", "(cancelled,no_show)")
    .not(
      "id",
      "in",
      `(${[input.appointmentId, input.changeOf].filter(Boolean).join(",")})`,
    )
    .lt("start_time", input.endTime)
    .gt("end_time", input.startTime)
    .order("start_time")
    .limit(5);

  if (error) return { ok: false as const, error: error.message };
  if (!conflicts || conflicts.length === 0) return null;

  const ownStart = new Date(input.startTime).getTime();
  const ownEnd = new Date(input.endTime).getTime();
  if (
    conflicts.some(
      (item) => new Date(item.start_time as string).getTime() === ownStart,
    )
  ) {
    return { ok: false as const, error: SAME_START_ERROR };
  }
  if (input.allowOverlap) return null;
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
};

/**
 * The answer when the database refused an overlap that was not there a moment
 * before: somebody booked in between. Looks again, so the salon sees whose
 * appointment it is.
 */
export const lateStaffConflict = async (
  supabase: AdminClient,
  workspaceId: string,
  input: Omit<Parameters<typeof staffConflict>[2], "allowOverlap">,
) =>
  (await staffConflict(supabase, workspaceId, input)) ?? {
    ok: false as const,
    conflict: true as const,
    error: "Termin više nije slobodan.",
  };

const guestEmailLoyalty = async (
  supabase: AdminClient,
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
 * The "your appointment is confirmed" email; a failed send is ignored.
 * `origin` is the salon's own address for the link in the email. Leave it out
 * inside a request to the salon's site, where the request's host is used.
 */
export const sendConfirmedEmail = async (
  supabase: AdminClient,
  workspaceId: string,
  input: {
    appointmentId: string;
    /** Null while nobody is assigned: the email then names no employee. */
    staffId: string | null;
    serviceIds: string[];
    manageToken: string;
    clientName: string;
    phone: string;
    email: string;
    startTime: string;
    endTime: string;
    note: string;
    origin?: string;
  },
) => {
  if (!input.email.trim()) return;
  try {
    const origin =
      input.origin?.trim().replace(/\/+$/, "") || (await getAppOrigin());
    const manageUrl = `${origin}${manageAppointmentPath(input.manageToken)}`;
    const [{ data: employee }, appearance, serviceName, loyalty] =
      await Promise.all([
        input.staffId
          ? supabase
              .from("employees")
              .select("name")
              .eq("id", input.staffId)
              .maybeSingle()
          : { data: null },
        readSiteAppearance(workspaceId),
        serviceNamesByIds(supabase, input.serviceIds),
        guestEmailLoyalty(supabase, workspaceId, input.phone),
      ]);
    const salon = appearance.salonName || "Salon";
    const staffName = (employee?.name as string | undefined) ?? undefined;
    const place = {
      address: appearance.address,
      salonPhone: appearance.contactPhone,
    };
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
        staffName,
        manageUrl,
        loyalty,
        salonName: appearance.salonName,
        ...place,
        calendarUrl: `${origin}${calendarPath(input.manageToken)}`,
      }),
      calendarFile: appointmentCalendarFile({
        id: input.appointmentId,
        salonName: salon,
        serviceName,
        staffName,
        startTime: input.startTime,
        endTime: input.endTime,
        manageUrl,
        ...place,
      }),
      replyTo: appearance.contactEmail,
      fromName: appearance.salonName,
    });
  } catch (error) {
    // The appointment is already saved.
    reportError("[confirmed email]", error);
  }
};

/**
 * Confirms a waiting reservation of one salon; the caller has already checked
 * who is asking. When it overlaps another appointment of the same employee
 * the answer carries `conflict`, and the caller may confirm it anyway with
 * `allowOverlap`. `needsStaff` means nobody is assigned and more than one
 * employee could take it; with `withoutStaff` such a reservation is confirmed
 * as it is and the owner picks the employee later.
 *
 * A client's request for another time (`change_of`) is confirmed the same
 * way, but what is left is the appointment itself, moved.
 */
export const confirmPendingAppointment = async (
  supabase: AdminClient,
  workspaceId: string,
  appointmentId: string,
  options: {
    /** Who takes it, for a reservation booked as "first available". */
    staffId?: string;
    allowOverlap?: boolean;
    /**
     * Confirm a "first available" reservation without an employee instead of
     * answering `needsStaff`: a salon that picks the employee itself.
     */
    withoutStaff?: boolean;
    /** Email the client that it is confirmed. */
    sendEmail: boolean;
    /**
     * Collects the email instead of sending it, for a caller that confirms
     * many at once and sends them one by one.
     */
    emailQueue?: Array<() => Promise<void>>;
    /** See sendConfirmedEmail. */
    origin?: string;
    /** The employee confirming from their own page; empty for the owner. */
    actorName?: string;
  },
) => {
  const { data: row, error: loadError } = await supabase
    .from("appointments")
    .select(APPOINTMENT_COLUMNS)
    .eq("id", appointmentId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (loadError) return { ok: false as const, error: loadError.message };
  if (!row) return { ok: false as const, error: "Rezervacija nije pronađena." };
  if (row.status !== "pending") {
    return { ok: false as const, error: NOT_PENDING_ERROR };
  }
  const changeOf = (row.change_of as string | null) ?? null;
  const answerBy = changeOf
    ? ((row.change_expires_at as string | null) ?? (row.start_time as string))
    : (row.start_time as string);
  if (
    Math.min(
      new Date(row.start_time as string).getTime(),
      new Date(answerBy).getTime(),
    ) <= Date.now()
  ) {
    await expireUnconfirmedAppointments(workspaceId, supabase);
    return {
      ok: false as const,
      error: changeOf
        ? CHANGE_EXPIRED_ERROR
        : "Termin je već počeo, rezervacija je otkazana.",
    };
  }
  let originalStaffId: string | null = null;
  let savedToken: unknown = row.manage_token;
  if (changeOf) {
    const { data, error } = await supabase
      .from("appointments")
      .select("staff_id, manage_token")
      .eq("id", changeOf)
      .eq("workspace_id", workspaceId)
      .maybeSingle();
    if (error) return { ok: false as const, error: error.message };
    if (!data) return { ok: false as const, error: NOT_PENDING_ERROR };
    originalStaffId = (data.staff_id as string | null) ?? null;
    savedToken = data.manage_token;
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

  // An employee may have been picked for the appointment since the request.
  let assignedStaffId =
    (row.staff_id as string | null) ?? originalStaffId;
  if (!assignedStaffId) {
    let nextStaffId = options.staffId?.trim() ?? "";
    if (!nextStaffId && offeringIds.length === 1) {
      nextStaffId = offeringIds[0] ?? "";
    }
    if (!nextStaffId && !options.withoutStaff) {
      return {
        ok: false as const,
        needsStaff: true as const,
        error: "Izaberite zaposlenog pre potvrde.",
      };
    }

    if (nextStaffId) {
      const { data: employee, error: employeeError } = await supabase
        .from("employees")
        .select("id")
        .eq("id", nextStaffId)
        .eq("workspace_id", workspaceId)
        .maybeSingle();

      if (employeeError) {
        return { ok: false as const, error: employeeError.message };
      }
      if (!employee) return { ok: false as const, error: "Nepoznat zaposleni." };
      if (!offeringIds.includes(nextStaffId)) {
        return {
          ok: false as const,
          error: "Zaposleni ne radi sve izabrane usluge.",
        };
      }
      assignedStaffId = nextStaffId;
    }
  } else if (!offeringIds.includes(assignedStaffId)) {
    return {
      ok: false as const,
      error: "Zaposleni ne radi sve izabrane usluge.",
    };
  }

  // Without an employee there is nobody's calendar to overlap: the waiting
  // reservation already holds its place among those who could take it.
  const place = {
    appointmentId,
    changeOf,
    staffId: assignedStaffId ?? "",
    startTime: row.start_time as string,
    endTime: row.end_time as string,
  };
  const allowOverlap = options.allowOverlap === true;
  if (assignedStaffId) {
    const conflict = await staffConflict(supabase, workspaceId, {
      ...place,
      allowOverlap,
    });
    if (conflict) return conflict;
  }

  const existingToken = typeof savedToken === "string" ? savedToken.trim() : "";
  const manageToken = existingToken || createManageToken();
  // What is confirmed in the end, and what the client is written about.
  const finalId = changeOf ?? appointmentId;

  if (changeOf) {
    const { data: acceptedId, error } = await supabase.rpc(
      "accept_appointment_change",
      {
        p_change_id: appointmentId,
        p_workspace_id: workspaceId,
        p_staff_id: assignedStaffId,
        p_allow_overlap: allowOverlap,
      },
    );
    if (error?.code === "P0001") {
      return lateStaffConflict(supabase, workspaceId, place);
    }
    if (error) {
      return {
        ok: false as const,
        error: staffWriteError(error),
      };
    }
    if (!acceptedId) return { ok: false as const, error: NOT_PENDING_ERROR };
    if (!existingToken) {
      await supabase
        .from("appointments")
        .update({ manage_token: manageToken })
        .eq("id", changeOf)
        .is("manage_token", null);
    }
  } else {
    const { data: outcome, error } = await supabase.rpc("confirm_appointment", {
      p_id: appointmentId,
      p_workspace_id: workspaceId,
      p_staff_id: assignedStaffId,
      p_manage_token: manageToken,
      p_allow_overlap: allowOverlap,
    });
    if (error) {
      return {
        ok: false as const,
        error: staffWriteError(error),
      };
    }
    if (outcome === "overlap") {
      return lateStaffConflict(supabase, workspaceId, place);
    }
    if (outcome !== "saved") {
      return { ok: false as const, error: NOT_PENDING_ERROR };
    }
  }

  await recordAppointmentEvent(supabase, workspaceId, finalId, "confirmed", {
    actorName: options.actorName,
    ...(changeOf && row.change_from
      ? { meta: { previousStart: row.change_from as string } }
      : {}),
  });

  if (options.sendEmail) {
    const send = () =>
      sendConfirmedEmail(supabase, workspaceId, {
        appointmentId: finalId,
        staffId: assignedStaffId,
        serviceIds,
        manageToken,
        clientName: row.client_name as string,
        phone: row.phone as string,
        email: (row.email as string | null) ?? "",
        startTime: row.start_time as string,
        endTime: row.end_time as string,
        note: (row.note as string | null) ?? "",
        origin: options.origin,
      });
    // Whoever confirmed it does not wait for the email.
    if (options.emailQueue) options.emailQueue.push(send);
    else after(send);
  }

  return { ok: true as const };
};

/**
 * Turns down a waiting reservation of one salon; the caller has already
 * checked who is asking. Only a reservation that still waits is touched, so
 * two answers at once cannot both land. With `sendEmail` the client is told,
 * with the way to ask for another time; a failed send is ignored.
 *
 * Turning down a request for another time leaves the client's appointment as
 * it was, and the email says so.
 */
export const rejectPendingAppointment = async (
  supabase: AdminClient,
  workspaceId: string,
  appointmentId: string,
  options: {
    sendEmail: boolean;
    /** See sendConfirmedEmail. */
    origin?: string;
    /** The employee doing it from their own page; empty for the owner. */
    actorName?: string;
  },
) => {
  try {
    const change = await removeWaitingChange(supabase, workspaceId, appointmentId);
    if (change) {
      const { requestedStart } = change;
      await recordAppointmentEvent(
        supabase,
        workspaceId,
        change.appointmentId,
        "change_declined",
        { actorName: options.actorName, meta: { requestedStart } },
      );
      if (options.sendEmail) {
        // Whoever turned it down does not wait for the email.
        after(() =>
          sendChangeNotMadeEmail(supabase, workspaceId, change.appointmentId, {
            reason: "declined",
            requestedStart,
            origin: options.origin,
          }),
        );
      }
      return { ok: true as const };
    }
  } catch (error) {
    return {
      ok: false as const,
      error: error instanceof Error ? error.message : "Odbijanje nije uspelo.",
    };
  }

  const { data, error } = await supabase
    .from("appointments")
    .update({ status: "cancelled", client_reschedule_requested: false })
    .eq("id", appointmentId)
    .eq("workspace_id", workspaceId)
    .eq("status", "pending")
    .select("id, service_id, staff_id, email, start_time");
  if (error) return { ok: false as const, error: error.message };
  const row = data?.[0];
  if (!row) return { ok: false as const, error: NOT_PENDING_ERROR };

  await recordAppointmentEvent(
    supabase,
    workspaceId,
    appointmentId,
    "salon_cancelled",
    { actorName: options.actorName },
  );

  const email = ((row.email as string | null) ?? "").trim();
  if (options.sendEmail && email) {
    // Whoever turned it down does not wait for the email.
    after(async () => {
      try {
        const context = await guestEmailContext(
          supabase,
          workspaceId,
          {
            id: appointmentId,
            serviceId: row.service_id as string,
            staffId: (row.staff_id as string | null) ?? null,
          },
          options.origin,
        );
        await notifyGuestEmail({
          to: email,
          subject: `${context.salon}: zahtev za termin nije prihvaćen`,
          text: formatRejectedGuestEmail({
            serviceName: context.serviceName,
            startTime: row.start_time as string,
            staffName: context.staffName,
            bookingUrl: context.bookingUrl,
            salonPhone: context.salonPhone,
          }),
          ...context.sender,
        });
      } catch (error) {
        // The reservation is already turned down.
        reportError("[rejected email]", error);
      }
    });
  }

  return { ok: true as const };
};
