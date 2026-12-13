import "server-only";

import {
  type Appointment,
  type AppointmentStatus,
} from "@/lib/booking";
import type { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

export const APPOINTMENT_COLUMNS =
  "id, client_name, phone, email, service_id, staff_id, start_time, end_time, note, status, client_reschedule_requested, manage_token";

export const mapAppointment = (item: {
  id: string;
  client_name: string;
  phone: string;
  email: string;
  service_id: string;
  staff_id: string | null;
  start_time: string;
  end_time: string;
  note: string | null;
  status: string;
  client_reschedule_requested?: boolean | null;
}): Appointment => ({
  id: item.id,
  clientName: item.client_name,
  phone: item.phone ?? "",
  email: item.email ?? "",
  serviceId: item.service_id,
  serviceIds: [item.service_id],
  staffId: item.staff_id,
  startTime: item.start_time,
  endTime: item.end_time,
  note: item.note ?? "",
  status: item.status as AppointmentStatus,
  clientRescheduleRequested: Boolean(item.client_reschedule_requested),
});

const IN_FILTER_CHUNK = 80;

export const withAppointmentServices = async (
  supabase: AdminClient,
  appointments: Appointment[],
): Promise<Appointment[]> => {
  if (appointments.length === 0) return appointments;
  const ids = appointments.map((item) => item.id);
  const linked: Array<{
    appointment_id: string;
    service_id: string;
    sort_order: number;
  }> = [];
  for (let offset = 0; offset < ids.length; offset += IN_FILTER_CHUNK) {
    const { data, error } = await supabase
      .from("appointment_services")
      .select("appointment_id, service_id, sort_order")
      .in("appointment_id", ids.slice(offset, offset + IN_FILTER_CHUNK));
    if (error) throw new Error(error.message);
    linked.push(...((data ?? []) as typeof linked));
  }
  const grouped = new Map<string, Array<{ id: string; sort: number }>>();
  for (const row of linked) {
    const list = grouped.get(row.appointment_id as string) ?? [];
    list.push({
      id: row.service_id as string,
      sort: Number(row.sort_order),
    });
    grouped.set(row.appointment_id as string, list);
  }
  return appointments.map((item) => {
    const extra = grouped.get(item.id);
    if (!extra || extra.length === 0) {
      return { ...item, serviceIds: [item.serviceId] };
    }
    extra.sort((a, b) => a.sort - b.sort);
    return { ...item, serviceIds: extra.map((entry) => entry.id) };
  });
};
