import { after } from "next/server";
import { sendChangeNotMadeEmail } from "@/lib/change-emails";
import {
  recordAppointmentEvent,
  recordAppointmentEvents,
} from "@/lib/salon-events-data";
import { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

/**
 * Takes away the requests for another time that nobody answered: each client
 * keeps the appointment they had, and is told so by email.
 */
export const expireWaitingChanges = async (
  workspaceId?: string,
  supabase: AdminClient = createAdminClient(),
) => {
  const now = new Date().toISOString();
  let query = supabase
    .from("appointments")
    .delete()
    .eq("status", "pending")
    .not("change_of", "is", null)
    .or(`change_expires_at.lte.${now},start_time.lte.${now}`);
  if (workspaceId) query = query.eq("workspace_id", workspaceId);
  const { data, error } = await query.select(
    "workspace_id, change_of, start_time",
  );
  if (error) throw new Error(error.message);
  const expired = (data ?? []).map((row) => ({
    salon: row.workspace_id as string,
    appointmentId: row.change_of as string,
    requestedStart: row.start_time as string,
  }));
  if (expired.length === 0) return 0;

  await Promise.all(
    expired.map(({ salon, appointmentId, requestedStart }) =>
      recordAppointmentEvent(supabase, salon, appointmentId, "change_expired", {
        meta: { requestedStart },
      }),
    ),
  );
  // Whoever happened to open the page does not wait for the emails.
  after(async () => {
    // Loaded here, not at the top: staff-choice reaches back to this file.
    const { isRealSalon, salonOrigin } = await import("@/lib/staff-choice");
    for (const { salon, appointmentId, requestedStart } of expired) {
      if (!(await isRealSalon(supabase, salon))) continue;
      await sendChangeNotMadeEmail(supabase, salon, appointmentId, {
        reason: "expired",
        requestedStart,
        origin: await salonOrigin(supabase, salon),
      });
    }
  });
  return expired.length;
};

/** Reservations and requests that ran out of time without an answer. */
export const expireUnconfirmedAppointments = async (
  workspaceId?: string,
  supabase: AdminClient = createAdminClient(),
) => {
  let query = supabase
    .from("appointments")
    .update({ status: "cancelled" })
    .eq("status", "pending")
    .is("change_of", null)
    .lte("start_time", new Date().toISOString());
  if (workspaceId) query = query.eq("workspace_id", workspaceId);
  const [{ data, error }] = await Promise.all([
    query.select("id, workspace_id"),
    expireWaitingChanges(workspaceId, supabase),
  ]);
  if (error) throw new Error(error.message);

  // Usually nothing expired; when something did, each salon is told.
  const bySalon = new Map<string, string[]>();
  for (const row of data ?? []) {
    const salon = row.workspace_id as string;
    bySalon.set(salon, [...(bySalon.get(salon) ?? []), row.id as string]);
  }
  await Promise.all(
    [...bySalon].map(([salon, ids]) =>
      recordAppointmentEvents(supabase, salon, ids, "expired"),
    ),
  );
};
