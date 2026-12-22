import "server-only";

import {
  fetchClientLoyalty,
  readLoyaltySettings,
  readSiteAppearance,
} from "@/lib/admin/catalog";
import { employeeName, serviceNamesByIds } from "@/lib/appointment-services";
import { normalizePhone, todayInSalon } from "@/lib/booking";
import { appointmentCalendarFile } from "@/lib/calendar-file";
import type { EmailDelivery } from "@/lib/change-emails";
import { type ClientLoyalty, loyaltyActiveOn } from "@/lib/loyalty";
import {
  calendarPath,
  getAppOrigin,
  manageAppointmentPath,
} from "@/lib/manage-token";
import { formatConfirmedGuestEmail, sendGuestEmail } from "@/lib/notify";
import { reportError } from "@/lib/report-error";
import type { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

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
  } catch (error) {
    // The email goes without the line about rewards.
    reportError("[confirmed email] loyalty", error);
    return null;
  }
};

/**
 * The "your appointment is confirmed" email. Without an address there is
 * nobody to write to, and that counts as sent.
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
  },
  { origin: givenOrigin = "", key, madeAt }: EmailDelivery = {},
) => {
  if (!input.email.trim()) return "sent" as const;
  const origin =
    givenOrigin.trim().replace(/\/+$/, "") || (await getAppOrigin());
  const manageUrl = `${origin}${manageAppointmentPath(input.manageToken)}`;
  const [staffName, appearance, serviceName, loyalty] = await Promise.all([
    employeeName(supabase, input.staffId),
    readSiteAppearance(workspaceId),
    serviceNamesByIds(supabase, input.serviceIds),
    guestEmailLoyalty(supabase, workspaceId, input.phone),
  ]);
  const salon = appearance.salonName || "Salon";
  const place = {
    address: appearance.address,
    salonPhone: appearance.contactPhone,
  };
  return sendGuestEmail({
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
      madeAt,
    }),
    replyTo: appearance.contactEmail,
    fromName: appearance.salonName,
    key,
  });
};
