import "server-only";

import {
  appointmentServiceLabel,
  shortDayLabel,
  toDateKey,
  todayInSalon,
} from "@/lib/booking";
import {
  APPOINTMENT_WITH_SERVICES_COLUMNS,
  mapAppointmentWithServices,
} from "@/lib/appointments-data";
import { getEmployees, getServices } from "@/lib/admin/catalog";
import { clientPhoneKey } from "@/lib/booking-rules";
import type { StaffScope } from "@/lib/staff/scope";

/** How many past visits an appointment's details list. */
const VISITS_SHOWN = 5;

/**
 * What the client of one appointment came for before: their latest visits and
 * how many there were, without that appointment itself. The client is found
 * by phone, as everywhere in the salon; null when there is no phone to go
 * by. No prices, no contact details and nothing still ahead.
 */
export const readClientVisitsForStaff = async (
  scope: StaffScope,
  appointment: { id: string; phone: string },
) => {
  const phoneKey = clientPhoneKey(appointment.phone);
  if (!phoneKey) return null;
  const now = new Date().toISOString();
  const [visits, missed, services, employees] = await Promise.all([
    scope.supabase
      .from("appointments")
      .select(APPOINTMENT_WITH_SERVICES_COLUMNS, { count: "exact" })
      .eq("workspace_id", scope.workspaceId)
      .eq("phone_key", phoneKey)
      .neq("id", appointment.id)
      .in("status", ["confirmed", "completed"])
      .lt("start_time", now)
      .order("start_time", { ascending: false })
      .order("id")
      .limit(VISITS_SHOWN),
    scope.supabase
      .from("appointments")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", scope.workspaceId)
      .eq("phone_key", phoneKey)
      .neq("id", appointment.id)
      .eq("status", "no_show"),
    getServices(scope.workspaceId, { withArchived: true }),
    getEmployees(scope.workspaceId, { withArchived: true }),
  ]);
  if (visits.error) throw new Error(visits.error.message);
  if (missed.error) throw new Error(missed.error.message);
  const today = todayInSalon();
  const nameOf = new Map(employees.map((item) => [item.id, item.name]));
  const rows = (visits.data ?? []) as unknown as Parameters<
    typeof mapAppointmentWithServices
  >[0][];
  return {
    total: visits.count ?? rows.length,
    noShow: missed.count ?? 0,
    visits: rows.map(mapAppointmentWithServices).map((item) => ({
      id: item.id,
      day: shortDayLabel(toDateKey(new Date(item.startTime)), today),
      service: appointmentServiceLabel(services, item),
      /** Empty when it had no employee, or when there is only one to name. */
      employee:
        employees.length > 1 && item.staffId
          ? (nameOf.get(item.staffId) ?? "")
          : "",
    })),
  };
};

export type StaffClientHistory = NonNullable<
  Awaited<ReturnType<typeof readClientVisitsForStaff>>
>;
