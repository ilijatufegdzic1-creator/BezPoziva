"use server";

import { after } from "next/server";
import {
  type AppointmentStatus,
  type BusyInterval,
  type Employee,
  BOOKING_FIELD_LIMITS,
  bookingHorizonMessage,
  combinedDuration,
  employeesOfferingAll,
  employeeCanTake,
  formatTime,
  getAvailableSlots,
  hoursFromRows,
  isValidEmail,
  isValidPhone,
  isWithinBookingHorizon,
  lastBookableDate,
  mapServiceRow,
  normalizePhone,
  SERVICE_SELECT_COLUMNS,
  toDateKey,
  todayHoursLine,
  todayInSalon,
} from "@/lib/booking";
import {
  BOOKING_PAUSED_FOR_CLIENT_MESSAGE,
  clientPhoneKey,
  isBookingPaused,
} from "@/lib/booking-rules";
import { bookingRefusal } from "@/lib/booking-refusal";
import { countNoShows, readBookingRules } from "@/lib/booking-rules-data";
import { loyaltyActiveOn, loyaltySettingsFromRow } from "@/lib/loyalty";
import { expireUnconfirmedAppointments } from "@/lib/expire-pending";
import { reportError } from "@/lib/report-error";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllPages } from "@/lib/supabase/paginate";
import {
  dayWindow,
  mapStaffSchedule,
  STAFF_SCHEDULE_COLUMNS,
} from "@/lib/scheduling";
import { cachedForWorkspace } from "@/lib/public-cache";
import { fetchSalonOptions, readSalonOptions } from "@/lib/salon-options-data";
import {
  fetchPublicSiteAppearance,
  fetchPublicSiteRows,
} from "@/lib/site-appearance";
import { siteAssetUrl } from "@/lib/theme";
import { getPublicWorkspaceId } from "@/lib/workspace";
import { demoVisitorContact } from "@/lib/demo-booking";
import { getAppOrigin } from "@/lib/manage-token";
import { deliverMessage } from "@/lib/outbox";
import { recordAppointmentEvent } from "@/lib/salon-events-data";
import { getSiteWorkspace } from "@/lib/tenant";
import { consumeRateLimit, RATE_LIMITED_MESSAGE } from "@/lib/rate-limit";

/** How long a chosen time stays good while the visitor fills in the form. */
const SLOT_GRACE_MS = 10 * 60_000;

const APPOINTMENT_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type AdminClient = ReturnType<typeof createAdminClient>;

/**
 * Busy intervals from now to the last day the salon lets clients book, or of
 * one day only.
 */
const loadBusyIntervals = async (
  admin: AdminClient,
  workspaceId: string,
  onlyDay?: string,
): Promise<BusyInterval[]> => {
  const { from: fromIso, to: toIso } = onlyDay
    ? dayWindow(onlyDay)
    : {
        from: new Date().toISOString(),
        to: dayWindow(
          lastBookableDate(
            undefined,
            (await fetchSalonOptions(workspaceId)).rules.horizon,
          ),
        ).to,
      };
  const rows = await fetchAllPages((from, to) =>
    admin
      .from("appointments")
      .select("staff_id, start_time, end_time, status")
      .eq("workspace_id", workspaceId)
      .not("status", "in", "(cancelled,no_show)")
      .gt("end_time", fromIso)
      .lt("start_time", toIso)
      .order("start_time")
      .order("id")
      .range(from, to),
  );
  return rows.map((item) => ({
    staffId: (item.staff_id as string | null) ?? null,
    startTime: item.start_time as string,
    endTime: item.end_time as string,
    status: item.status as AppointmentStatus,
  }));
};

/** Closed days from today on; past ones cannot affect a booking. */
const loadClosedDays = async (admin: AdminClient, workspaceId: string) => {
  const { data, error } = await admin
    .from("salon_closed_days")
    .select("closed_date")
    .eq("workspace_id", workspaceId)
    .gte("closed_date", todayInSalon());
  if (error) throw new Error(error.message);
  return (data ?? [])
    .map((item) => String(item.closed_date).slice(0, 10))
    .sort();
};

/** Staff with hours and services, the service list and salon hours. */
const loadCatalogRows = async (workspaceId: string) => {
  const admin = createAdminClient();
  const [
    { data: staffRows, error: staffError },
    { data: serviceRows, error: servicesError },
    { data: salonRows, error: salonError },
  ] = await Promise.all([
    admin
      .from("employees")
      .select(STAFF_SCHEDULE_COLUMNS)
      .eq("workspace_id", workspaceId)
      .is("archived_at", null)
      .order("created_at"),
    admin
      .from("services")
      .select(SERVICE_SELECT_COLUMNS)
      .eq("workspace_id", workspaceId)
      .is("archived_at", null)
      .order("sort_order")
      .order("created_at"),
    admin
      .from("salon_hours")
      .select("day, enabled, start_time, end_time, break_start, break_end")
      .eq("workspace_id", workspaceId),
  ]);
  if (staffError) throw new Error(staffError.message);
  if (servicesError) throw new Error(servicesError.message);
  if (salonError) throw new Error(salonError.message);
  return {
    staffRows: (staffRows ?? []) as unknown[],
    serviceRows: (serviceRows ?? []) as Parameters<typeof mapServiceRow>[0][],
    salonRows: (salonRows ?? []) as Parameters<typeof mapStaffSchedule>[1],
  };
};

/**
 * `cached` reads staff, services and hours from the per-workspace cache;
 * busy slots and closed days are always read fresh. Booking validation passes
 * `cached: false` so a slot is never checked against stale working hours.
 *
 * `availability: false` leaves busy slots and closed days out (empty lists):
 * the landing view shows neither, so the home page does not wait for them.
 * `onlyDay` reads the busy slots of that day alone, enough to check one slot.
 */
const loadBookingCatalog = async (
  workspaceId: string,
  {
    cached,
    availability = true,
    onlyDay,
  }: { cached: boolean; availability?: boolean; onlyDay?: string },
) => {
  const admin = createAdminClient();
  const [rows, appointments, closedDays] = await Promise.all([
    cached
      ? cachedForWorkspace("booking-catalog", workspaceId, () =>
          loadCatalogRows(workspaceId),
        )
      : loadCatalogRows(workspaceId),
    availability ? loadBusyIntervals(admin, workspaceId, onlyDay) : [],
    availability ? loadClosedDays(admin, workspaceId) : [],
  ]);

  return {
    employees: mapStaffSchedule(
      rows.staffRows,
      rows.salonRows,
    ) satisfies Employee[],
    services: rows.serviceRows.map((row) => mapServiceRow(row)),
    appointments,
    closedDays,
    // Empty for a salon that has not set its hours: no row, nothing to say.
    salonHours: rows.salonRows?.length ? hoursFromRows(rows.salonRows) : [],
  };
};

/** Whether the salon marked this one day as closed; false when unreadable. */
const isClosedOn = async (workspaceId: string, dateKey: string) => {
  const { data, error } = await createAdminClient()
    .from("salon_closed_days")
    .select("closed_date")
    .eq("workspace_id", workspaceId)
    .eq("closed_date", dateKey)
    .limit(1);
  return !error && (data ?? []).length > 0;
};

/**
 * The parts of the booking snapshot that change while a visitor is booking.
 * Refreshing slots needs only these, not services, staff or appearance.
 */
export const getBookingAvailability = async () => {
  const workspaceId = await getPublicWorkspaceId();
  const admin = createAdminClient();
  const [appointments, closedDays] = await Promise.all([
    loadBusyIntervals(admin, workspaceId),
    loadClosedDays(admin, workspaceId),
  ]);
  return { appointments, closedDays };
};

/** Shown instead of the booking steps while a salon's booking is paused. */
const BOOKING_PAUSED_MESSAGE =
  "Online zakazivanje trenutno nije dostupno. Pozovite salon da zakažete termin.";

/**
 * Everything the public home page and the booking flow need. Pass
 * `withAvailability: false` when only the landing view is shown: busy slots
 * and closed days then come later from getBookingAvailability, and
 * `availabilityLoaded` tells the client it still has to ask for them.
 */
export const getBookingSnapshot = async ({
  withAvailability = true,
}: { withAvailability?: boolean } = {}) => {
  const workspaceId = await getPublicWorkspaceId();
  const today = todayInSalon();
  const [
    site,
    { salonHours, ...catalog },
    appearance,
    siteRows,
    closedToday,
    options,
  ] = await Promise.all([
      getSiteWorkspace(),
      loadBookingCatalog(workspaceId, {
        cached: true,
        availability: withAvailability,
      }),
      fetchPublicSiteAppearance(),
      // Same cached row the appearance comes from, so loyalty costs no query.
      fetchPublicSiteRows(workspaceId).catch((error) => {
        reportError("[booking] site rows", error);
        return null;
      }),
      // With availability the closed days are read anyway; the landing view
      // asks only about today, for its line under the salon's name.
      withAvailability
        ? null
        : isClosedOn(workspaceId, today).catch((error) => {
            reportError("[booking] closed today", error);
            return false;
          }),
      fetchSalonOptions(workspaceId),
    ]);

  const loyaltySettings = siteRows
    ? loyaltySettingsFromRow(siteRows.settings)
    : null;
  const loyalty =
    loyaltySettings && loyaltyActiveOn(loyaltySettings, today)
      ? loyaltySettings
      : null;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

  return {
    ...catalog,
    // A face beside each name where the visitor chooses who they come to.
    employees: catalog.employees.map((employee) => ({
      ...employee,
      photoUrl: siteAssetUrl(employee.photoPath, supabaseUrl),
    })),
    availabilityLoaded: withAvailability,
    promoUrl: appearance.promoActive ? appearance.promoUrl : null,
    promoText: appearance.promoActive ? appearance.promoText : "",
    promoDeals: appearance.promoActive ? appearance.promoDeals : [],
    promoActive: appearance.promoActive,
    contactPhone: appearance.contactPhone,
    address: appearance.address,
    /** „Danas 09:00 – 18:00“ for the landing view. */
    todayLine: todayHoursLine(
      salonHours,
      today,
      closedToday ?? (catalog.closedDays as string[]).includes(today),
    ),
    salonName: appearance.salonName,
    allowMultiService: appearance.allowMultiService,
    /** Which times are offered, and how far ahead. */
    slotRules: options.rules,
    instagramUrl: options.links.instagramUrl,
    heroUrl: appearance.heroUrl,
    aboutVisible: appearance.aboutVisible,
    loyalty,
    /** One of our demos: it carries the "want a site like this?" offer. */
    isDemo: site.kind === "canonical",
    /** Set while the salon's subscription is paused; nothing can be booked. */
    bookingPausedMessage: site.status === "active" ? "" : BOOKING_PAUSED_MESSAGE,
  };
};

export type BookingSnapshot = Awaited<ReturnType<typeof getBookingSnapshot>>;

/**
 * Whether the salon's rule keeps this phone number from booking online: it
 * has missed as many appointments as the salon allows. Only the salon's own
 * rule is read unless it is on, so most bookings pay one small query.
 */
const pausedForNoShows = async (workspaceId: string, phone: string) => {
  const admin = createAdminClient();
  const rules = await readBookingRules(admin, workspaceId);
  if (!rules.noShowPauseEnabled) return false;
  return isBookingPaused(
    rules,
    await countNoShows(admin, workspaceId, clientPhoneKey(phone)),
  );
};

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
  if (input.website?.trim()) return { ok: true as const, confirmed: false };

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
  if (!isValidPhone(phone)) {
    return { ok: false as const, error: "Unesite ispravan broj telefona." };
  }
  if (!isValidEmail(email)) {
    return { ok: false as const, error: "Unesite ispravan email." };
  }
  const site = await getSiteWorkspace();
  if (site.status !== "active") {
    return { ok: false as const, error: BOOKING_PAUSED_MESSAGE };
  }
  const start = new Date(input.startTime);
  if (Number.isNaN(start.getTime())) {
    return { ok: false as const, error: "Neispravan termin." };
  }
  if (start.getTime() <= Date.now()) {
    return { ok: false as const, error: "Termin više nije dostupan." };
  }

  // The rate limit check and the catalog load are independent, so they run
  // side by side; the booking itself is written only after both pass.
  const loadCatalog = async () => {
    try {
      const id = await getPublicWorkspaceId();
      await expireUnconfirmedAppointments(id);
      const [catalog, paused, { rules }] = await Promise.all([

        loadBookingCatalog(id, { cached: false, onlyDay: toDateKey(start) }),
        pausedForNoShows(id, phone),
        readSalonOptions(id),
      ]);
      return { workspaceId: id, catalog, paused, rules };
    } catch (error) {
      reportError("[createAppointment] catalog", error);
      return null;
    }
  };
  const [allowed, loaded] = await Promise.all([
    // Counted per salon: people on one network (a mobile provider, an office)
    // share an address, and booking at one salon must not use up another's.
    consumeRateLimit(`booking:${site.id}`, 10, 60 * 60),
    loadCatalog(),
  ]);
  if (!allowed) {
    return { ok: false as const, error: RATE_LIMITED_MESSAGE };
  }
  if (!loaded?.workspaceId) {
    return { ok: false as const, error: "Greška pri proveri termina." };
  }
  const { workspaceId, catalog, rules } = loaded;
  if (!isWithinBookingHorizon(toDateKey(start), undefined, rules.horizon)) {
    return { ok: false as const, error: bookingHorizonMessage(rules.horizon) };
  }
  if (loaded.paused) {
    return { ok: false as const, error: BOOKING_PAUSED_FOR_CLIENT_MESSAGE };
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
  const isOffered = (now: number) =>
    getAvailableSlots({
      service: bookingService,
      date,
      employees: catalog.employees,
      appointments: catalog.appointments,
      staffId,
      closedDays: catalog.closedDays,
      requiredServiceIds: requestedIds,
      services: catalog.services,
      rules,
      now,
    }).includes(slot);

  // Also as it was a few minutes ago: the time was still offered when it was
  // chosen, and the details take a while to fill in. That it has not begun
  // is checked above.
  if (!isOffered(Date.now()) && !isOffered(Date.now() - SLOT_GRACE_MS)) {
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
  // Anyone can open a demo's admin, so a demo never keeps the real contact
  // and nobody is told about the booking.
  const isDemo = site.kind === "canonical";
  const contact = isDemo
    ? demoVisitorContact(appointmentId)
    : { phone: normalizePhone(phone) || phone, email };
  const { error } = await admin.rpc("book_appointment", {
    p_id: appointmentId,
    p_workspace_id: workspaceId,
    p_client_name: clientName,
    p_phone: contact.phone,
    p_email: contact.email,
    p_service_id: primary.id,
    p_service_ids: selectedServices.map((item) => item.id),
    p_staff_id: staffId,
    p_start: start.toISOString(),
    p_end: end.toISOString(),
    p_note: note,
    p_candidate_ids: candidates.map((item) => item.id),
  });

  if (error) {
    const refusal = bookingRefusal(error);
    if (refusal) return refusal;
    reportError("[createAppointment] book_appointment", error);
    return {
      ok: false as const,
      error: "Rezervacija nije uspela. Pokušajte ponovo.",
    };
  }

  // A salon with „Uvek potvrdi“ on had it confirmed by the database.
  const { data: saved, error: savedError } = await admin
    .from("appointments")
    .select("status")
    .eq("id", appointmentId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (savedError) reportError("[createAppointment] read back", savedError);
  const confirmed = saved?.status === "confirmed";
  const origin = await getAppOrigin();
  const about = { workspaceId, appointmentId, origin };
  after(() =>
    Promise.all([
      recordAppointmentEvent(
        admin,
        workspaceId,
        appointmentId,
        confirmed ? "booked_confirmed" : "booked",
      ),
      ...(isDemo
        ? []
        : [
            // With buttons to confirm it, or to pick the employee.
            deliverMessage(admin, { kind: "telegram_booking", data: {}, ...about }),
            // Dropped by itself if it turns out to be waiting after all.
            ...(confirmed || savedError
              ? [deliverMessage(admin, { kind: "email_confirmed", data: {}, ...about })]
              : []),
          ]),
    ]),
  );
  return { ok: true as const, confirmed };
};
