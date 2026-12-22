import "server-only";

import { linkedServiceIds, serviceNamesByIds } from "@/lib/appointment-services";
import { holdClaim } from "@/lib/claim-lease";
import { formatTelegramBooking } from "@/lib/notify";
import { reportError } from "@/lib/report-error";
import { notifySalonTelegram } from "@/lib/salon-notify";
import { salonOrigin, staffChoicesFor } from "@/lib/staff-choice";
import { isStaffReminderDue, STAFF_REMINDER_LEAD_MS } from "@/lib/staff-reminder";
import { createAdminClient } from "@/lib/supabase/admin";
import { STAFF_REMINDER_TITLE, staffChoiceKeyboard } from "@/lib/telegram-actions";

export type StaffRemindersResult = {
  due: number;
  sent: number;
  failed: number;
};

/**
 * Telegram reminder to pick an employee, two hours before every confirmed
 * appointment that still has none (a salon with „Uvek potvrdi“ and
 * „Zaposlenog biram sam“ on). Each appointment is claimed
 * (staff_reminder_sent_at) before its message goes, so overlapping runs
 * never send it twice; a failed send is released and tried again on the next
 * run. A salon with no Telegram chat keeps the claim: there is nobody to
 * remind, now or ten minutes later.
 */
export const sendDueStaffReminders = async (): Promise<StaffRemindersResult> => {
  const admin = createAdminClient();
  const result: StaffRemindersResult = { due: 0, sent: 0, failed: 0 };
  const now = Date.now();
  const { data: rows, error } = await admin
    .from("appointments")
    .select(
      "id, workspace_id, client_name, phone, email, service_id, start_time, end_time, note, confirmed_at",
    )
    .eq("status", "confirmed")
    .is("staff_id", null)
    .is("staff_reminder_sent_at", null)
    .gt("start_time", new Date(now).toISOString())
    .lte("start_time", new Date(now + STAFF_REMINDER_LEAD_MS).toISOString())
    .order("start_time")
    .limit(200);
  if (error) throw new Error(error.message);

  const origins = new Map<string, string>();
  for (const row of rows ?? []) {
    const id = row.id as string;
    const workspaceId = row.workspace_id as string;
    const startTime = row.start_time as string;
    const confirmedAt =
      typeof row.confirmed_at === "string" ? row.confirmed_at.trim() : "";
    if (
      !isStaffReminderDue({
        startMs: new Date(startTime).getTime(),
        confirmedAtMs: confirmedAt ? new Date(confirmedAt).getTime() : null,
        nowMs: now,
      })
    ) {
      continue;
    }
    result.due += 1;

    // Claim it; it must still be as read above, so one that was moved or
    // given an employee in between is not reminded about.
    const claimedAt = new Date().toISOString();
    const endClaim = await holdClaim(admin, {
      workspaceId,
      appointmentId: id,
      column: "staff_reminder_sent_at",
      claimedAt,
    });
    const { data: claimed, error: claimError } = await admin
      .from("appointments")
      .update({ staff_reminder_sent_at: claimedAt })
      .eq("id", id)
      .eq("status", "confirmed")
      .eq("start_time", startTime)
      .is("staff_id", null)
      .is("staff_reminder_sent_at", null)
      .select("id");
    if (claimError || !claimed?.length) {
      await endClaim();
      continue;
    }

    let outcome: Awaited<ReturnType<typeof notifySalonTelegram>> = "failed";
    try {
      if (!origins.has(workspaceId)) {
        origins.set(workspaceId, await salonOrigin(admin, workspaceId));
      }
      const serviceIds = await linkedServiceIds(
        admin,
        id,
        row.service_id as string,
      );
      const [serviceName, choices] = await Promise.all([
        serviceNamesByIds(admin, serviceIds),
        staffChoicesFor(admin, workspaceId, {
          id,
          serviceIds,
          startTime,
          endTime: row.end_time as string,
        }),
      ]);
      outcome = await notifySalonTelegram(
        workspaceId,
        "staff_pick",
        formatTelegramBooking(STAFF_REMINDER_TITLE, {
          clientName: row.client_name as string,
          phone: (row.phone as string | null) ?? "",
          email: (row.email as string | null) ?? "",
          serviceName,
          startTime,
          note: (row.note as string | null) ?? "",
        }),
        staffChoiceKeyboard(id, choices, origins.get(workspaceId) ?? ""),
      );
    } catch (sendError) {
      reportError("[staff reminders] send", sendError);
    }

    if (outcome === "sent") {
      result.sent += 1;
    } else if (outcome === "failed") {
      result.failed += 1;
      await admin
        .from("appointments")
        .update({ staff_reminder_sent_at: null })
        .eq("id", id)
        .is("staff_id", null);
    }
    await endClaim();
  }
  return result;
};
