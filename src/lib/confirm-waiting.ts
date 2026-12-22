import "server-only";

import { after } from "next/server";
import { linkedServiceIds } from "@/lib/appointment-services";
import { confirmPendingAppointment } from "@/lib/confirm-appointment";
import { expireUnconfirmedAppointments } from "@/lib/expire-pending";
import { reportError } from "@/lib/report-error";
import { pickFreeStaff } from "@/lib/staff-choice";
import type { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

/**
 * Confirms every reservation still waiting, the moment a salon turns „Uvek
 * potvrdi“ on, the way a new booking would be confirmed from then on:
 * one booked for "first available" gets the free employee with the fewest
 * appointments that day, or stays without an employee when the owner picks
 * (`manualStaffChoice`). One that overlaps another appointment, or that
 * nobody is free for, stays on the list: that needs the owner's eye.
 */
export const confirmWaitingReservations = async (
  supabase: AdminClient,
  workspaceId: string,
  options: {
    manualStaffChoice: boolean;
    /** Email each client that it is confirmed. */
    sendEmail: boolean;
  },
) => {
  await expireUnconfirmedAppointments(workspaceId, supabase);
  const { data: rows, error } = await supabase
    .from("appointments")
    .select("id, service_id, staff_id, start_time, end_time")
    .eq("workspace_id", workspaceId)
    .eq("status", "pending")
    .order("start_time");
  if (error) throw new Error(error.message);

  let confirmed = 0;
  let left = 0;
  const emails: Array<() => Promise<unknown>> = [];
  // One at a time: each confirmation changes who is free for the next.
  for (const row of rows ?? []) {
    const id = row.id as string;
    try {
      let result = await confirmPendingAppointment(supabase, workspaceId, id, {
        sendEmail: options.sendEmail,
        emailQueue: emails,
        withoutStaff: options.manualStaffChoice,
      });
      if (!result.ok && "needsStaff" in result) {
        const serviceIds = await linkedServiceIds(
          supabase,
          id,
          row.service_id as string,
        );
        const staffId = await pickFreeStaff(supabase, workspaceId, {
          id,
          serviceIds,
          startTime: row.start_time as string,
          endTime: row.end_time as string,
        });
        if (staffId) {
          result = await confirmPendingAppointment(supabase, workspaceId, id, {
            staffId,
            sendEmail: options.sendEmail,
            emailQueue: emails,
          });
        }
      }
      if (result.ok) confirmed += 1;
      else left += 1;
    } catch (confirmError) {
      reportError("[confirm waiting]", confirmError);
      left += 1;
    }
  }
  if (emails.length > 0) {
    // After the response, and one by one: all at once the mail service would
    // refuse some of them.
    after(async () => {
      for (const send of emails) await send();
    });
  }
  return { confirmed, left };
};
