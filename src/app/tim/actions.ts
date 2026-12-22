"use server";

import { updateTag } from "next/cache";
import type { AppointmentStatus, BusinessHours } from "@/lib/booking";
import {
  type NewAppointmentInput,
  createSalonAppointment,
  loadRescheduleDay,
  moveSalonAppointment,
  setAppointmentStatus,
} from "@/lib/appointments-write";
import { writeClientNote } from "@/lib/client-notes";
import {
  confirmPendingAppointment,
  rejectPendingAppointment,
} from "@/lib/confirm-appointment";
import { saveEmployeeHours } from "@/lib/employee-hours";
import { workspaceCacheTag } from "@/lib/public-cache";
import { reportError } from "@/lib/report-error";
import {
  type StaffPermissions,
  mayMoveAsStaff,
  ownAppointmentForStaff,
} from "@/lib/staff-access";
import { readClientVisitsForStaff } from "@/lib/staff/client-history";
import { loadStaffHome } from "@/lib/staff/data";
import { type StaffScope, staffScope } from "@/lib/staff/scope";
import { clearStaffCookie } from "@/lib/staff-session";
import { isWorkspaceId } from "@/lib/tenant-host";

/**
 * What an employee may do from /tim. Every action settles three things
 * itself, whatever the page sent: that the link is still live, that the
 * salon allows the action, and that the appointment is the employee's own.
 */

const SIGNED_OUT = "Link više ne važi. Zatražite nov od vlasnika salona.";
const NOT_ALLOWED = "Salon nije uključio ovu mogućnost.";
const NOT_FOUND = "Termin nije pronađen.";

const fail = (error: string) => ({ ok: false as const, error });

/** Who changes an appointment, and whether its client is emailed about it. */
const changeOptions = (scope: StaffScope) => ({
  // Demo salons and guests' copies of them email nobody.
  sendEmail: scope.isClientSalon,
  actorName: scope.employeeName,
});

/** Runs `work` for a signed-in employee who holds `permission`. */
const withStaff = async <T>(
  permission: keyof StaffPermissions | null,
  work: (scope: StaffScope) => Promise<T>,
) => {
  let scope: StaffScope;
  try {
    scope = await staffScope();
  } catch {
    return fail(SIGNED_OUT);
  }
  if (permission && !scope.permissions[permission]) return fail(NOT_ALLOWED);
  try {
    return await work(scope);
  } catch (error) {
    reportError("[tim] action", error);
    return fail("Nešto nije uspelo. Pokušajte ponovo.");
  }
};

/** The appointment, only if it belongs to this employee in this salon. */
const ownAppointment = async (scope: StaffScope, id: string) => {
  if (!isWorkspaceId(id)) return null;
  const { data, error } = await scope.supabase
    .from("appointments")
    .select("id, status, start_time, phone")
    .eq("id", id)
    .eq("workspace_id", scope.workspaceId)
    .eq("staff_id", scope.employeeId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data
    ? {
        id: data.id as string,
        status: data.status as AppointmentStatus,
        startTime: data.start_time as string,
        phone: (data.phone as string | null) ?? "",
      }
    : null;
};

/**
 * Fresh data for the page, after a change, when it comes back to front, or
 * when the employee goes back to days before `from`.
 */
export const refreshStaffHome = async (from?: string) =>
  withStaff(null, async (scope) => ({
    ok: true as const,
    home: await loadStaffHome(scope, from),
  }));

export const staffMarkNoShow = async (appointmentId: string) =>
  withStaff("markNoShow", async (scope) => {
    const own = await ownAppointment(scope, appointmentId);
    if (!own) return fail(NOT_FOUND);
    return setAppointmentStatus(
      scope.supabase,
      scope.workspaceId,
      own.id,
      "no_show",
      changeOptions(scope),
    );
  });

/**
 * The salon's note about the client of the employee's own appointment. The
 * client is found through the appointment, so the page never names a phone.
 */
export const staffSaveClientNote = async (
  appointmentId: string,
  note: string,
) =>
  withStaff("clientNote", async (scope) => {
    const own = await ownAppointment(scope, appointmentId);
    if (!own) return fail(NOT_FOUND);
    return writeClientNote(
      scope.supabase,
      scope.workspaceId,
      own.phone,
      note,
    );
  });

/**
 * Earlier visits of the client of the employee's own appointment; null when
 * it has no phone to find them by.
 */
export const staffClientHistory = async (appointmentId: string) =>
  withStaff("clientHistory", async (scope) => {
    const own = await ownAppointment(scope, appointmentId);
    if (!own) return fail(NOT_FOUND);
    return {
      ok: true as const,
      history: await readClientVisitsForStaff(scope, own),
    };
  });

export const staffCancel = async (appointmentId: string) =>
  withStaff("cancelMove", async (scope) => {
    const own = await ownAppointment(scope, appointmentId);
    if (!own) return fail(NOT_FOUND);
    if (
      own.status !== "confirmed" ||
      new Date(own.startTime).getTime() <= Date.now()
    ) {
      return fail("Samo termin koji tek dolazi može da se otkaže.");
    }
    return setAppointmentStatus(
      scope.supabase,
      scope.workspaceId,
      own.id,
      "cancelled",
      changeOptions(scope),
    );
  });

/**
 * A request that still waits and has not started: the employee's own, or,
 * with `orUnassigned`, one booked as "first available". Whether the employee
 * does its services is settled where it is confirmed.
 */
const waitingRequest = async (
  scope: StaffScope,
  id: string,
  orUnassigned: boolean,
) => {
  if (!isWorkspaceId(id)) return null;
  const { data, error } = await scope.supabase
    .from("appointments")
    .select("id, status, start_time, staff_id")
    .eq("id", id)
    .eq("workspace_id", scope.workspaceId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const staffId = (data.staff_id as string | null) ?? null;
  const theirs = staffId === scope.employeeId || (orUnassigned && !staffId);
  return theirs ? { id: data.id as string, status: data.status as string } : null;
};

const NO_LONGER_WAITING = "Zahtev više ne čeka: neko ga je već rešio.";

/**
 * Confirms a waiting request. One booked as "first available" goes to the
 * employee who confirms it first. Unlike the owner, an employee cannot
 * confirm onto another appointment of their own.
 */
export const staffConfirmRequest = async (appointmentId: string) =>
  withStaff("confirmRequests", async (scope) => {
    const request = await waitingRequest(scope, appointmentId, true);
    if (!request) return fail(NOT_FOUND);
    if (request.status !== "pending") return fail(NO_LONGER_WAITING);
    const result = await confirmPendingAppointment(
      scope.supabase,
      scope.workspaceId,
      request.id,
      {
        staffId: scope.employeeId,
        // Demo salons and guests' copies of them email nobody.
        sendEmail: scope.isClientSalon,
        actorName: scope.employeeName,
      },
    );
    return result.ok ? { ok: true as const } : fail(result.error);
  });

/** Turns down a waiting request that was asked of this employee. */
export const staffRejectRequest = async (appointmentId: string) =>
  withStaff("rejectRequests", async (scope) => {
    const request = await waitingRequest(scope, appointmentId, false);
    if (!request) return fail(NOT_FOUND);
    if (request.status !== "pending") return fail(NO_LONGER_WAITING);
    const result = await rejectPendingAppointment(
      scope.supabase,
      scope.workspaceId,
      request.id,
      changeOptions(scope),
    );
    return result.ok ? result : fail(NO_LONGER_WAITING);
  });

/** One day of the move dialog: the employee's own other appointments. */
export const staffRescheduleDay = async (appointmentId: string, date: string) =>
  withStaff("cancelMove", async (scope) => {
    const own = await ownAppointment(scope, appointmentId);
    if (!own) return fail(NOT_FOUND);
    const result = await loadRescheduleDay(
      scope.supabase,
      scope.workspaceId,
      own.id,
      date,
    );
    if (!result.ok) return result;
    return {
      ok: true as const,
      day: {
        ...result.day,
        appointments: result.day.appointments
          .filter((item) => item.staffId === scope.employeeId)
          .map((item) => ownAppointmentForStaff(item, scope.permissions)),
      },
    };
  });

/**
 * Moves the employee's own appointment, or a request asked of them, which
 * goes on waiting for an answer at its new time. Unlike the owner, an
 * employee cannot push it onto another appointment or outside working hours.
 */
export const staffReschedule = async (
  appointmentId: string,
  date: string,
  slot: string,
  minutes?: number,
) =>
  withStaff("cancelMove", async (scope) => {
    const own = await ownAppointment(scope, appointmentId);
    if (!own) return fail(NOT_FOUND);
    const movable = mayMoveAsStaff(
      { status: own.status, staffId: scope.employeeId },
      scope.employeeId,
      scope.permissions,
    );
    if (!movable) return fail("Ovaj termin više ne može da se pomeri.");
    const result = await moveSalonAppointment(
      scope.supabase,
      scope.workspaceId,
      own.id,
      date,
      slot,
      minutes === undefined ? {} : { minutes },
      changeOptions(scope),
    );
    return result.ok ? result : fail(result.error);
  });

/** A new appointment, always with the employee who writes it in. */
export const staffCreateAppointment = async (
  input: Omit<NewAppointmentInput, "staffId" | "force">,
) =>
  withStaff("book", async (scope) => {
    const result = await createSalonAppointment(
      scope.supabase,
      scope.workspaceId,
      { ...input, staffId: scope.employeeId, force: false },
      // Demo salons and guests' copies of them email nobody.
      { sendEmail: scope.isClientSalon, actorName: scope.employeeName },
    );
    if (!result.ok) return fail(result.error);
    return {
      ok: true as const,
      appointment: ownAppointmentForStaff(result.appointment, scope.permissions),
    };
  });

export const staffSaveHours = async (hours: BusinessHours[]) =>
  withStaff("editHours", async (scope) => {
    const result = await saveEmployeeHours(
      scope.supabase,
      scope.workspaceId,
      scope.employeeId,
      hours,
    );
    // The booking page reads working hours from the public cache.
    if (result.ok) updateTag(workspaceCacheTag(scope.workspaceId));
    return result;
  });

export const staffSignOut = async () => {
  await clearStaffCookie();
  return { ok: true as const };
};
