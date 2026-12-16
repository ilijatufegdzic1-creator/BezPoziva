import "server-only";

import { normalizePhone, todayInSalon } from "@/lib/booking";
import { fetchClientLoyalty, readLoyaltySettings, readSiteAppearance } from "@/lib/admin/catalog";
import { linkedServiceIds, serviceNamesByIds } from "@/lib/appointment-services";
import { APPOINTMENT_COLUMNS } from "@/lib/appointments-data";
import { expireUnconfirmedAppointments } from "@/lib/expire-pending";
import { type ClientLoyalty, loyaltyActiveOn } from "@/lib/loyalty";
import {
  createManageToken,
  manageAppointmentPath,
  manageAppointmentUrl,
} from "@/lib/manage-token";
import { formatConfirmedGuestEmail, notifyGuestEmail } from "@/lib/notify";
import type { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

export const NOT_PENDING_ERROR = "Rezervacija više nije na čekanju.";

export const SAME_START_ERROR =
  "Dva termina kod istog zaposlenog ne mogu da počnu u isto vreme. Pomerite početak za 5 minuta.";

/** Employees who do every one of the given services. */
export const employeeIdsOfferingAll = async (
  supabase: AdminClient,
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
    staffId: string;
    serviceIds: string[];
    manageToken: string;
    clientName: string;
    phone: string;
    email: string;
    startTime: string;
    note: string;
    origin?: string;
  },
) => {
  if (!input.email.trim()) return;
  try {
    const origin = input.origin?.trim().replace(/\/+$/, "") ?? "";
    const [{ data: employee }, appearance, serviceName, manageUrl, loyalty] =
      await Promise.all([
        supabase
          .from("employees")
          .select("name")
          .eq("id", input.staffId)
          .maybeSingle(),
        readSiteAppearance(workspaceId),
        serviceNamesByIds(supabase, input.serviceIds),
        origin
          ? `${origin}${manageAppointmentPath(input.manageToken)}`
          : manageAppointmentUrl(input.manageToken),
        guestEmailLoyalty(supabase, workspaceId, input.phone),
      ]);
    const salon = appearance.salonName || "Salon";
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
        staffName: (employee?.name as string | undefined) ?? undefined,
        manageUrl,
        loyalty,
      }),
      replyTo: appearance.contactEmail,
      fromName: appearance.salonName,
    });
  } catch {
    // The appointment is already saved.
  }
};

/**
 * Confirms a waiting reservation of one salon; the caller has already checked
 * who is asking. When it overlaps another appointment of the same employee
 * the answer carries `conflict`, and the caller may confirm it anyway with
 * `allowOverlap`. `needsStaff` means nobody is assigned and more than one
 * employee could take it.
 */
export const confirmPendingAppointment = async (
  supabase: AdminClient,
  workspaceId: string,
  appointmentId: string,
  options: {
    /** Who takes it, for a reservation booked as "first available". */
    staffId?: string;
    allowOverlap?: boolean;
    /** Email the client that it is confirmed. */
    sendEmail: boolean;
    /** See sendConfirmedEmail. */
    origin?: string;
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
  if (new Date(row.start_time as string).getTime() <= Date.now()) {
    await expireUnconfirmedAppointments(workspaceId, supabase);
    return {
      ok: false as const,
      error: "Termin je već počeo, rezervacija je otkazana.",
    };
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

  let assignedStaffId = (row.staff_id as string | null) ?? null;
  if (!assignedStaffId) {
    let nextStaffId = options.staffId?.trim() ?? "";
    if (!nextStaffId && offeringIds.length === 1) {
      nextStaffId = offeringIds[0] ?? "";
    }
    if (!nextStaffId) {
      return {
        ok: false as const,
        needsStaff: true as const,
        error: "Izaberite zaposlenog pre potvrde.",
      };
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
    .select("id, client_name, start_time, end_time")
    .eq("workspace_id", workspaceId)
    .eq("staff_id", assignedStaffId)
    .not("status", "in", "(cancelled,no_show)")
    .neq("id", appointmentId)
    .lt("start_time", row.end_time)
    .gt("end_time", row.start_time)
    .order("start_time")
    .limit(5);

  if (conflictError) return { ok: false as const, error: conflictError.message };
  if (conflicts && conflicts.length > 0) {
    const ownStart = new Date(row.start_time as string).getTime();
    const ownEnd = new Date(row.end_time as string).getTime();
    if (
      conflicts.some(
        (item) => new Date(item.start_time as string).getTime() === ownStart,
      )
    ) {
      return { ok: false as const, error: SAME_START_ERROR };
    }
    if (!options.allowOverlap) {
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
    }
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
  } = {
    status: "confirmed",
    manage_token: manageToken,
    client_reschedule_requested: false,
  };
  if (assignedStaffId !== row.staff_id) {
    patch.staff_id = assignedStaffId;
  }

  const { data: updated, error } = await supabase
    .from("appointments")
    .update(patch)
    .eq("id", appointmentId)
    .eq("workspace_id", workspaceId)
    .eq("status", "pending")
    .select("id");
  if (error) {
    return {
      ok: false as const,
      error: error.code === "23505" ? SAME_START_ERROR : error.message,
    };
  }
  if (!updated?.length) {
    return { ok: false as const, error: NOT_PENDING_ERROR };
  }

  if (options.sendEmail) {
    await sendConfirmedEmail(supabase, workspaceId, {
      staffId: assignedStaffId,
      serviceIds,
      manageToken,
      clientName: row.client_name as string,
      phone: row.phone as string,
      email: (row.email as string | null) ?? "",
      startTime: row.start_time as string,
      note: (row.note as string | null) ?? "",
      origin: options.origin,
    });
  }

  return { ok: true as const };
};
