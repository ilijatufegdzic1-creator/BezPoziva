import "server-only";

import { linkedServiceIds, serviceNamesByIds } from "@/lib/appointment-services";
import { readSiteAppearance } from "@/lib/admin/catalog";
import { appointmentCalendarFile } from "@/lib/calendar-file";
import { getAppOrigin, manageAppointmentPath } from "@/lib/manage-token";
import {
  formatCancelledGuestEmail,
  formatMovedGuestEmail,
  notifyGuestEmail,
} from "@/lib/notify";
import type { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

/** What the emails about a changed appointment say besides its time. */
export const guestEmailContext = async (
  supabase: AdminClient,
  workspaceId: string,
  row: { id: string; serviceId: string; staffId: string | null },
  /** The salon's own address; empty inside a request to the salon's site. */
  givenOrigin = "",
) => {
  const serviceIds = await linkedServiceIds(supabase, row.id, row.serviceId);
  const [{ data: employee }, appearance, serviceName, origin] =
    await Promise.all([
      row.staffId
        ? supabase
            .from("employees")
            .select("name")
            .eq("id", row.staffId)
            .maybeSingle()
        : { data: null },
      readSiteAppearance(workspaceId),
      serviceNamesByIds(supabase, serviceIds),
      givenOrigin.trim().replace(/\/+$/, "") || getAppOrigin(),
    ]);
  return {
    salon: appearance.salonName || "Salon",
    serviceName,
    staffName: (employee?.name as string | undefined) ?? undefined,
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
 * Tells the client that the salon cancelled or moved their confirmed
 * appointment. The caller has already made the change and knows the client
 * should hear of it; the appointment is read as it stands now. Without an
 * email address there is nobody to write to, and a failed send is ignored.
 */
export const sendSalonChangeEmail = async (
  supabase: AdminClient,
  workspaceId: string,
  appointmentId: string,
  change: { kind: "cancelled" } | { kind: "moved"; previousStart: string },
) => {
  try {
    const { data: row, error } = await supabase
      .from("appointments")
      .select("service_id, staff_id, email, start_time, end_time, manage_token")
      .eq("id", appointmentId)
      .eq("workspace_id", workspaceId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const email = ((row?.email as string | null) ?? "").trim();
    if (!row || !email) return;
    const context = await guestEmailContext(supabase, workspaceId, {
      id: appointmentId,
      serviceId: row.service_id as string,
      staffId: (row.staff_id as string | null) ?? null,
    });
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
    await notifyGuestEmail({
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
            }),
          }),
      ...context.sender,
    });
  } catch (error) {
    // The appointment is already changed.
    console.error("[change email]", error);
  }
};
