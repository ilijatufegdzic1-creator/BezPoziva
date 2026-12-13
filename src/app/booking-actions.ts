"use server";

import { after } from "next/server";
import {
  type AppointmentStatus,
  type BusyInterval,
  type Employee,
  addCalendarDays,
  BOOKING_FIELD_LIMITS,
  BOOKING_HORIZON_MESSAGE,
  bookableSalonHours,
  clampHoursToSalon,
  combinedDuration,
  combinedServiceName,
  employeesOfferingAll,
  employeeCanTake,
  formatTime,
  getAvailableSlots,
  hoursForEmployee,
  isValidEmail,
  isWithinBookingHorizon,
  lastBookableDate,
  mapServiceRow,
  normalizePhone,
  SERVICE_SELECT_COLUMNS,
  serviceIdsByEmployee,
  toDateKey,
  toDateTime,
  todayInSalon,
} from "@/lib/booking";
import {
  LOYALTY_SETTINGS_COLUMNS,
  type LoyaltySettingsRow,
  loyaltyActiveOn,
  loyaltySettingsFromRow,
} from "@/lib/loyalty";
import { expireUnconfirmedAppointments } from "@/lib/expire-pending";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllPages } from "@/lib/supabase/paginate";
import { fetchPublicSiteAppearance } from "@/lib/site-appearance";
import { getPublicWorkspaceId, isCanonicalWorkspace } from "@/lib/workspace";
import { formatTelegramBooking, notifyAdminTelegram } from "@/lib/notify";
import { consumeRateLimit, RATE_LIMITED_MESSAGE } from "@/lib/rate-limit";

const APPOINTMENT_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const loadBookingCatalog = async (workspaceId: string) => {
  const admin = createAdminClient();
  const nowIso = new Date().toISOString();
  const horizonEndIso = toDateTime(
    addCalendarDays(lastBookableDate(), 1),
    "00:00",
  ).toISOString();
  const { data: employees, error: employeeError } = await admin
    .from("employees")
    .select("id, name")
    .eq("workspace_id", workspaceId)
    .order("created_at");
  if (employeeError) throw new Error(employeeError.message);
  const employeeIds = (employees ?? []).map((item) => item.id as string);
  const [
    hoursResult,
    linksResult,
    { data: services, error: servicesError },
    appointments,
    { data: closedRows, error: closedError },
    { data: salonRows, error: salonError },
  ] = await Promise.all([
    employeeIds.length === 0
      ? Promise.resolve({ data: [], error: null })
      : admin
          .from("employee_hours")
          .select("employee_id, day, enabled, start_time, end_time")
          .in("employee_id", employeeIds),
    employeeIds.length === 0
      ? Promise.resolve({ data: [], error: null })
      : admin
          .from("employee_services")
          .select("employee_id, service_id")
          .in("employee_id", employeeIds),
    admin
      .from("services")
      .select(SERVICE_SELECT_COLUMNS)
      .eq("workspace_id", workspaceId)
      .order("sort_order")
      .order("created_at"),
    fetchAllPages((from, to) =>
      admin
        .from("appointments")
        .select("staff_id, start_time, end_time, status")
        .eq("workspace_id", workspaceId)
        .not("status", "in", "(cancelled,no_show)")
        .gte("end_time", nowIso)
        .lt("start_time", horizonEndIso)
        .order("start_time")
        .order("id")
        .range(from, to),
    ),
    admin
      .from("salon_closed_days")
      .select("closed_date")
      .eq("workspace_id", workspaceId),
    admin
      .from("salon_hours")
      .select("day, enabled, start_time, end_time")
      .eq("workspace_id", workspaceId),
  ]);

  if (hoursResult.error) throw new Error(hoursResult.error.message);
  if (linksResult.error) throw new Error(linksResult.error.message);
  if (servicesError) throw new Error(servicesError.message);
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
    appointments: appointments.map((item) => ({
      staffId: (item.staff_id as string | null) ?? null,
      startTime: item.start_time as string,
      endTime: item.end_time as string,
      status: item.status as AppointmentStatus,
    })) satisfies BusyInterval[],
    closedDays: (closedRows ?? [])
      .map((item) => String(item.closed_date).slice(0, 10))
      .sort(),
  };
};

export const getBookingSnapshot = async () => {
  const workspaceId = await getPublicWorkspaceId();
  const admin = createAdminClient();
  const [catalog, appearance, loyaltyResult] = await Promise.all([
    loadBookingCatalog(workspaceId),
    fetchPublicSiteAppearance(),
    admin
      .from("site_settings")
      .select(LOYALTY_SETTINGS_COLUMNS)
      .eq("workspace_id", workspaceId)
      .maybeSingle(),
  ]);

  const loyaltySettings = loyaltyResult.error
    ? null
    : loyaltySettingsFromRow(loyaltyResult.data as LoyaltySettingsRow | null);
  const loyalty =
    loyaltySettings && loyaltyActiveOn(loyaltySettings, todayInSalon())
      ? loyaltySettings
      : null;

  return {
    ...catalog,
    promoUrl: appearance.promoActive ? appearance.promoUrl : null,
    promoText: appearance.promoActive ? appearance.promoText : "",
    promoDeals: appearance.promoActive ? appearance.promoDeals : [],
    promoActive: appearance.promoActive,
    contactPhone: appearance.contactPhone,
    address: appearance.address,
    salonName: appearance.salonName,
    allowMultiService: appearance.allowMultiService,
    heroUrl: appearance.heroUrl,
    aboutVisible: appearance.aboutVisible,
    loyalty,
  };
};

export type BookingSnapshot = Awaited<ReturnType<typeof getBookingSnapshot>>;

export const createAppointment = async (input: {
  id?: string;
  clientName: string;
  phone: string;
  email: string;
  serviceId: string;
  serviceIds?: string[];
  staffId: string | null;
  startTime: string;
  endTime: string;
  note: string;
  website?: string;
}) => {
  if (input.website?.trim()) return { ok: true as const };

  const clientName = input.clientName.trim();
  const phone = input.phone.trim();
  const email = input.email.trim();
  const note = input.note.trim();
  if (!clientName || !phone || !email) {
    return { ok: false as const, error: "Popunite ime, telefon i email." };
  }
  if (
    clientName.length > BOOKING_FIELD_LIMITS.clientName ||
    phone.length > BOOKING_FIELD_LIMITS.phone ||
    email.length > BOOKING_FIELD_LIMITS.email ||
    note.length > BOOKING_FIELD_LIMITS.note
  ) {
    return { ok: false as const, error: "Neko polje je predugačko." };
  }
  if (!isValidEmail(email)) {
    return { ok: false as const, error: "Unesite ispravan email." };
  }
  if (!(await consumeRateLimit("booking", 10, 60 * 60))) {
    return { ok: false as const, error: RATE_LIMITED_MESSAGE };
  }

  const start = new Date(input.startTime);
  if (Number.isNaN(start.getTime())) {
    return { ok: false as const, error: "Neispravan termin." };
  }
  if (start.getTime() <= Date.now()) {
    return { ok: false as const, error: "Termin više nije dostupan." };
  }
  if (!isWithinBookingHorizon(toDateKey(start))) {
    return { ok: false as const, error: BOOKING_HORIZON_MESSAGE };
  }

  let catalog;
  let workspaceId;
  try {
    workspaceId = await getPublicWorkspaceId();
    await expireUnconfirmedAppointments(workspaceId);
    catalog = await loadBookingCatalog(workspaceId);
  } catch (error) {
    console.error("[createAppointment] catalog", error);
    return { ok: false as const, error: "Greška pri proveri termina." };
  }

  if (!workspaceId) {
    return { ok: false as const, error: "Greška pri proveri termina." };
  }

  const requestedIds = [
    ...new Set(
      (input.serviceIds && input.serviceIds.length > 0
        ? input.serviceIds
        : [input.serviceId]
      ).filter(Boolean),
    ),
  ];
  const selectedServices = requestedIds
    .map((id) => catalog.services.find((item) => item.id === id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
  if (selectedServices.length === 0 || selectedServices.length !== requestedIds.length) {
    return { ok: false as const, error: "Nepoznata usluga." };
  }

  const primary = selectedServices[0];
  if (!primary) return { ok: false as const, error: "Nepoznata usluga." };
  const duration = combinedDuration(selectedServices);
  const bookingService = { ...primary, duration };

  const staffId =
    input.staffId ??
    (catalog.employees.length === 1 ? (catalog.employees[0]?.id ?? null) : null);

  if (staffId && !catalog.employees.some((item) => item.id === staffId)) {
    return { ok: false as const, error: "Nepoznat zaposleni." };
  }

  const offering = employeesOfferingAll(catalog.employees, requestedIds);
  if (offering.length === 0) {
    return {
      ok: false as const,
      error:
        "Nijedan zaposleni ne radi sve izabrane usluge. Skinite kombinaciju ili izaberite drugog zaposlenog.",
    };
  }
  if (staffId && !offering.some((item) => item.id === staffId)) {
    return {
      ok: false as const,
      error: "Zaposleni ne radi sve izabrane usluge.",
    };
  }

  const end = new Date(start.getTime() + duration * 60 * 1000);
  const date = toDateKey(start);
  const slot = formatTime(start);
  const available = getAvailableSlots({
    service: bookingService,
    date,
    employees: catalog.employees,
    appointments: catalog.appointments,
    staffId,
    closedDays: catalog.closedDays,
    requiredServiceIds: requestedIds,
  });

  if (!available.includes(slot)) {
    return { ok: false as const, error: "Termin više nije slobodan." };
  }

  const admin = createAdminClient();
  const appointmentId =
    input.id && APPOINTMENT_ID_RE.test(input.id)
      ? input.id
      : crypto.randomUUID();
  const candidates = offering.filter((employee) =>
    employeeCanTake(employee, date, start, end),
  );
  const { error } = await admin.rpc("book_appointment", {
    p_id: appointmentId,
    p_workspace_id: workspaceId,
    p_client_name: clientName,
    p_phone: normalizePhone(phone) || phone,
    p_email: email,
    p_service_id: primary.id,
    p_service_ids: selectedServices.map((item) => item.id),
    p_staff_id: staffId,
    p_start: start.toISOString(),
    p_end: end.toISOString(),
    p_note: note,
    p_candidate_ids: candidates.map((item) => item.id),
  });

  if (error) {
    const text = `${error.message} ${error.details ?? ""}`;
    if (error.code === "P0001" || text.includes("slot_taken")) {
      return { ok: false as const, error: "Termin više nije slobodan." };
    }
    const duplicate = error.code === "23505";
    const sameRequest =
      duplicate &&
      /appointments_pkey|appointments_email_start_active_key/i.test(text);
    if (sameRequest) return { ok: true as const };
    if (duplicate) {
      return { ok: false as const, error: "Termin više nije slobodan." };
    }
    console.error("[createAppointment] book_appointment", error);
    return {
      ok: false as const,
      error: "Rezervacija nije uspela. Pokušajte ponovo.",
    };
  }

  const staffName =
    catalog.employees.find((item) => item.id === staffId)?.name ?? "Prvi slobodni";
  if (workspaceId && isCanonicalWorkspace(workspaceId)) {
    after(() =>
      notifyAdminTelegram(
        formatTelegramBooking("Nova rezervacija — čeka potvrdu", {
          clientName,
          phone,
          email,
          serviceName: combinedServiceName(selectedServices),
          startTime: start.toISOString(),
          note,
          staffName,
        }),
      ),
    );
  }

  return { ok: true as const };
};
