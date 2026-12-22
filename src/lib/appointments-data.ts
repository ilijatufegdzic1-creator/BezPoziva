import "server-only";

import {
  type Appointment,
  type AppointmentStatus,
} from "@/lib/booking";
import type { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

export const APPOINTMENT_COLUMNS =
  "id, client_name, phone, email, service_id, staff_id, start_time, end_time, note, status, client_reschedule_requested, manage_token, created_at, change_of, change_from, change_expires_at";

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
  created_at?: string | null;
  change_of?: string | null;
  change_from?: string | null;
  change_expires_at?: string | null;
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
  createdAt: item.created_at ?? undefined,
  ...(item.change_of
    ? {
        change: {
          appointmentId: item.change_of,
          from: item.change_from ?? "",
          answerBy: item.change_expires_at ?? item.start_time,
        },
      }
    : {}),
});

/** APPOINTMENT_COLUMNS plus linked services, fetched in the same request. */
export const APPOINTMENT_WITH_SERVICES_COLUMNS = `${APPOINTMENT_COLUMNS}, appointment_services(service_id, sort_order)`;

/**
 * The same with what each service cost. Kept apart so prices never reach a
 * page that has no use for them, or an employee who may not see earnings.
 */
export const APPOINTMENT_WITH_PRICES_COLUMNS = `${APPOINTMENT_COLUMNS}, appointment_services(service_id, sort_order, price)`;

type AppointmentWithServicesRow = Parameters<typeof mapAppointment>[0] & {
  appointment_services?: Array<{
    service_id: string;
    sort_order: number;
    price?: string | null;
  }> | null;
};

const pricesByService = (
  rows: Array<{ service_id: string; price?: string | null }>,
) => {
  const priced = rows.filter((row) => row.price);
  return priced.length > 0
    ? {
        servicePrices: Object.fromEntries(
          priced.map((row) => [row.service_id, row.price as string]),
        ),
      }
    : {};
};

export const mapAppointmentWithServices = (
  row: AppointmentWithServicesRow,
): Appointment => {
  const item = mapAppointment(row);
  const linked = [...(row.appointment_services ?? [])].sort(
    (a, b) => Number(a.sort_order) - Number(b.sort_order),
  );
  return linked.length > 0
    ? {
        ...item,
        serviceIds: linked.map((entry) => entry.service_id),
        ...pricesByService(linked),
      }
    : item;
};

const IN_FILTER_CHUNK = 80;

export const withAppointmentServices = async (
  supabase: AdminClient,
  appointments: Appointment[],
  options: { prices?: boolean } = {},
): Promise<Appointment[]> => {
  if (appointments.length === 0) return appointments;
  const ids = appointments.map((item) => item.id);
  const linked: Array<{
    appointment_id: string;
    service_id: string;
    sort_order: number;
    price?: string | null;
  }> = [];
  for (let offset = 0; offset < ids.length; offset += IN_FILTER_CHUNK) {
    const { data, error } = await supabase
      .from("appointment_services")
      .select(
        options.prices
          ? "appointment_id, service_id, sort_order, price"
          : "appointment_id, service_id, sort_order",
      )
      .in("appointment_id", ids.slice(offset, offset + IN_FILTER_CHUNK));
    if (error) throw new Error(error.message);
    linked.push(...((data ?? []) as unknown as typeof linked));
  }
  const grouped = new Map<string, typeof linked>();
  for (const row of linked) {
    const list = grouped.get(row.appointment_id) ?? [];
    list.push(row);
    grouped.set(row.appointment_id, list);
  }
  return appointments.map((item) => {
    const extra = grouped.get(item.id);
    if (!extra || extra.length === 0) {
      return { ...item, serviceIds: [item.serviceId] };
    }
    extra.sort((a, b) => Number(a.sort_order) - Number(b.sort_order));
    return {
      ...item,
      serviceIds: extra.map((entry) => entry.service_id),
      ...pricesByService(extra),
    };
  });
};
