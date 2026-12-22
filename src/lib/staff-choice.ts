import "server-only";

import {
  employeeCanTake,
  employeesOfferingAll,
  occupiesSlot,
  toDateKey,
} from "@/lib/booking";
import { linkedServiceIds } from "@/lib/appointment-services";
import {
  employeeIdsOfferingAll,
  lateStaffConflict,
  staffWriteError,
  staffConflict,
} from "@/lib/confirm-appointment";
import { refused } from "@/lib/refused";
import { reportError } from "@/lib/report-error";
import { loadSchedulingCatalog } from "@/lib/scheduling";
import type { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

export const STAFF_ALREADY_CHOSEN_ERROR = "Zaposleni je već izabran.";

/**
 * `https://` plus the salon's address, for links sent from outside a request
 * to its site (Telegram calls us on our own domain, the cron on none). Our
 * subdomain first, the same choice the reminder emails make.
 */
export const salonOrigin = async (supabase: AdminClient, workspaceId: string) => {
  const { data, error } = await supabase
    .from("workspace_hosts")
    .select("host, is_primary")
    .eq("workspace_id", workspaceId);
  if (error) {
    reportError("[salon origin]", error);
    return "";
  }
  const rows = data ?? [];
  const host = String(
    (rows.find((row) => row.is_primary === true) ?? rows[0])?.host ?? "",
  ).trim();
  return host ? `https://${host}` : "";
};

/**
 * Whether the salon is somebody's real one (a client's, or one of our demos)
 * and not a visitor's sandbox, where clients' emails are made up.
 */
export const isRealSalon = async (supabase: AdminClient, workspaceId: string) => {
  const { data, error } = await supabase
    .from("demo_workspaces")
    .select("kind")
    .eq("id", workspaceId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.kind === "client" || data?.kind === "canonical";
};

/**
 * Who could take a confirmed appointment that has no employee yet: everyone
 * who does all its services, works then and is free. When nobody is free the
 * list falls back to all who do the services, so the owner still has a
 * choice to make (and is told about the overlap when they make it).
 */
export const staffChoicesFor = async (
  supabase: AdminClient,
  workspaceId: string,
  appointment: UnassignedAppointment,
): Promise<{ id: string; name: string }[]> => {
  const { offering, free } = await staffAvailability(
    supabase,
    workspaceId,
    appointment,
  );
  return (free.length > 0 ? free : offering).map(({ id, name }) => ({ id, name }));
};

/**
 * The employee the app would give an appointment to: among those who do its
 * services, work then and are free, the one with the fewest appointments
 * that day, the earlier-listed one on a tie (the same choice the database
 * makes for a new booking). Null when nobody is free.
 */
export const pickFreeStaff = async (
  supabase: AdminClient,
  workspaceId: string,
  appointment: UnassignedAppointment,
) => {
  const { free, dayLoad } = await staffAvailability(
    supabase,
    workspaceId,
    appointment,
  );
  const [first] = free
    .map((employee, index) => ({
      id: employee.id,
      load: dayLoad.get(employee.id) ?? 0,
      index,
    }))
    .sort((a, b) => a.load - b.load || a.index - b.index);
  return first?.id ?? null;
};

type UnassignedAppointment = {
  id: string;
  serviceIds: string[];
  startTime: string;
  endTime: string;
};

/**
 * Who does all the appointment's services, who of them is free and working
 * at its time, and how many appointments each has that day.
 */
const staffAvailability = async (
  supabase: AdminClient,
  workspaceId: string,
  appointment: UnassignedAppointment,
) => {
  const start = new Date(appointment.startTime);
  const end = new Date(appointment.endTime);
  const dateKey = toDateKey(start);
  const catalog = await loadSchedulingCatalog(supabase, workspaceId, dateKey);
  const offering = employeesOfferingAll(catalog.employees, appointment.serviceIds);
  const busy = new Set(
    catalog.appointments
      .filter(
        (item) =>
          item.id !== appointment.id &&
          item.staffId &&
          occupiesSlot(item.status) &&
          new Date(item.startTime).getTime() < end.getTime() &&
          new Date(item.endTime).getTime() > start.getTime(),
      )
      .map((item) => item.staffId as string),
  );
  const free = offering.filter(
    (employee) =>
      !busy.has(employee.id) && employeeCanTake(employee, dateKey, start, end),
  );
  const dayLoad = new Map<string, number>();
  for (const item of catalog.appointments) {
    if (item.id === appointment.id || !item.staffId) continue;
    if (!occupiesSlot(item.status)) continue;
    if (toDateKey(new Date(item.startTime)) !== dateKey) continue;
    dayLoad.set(item.staffId, (dayLoad.get(item.staffId) ?? 0) + 1);
  }
  return { offering, free, dayLoad };
};

/**
 * Gives a confirmed appointment that has no employee to one. The caller has
 * already checked who is asking. An overlap with another appointment of that
 * employee answers with `conflict`, and `allowOverlap` lets it through.
 * It works after the appointment's start too: one nobody picked in time
 * simply stays without an employee until somebody does.
 */
export const assignAppointmentStaff = async (
  supabase: AdminClient,
  workspaceId: string,
  appointmentId: string,
  staffId: string,
  options: { allowOverlap?: boolean } = {},
) => {
  const nextStaffId = staffId.trim();
  if (!nextStaffId) {
    return { ok: false as const, error: "Izaberite zaposlenog." };
  }
  const { data: row, error: loadError } = await supabase
    .from("appointments")
    .select("id, status, staff_id, service_id, start_time, end_time")
    .eq("id", appointmentId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (loadError) return refused("[staff-choice] assignAppointmentStaff", loadError, "Dodela nije uspela. Pokušajte ponovo.");
  if (!row) return { ok: false as const, error: "Termin nije pronađen." };
  if (row.staff_id) {
    return { ok: false as const, error: STAFF_ALREADY_CHOSEN_ERROR };
  }
  if (row.status !== "confirmed" && row.status !== "completed") {
    return { ok: false as const, error: "Termin više nije potvrđen." };
  }

  const { data: employee, error: employeeError } = await supabase
    .from("employees")
    .select("id, name")
    .eq("id", nextStaffId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (employeeError) return refused("[staff-choice] assignAppointmentStaff", employeeError, "Dodela nije uspela. Pokušajte ponovo.");
  if (!employee) return { ok: false as const, error: "Nepoznat zaposleni." };

  try {
    const serviceIds = await linkedServiceIds(
      supabase,
      appointmentId,
      row.service_id as string,
    );
    const offeringIds = await employeeIdsOfferingAll(supabase, serviceIds);
    if (!offeringIds.includes(nextStaffId)) {
      return {
        ok: false as const,
        error: "Zaposleni ne radi sve izabrane usluge.",
      };
    }
  } catch (error) {
    return refused("[staff-choice] assignAppointmentStaff", error, "Dodela nije uspela. Pokušajte ponovo.");
  }

  const place = {
    appointmentId,
    staffId: nextStaffId,
    startTime: row.start_time as string,
    endTime: row.end_time as string,
  };
  const allowOverlap = options.allowOverlap === true;
  const conflict = await staffConflict(supabase, workspaceId, {
    ...place,
    allowOverlap,
  });
  if (conflict) return conflict;

  const { data: outcome, error } = await supabase.rpc(
    "assign_appointment_staff",
    {
      p_id: appointmentId,
      p_workspace_id: workspaceId,
      p_staff_id: nextStaffId,
      p_allow_overlap: allowOverlap,
    },
  );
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
    return { ok: false as const, error: STAFF_ALREADY_CHOSEN_ERROR };
  }
  return { ok: true as const, staffName: employee.name as string };
};
