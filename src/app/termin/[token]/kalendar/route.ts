import {
  appointmentCalendarFile,
  CALENDAR_CONTENT_TYPE,
  CALENDAR_FILE_NAME,
} from "@/lib/calendar-file";
import { manageAppointmentPath, manageAppointmentUrl } from "@/lib/manage-token";
import { loadManagedAppointment } from "@/lib/managed-appointment";
import { reportError } from "@/lib/report-error";
import { fetchSiteAppearanceByWorkspace } from "@/lib/site-appearance";

/** The appointment as a calendar file; anything else goes to its page. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const loaded = await loadManagedAppointment(token).catch((error) => {
    reportError("[termin] calendar", error);
    return null;
  });
  if (!loaded?.ok || !loaded.appointment.canAddToCalendar) {
    // Without a host, so the browser stays on the salon's own address.
    return new Response(null, {
      status: 303,
      headers: { Location: manageAppointmentPath(token) },
    });
  }

  const { appointment } = loaded;
  const salon = await fetchSiteAppearanceByWorkspace(loaded.workspaceId);
  return new Response(
    appointmentCalendarFile({
      id: loaded.appointmentId,
      salonName: appointment.salonName,
      serviceName: appointment.serviceName,
      staffName: appointment.staffName,
      startTime: appointment.startTime,
      endTime: appointment.endTime,
      address: salon.address,
      salonPhone: salon.contactPhone,
      manageUrl: await manageAppointmentUrl(token),
    }),
    {
      headers: {
        "Content-Type": CALENDAR_CONTENT_TYPE,
        "Content-Disposition": `inline; filename="${CALENDAR_FILE_NAME}"`,
        "Cache-Control": "private, no-store",
      },
    },
  );
}
