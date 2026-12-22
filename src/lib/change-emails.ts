import "server-only";

import {
  employeeName,
  linkedServiceIds,
  serviceNamesByIds,
} from "@/lib/appointment-services";
import { readSiteAppearance } from "@/lib/admin/catalog";
import { appointmentCalendarFile } from "@/lib/calendar-file";
import { getAppOrigin, manageAppointmentPath } from "@/lib/manage-token";
import {
  formatCancelledGuestEmail,
  formatChangeNotMadeEmail,
  formatMovedGuestEmail,
  formatRejectedGuestEmail,
  sendGuestEmail,
} from "@/lib/notify";
import type { MessageOutcome } from "@/lib/outbox-rules";
import type { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

/** How a message is sent, whatever it says. */
export type EmailDelivery = {
  /** The salon's own address; empty inside a request to the salon's site. */
  origin?: string;
  /** See emailKey. */
  key?: string;
  /** When the message was made, so a repeated one is the same to the letter. */
  madeAt?: number;
};

/** What the emails about a changed appointment say besides its time. */
const guestEmailContext = async (
  supabase: AdminClient,
  workspaceId: string,
  row: { id: string; serviceId: string; staffId: string | null },
  givenOrigin = "",
) => {
  const serviceIds = await linkedServiceIds(supabase, row.id, row.serviceId);
  const [staffName, appearance, serviceName, origin] = await Promise.all([
    employeeName(supabase, row.staffId),
    readSiteAppearance(workspaceId),
    serviceNamesByIds(supabase, serviceIds),
    givenOrigin.trim().replace(/\/+$/, "") || getAppOrigin(),
  ]);
  return {
    salon: appearance.salonName || "Salon",
    serviceName,
    staffName,
    salonPhone: appearance.contactPhone,
    address: appearance.address,
    bookingUrl: `${origin}/?rezervisi=1`,
    origin,
    /** Who the email is from and who gets the client's answer. */
    sender: {
      replyTo: appearance.contactEmail,
      fromName: appearance.salonName,
    },
  };
};

/**
 * Tells the client that the time they asked for is not theirs and that their
 * appointment stands as it was.
 */
export const sendChangeNotMadeEmail = async (
  supabase: AdminClient,
  workspaceId: string,
  appointmentId: string,
  input: {
    reason: "declined" | "expired";
    requestedStart: string;
  },
  { origin, key }: EmailDelivery = {},
): Promise<MessageOutcome> => {
  const { data: row, error } = await supabase
    .from("appointments")
    .select("service_id, staff_id, email, status, start_time, manage_token")
    .eq("id", appointmentId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const email = ((row?.email as string | null) ?? "").trim();
  // Cancelled or over in the meantime: there is no time that still stands.
  if (
    !row ||
    row.status !== "confirmed" ||
    new Date(row.start_time as string).getTime() <= Date.now()
  ) {
    return "obsolete";
  }
  if (!email) return "sent";
  const context = await guestEmailContext(
    supabase,
    workspaceId,
    {
      id: appointmentId,
      serviceId: row.service_id as string,
      staffId: (row.staff_id as string | null) ?? null,
    },
    origin,
  );
  const token = ((row.manage_token as string | null) ?? "").trim();
  return sendGuestEmail({
    to: email,
    subject: `${context.salon}: ostaje dosadašnji termin`,
    text: formatChangeNotMadeEmail({
      reason: input.reason,
      serviceName: context.serviceName,
      startTime: row.start_time as string,
      requestedStart: input.requestedStart,
      staffName: context.staffName,
      salonPhone: context.salonPhone,
      manageUrl: token
        ? `${context.origin}${manageAppointmentPath(token)}`
        : undefined,
    }),
    ...context.sender,
    key,
  });
};

/** Tells the client that the salon could not take their reservation. */
export const sendRejectedEmail = async (
  supabase: AdminClient,
  workspaceId: string,
  appointmentId: string,
  { origin, key }: EmailDelivery = {},
): Promise<MessageOutcome> => {
  const { data: row, error } = await supabase
    .from("appointments")
    .select("service_id, staff_id, email, start_time")
    .eq("id", appointmentId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!row) return "obsolete";
  const email = ((row.email as string | null) ?? "").trim();
  if (!email) return "sent";
  const context = await guestEmailContext(
    supabase,
    workspaceId,
    {
      id: appointmentId,
      serviceId: row.service_id as string,
      staffId: (row.staff_id as string | null) ?? null,
    },
    origin,
  );
  return sendGuestEmail({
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
    key,
  });
};

/**
 * Tells the client that the salon cancelled or moved their confirmed
 * appointment. The caller has already made the change and knows the client
 * should hear of it; the appointment is read as it stands now. Without an
 * email address there is nobody to write to, and that counts as sent.
 */
export const sendSalonChangeEmail = async (
  supabase: AdminClient,
  workspaceId: string,
  appointmentId: string,
  change: { kind: "cancelled" } | { kind: "moved"; previousStart: string },
  { origin, key, madeAt }: EmailDelivery = {},
): Promise<MessageOutcome> => {
  const { data: row, error } = await supabase
    .from("appointments")
    .select("service_id, staff_id, email, start_time, end_time, manage_token")
    .eq("id", appointmentId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const email = ((row?.email as string | null) ?? "").trim();
  if (!row) return "obsolete";
  if (!email) return "sent";
  const context = await guestEmailContext(
    supabase,
    workspaceId,
    {
      id: appointmentId,
      serviceId: row.service_id as string,
      staffId: (row.staff_id as string | null) ?? null,
    },
    origin,
  );
  const about = {
    serviceName: context.serviceName,
    startTime: row.start_time as string,
    staffName: context.staffName,
    salonPhone: context.salonPhone,
  };
  const token = ((row.manage_token as string | null) ?? "").trim();
  const manageUrl = token
    ? `${context.origin}${manageAppointmentPath(token)}`
    : undefined;
  return sendGuestEmail({
    to: email,
    ...(change.kind === "cancelled"
      ? {
          subject: `${context.salon}: termin je otkazan`,
          text: formatCancelledGuestEmail({
            ...about,
            bookingUrl: context.bookingUrl,
          }),
        }
      : {
          subject: `${context.salon}: termin je pomeren`,
          text: formatMovedGuestEmail({
            ...about,
            previousStart: change.previousStart,
            manageUrl,
          }),
          // Replaces the old time in the client's calendar.
          calendarFile: appointmentCalendarFile({
            ...about,
            id: appointmentId,
            salonName: context.salon,
            endTime: row.end_time as string,
            address: context.address,
            manageUrl,
            madeAt,
          }),
        }),
    ...context.sender,
    key,
  });
};
