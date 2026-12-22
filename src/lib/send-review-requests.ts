import "server-only";

import { linkedServiceIds, serviceNamesByIds } from "@/lib/appointment-services";
import { holdClaim } from "@/lib/claim-lease";
import {
  REVIEW_DELAY_MAX_MS,
  REVIEW_REQUEST_GRACE_MS,
  isReviewRequestDue,
} from "@/lib/booking-rules";
import { createManageToken, manageAppointmentPath } from "@/lib/manage-token";
import { formatReviewGuestEmail, sendGuestEmail } from "@/lib/notify";
import { reportError } from "@/lib/report-error";
import {
  type ClientRemindersResult,
  EMAIL_RUN_BUDGET_MS,
  listClientSalons,
} from "@/lib/send-client-reminders";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllPages } from "@/lib/supabase/paginate";

export type ReviewRequestsResult = ClientRemindersResult;

const HOUR_MS = 60 * 60 * 1000;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** Where the client rates the appointment behind a manage token. */
export const reviewPath = (token: string) =>
  `${manageAppointmentPath(token)}/ocena`;

/**
 * Emails "rate us" to every client whose appointment ended as long ago as
 * its salon chose, in salons that have ratings on. Only appointments with an
 * employee are asked about, and never a cancelled or missed one. Each is
 * claimed (review_request_sent_at) before its email goes, so overlapping
 * runs never send it twice; a failed send is released and tried again on the
 * next run, unless the address itself is bad.
 */
export const sendDueReviewRequests = async (): Promise<ReviewRequestsResult> => {
  const admin = createAdminClient();
  const result: ReviewRequestsResult = {
    due: 0,
    sent: 0,
    failed: 0,
    rejected: 0,
  };
  const salons = (await listClientSalons(admin)).filter(
    (salon) => salon.reviews.enabled && salon.host,
  );
  if (salons.length === 0) return result;

  const salonById = new Map(salons.map((salon) => [salon.id, salon]));
  const now = Date.now();
  const rows = await fetchAllPages((from, to) =>
    admin
      .from("appointments")
      .select(
        "id, workspace_id, service_id, staff_id, email, start_time, end_time, manage_token",
      )
      .in("workspace_id", [...salonById.keys()])
      .in("status", ["confirmed", "completed"])
      .neq("email", "")
      .is("review_request_sent_at", null)
      .not("staff_id", "is", null)
      // The shortest delay is one hour, the longest a day plus the grace.
      .lte("end_time", new Date(now - HOUR_MS).toISOString())
      .gt(
        "end_time",
        new Date(
          now - REVIEW_DELAY_MAX_MS - REVIEW_REQUEST_GRACE_MS,
        ).toISOString(),
      )
      .order("end_time")
      .order("id")
      .range(from, to),
  );

  for (const row of rows) {
    if (Date.now() - now > EMAIL_RUN_BUDGET_MS) break;
    const salon = salonById.get(row.workspace_id as string);
    const email = text(row.email);
    if (!salon || !email) continue;
    if (
      !isReviewRequestDue({
        endMs: new Date(row.end_time as string).getTime(),
        nowMs: now,
        delayHours: salon.reviews.delayHours,
      })
    ) {
      continue;
    }
    result.due += 1;

    const claimedAt = new Date().toISOString();
    const endClaim = await holdClaim(admin, {
      workspaceId: salon.id,
      appointmentId: row.id as string,
      column: "review_request_sent_at",
      claimedAt,
    });
    // An appointment the owner entered by hand may have no link yet.
    const token = text(row.manage_token) || createManageToken();
    const { data: claimed, error: claimError } = await admin
      .from("appointments")
      .update({ review_request_sent_at: claimedAt, manage_token: token })
      .eq("id", row.id as string)
      .in("status", ["confirmed", "completed"])
      .is("review_request_sent_at", null)
      .select("id");
    if (claimError || !claimed?.length) {
      await endClaim();
      continue;
    }

    let outcome: Awaited<ReturnType<typeof sendGuestEmail>> = "failed";
    try {
      const [serviceIds, employee] = await Promise.all([
        linkedServiceIds(admin, row.id as string, row.service_id as string),
        admin
          .from("employees")
          .select("name")
          .eq("id", row.staff_id as string)
          .maybeSingle(),
      ]);
      const serviceName = await serviceNamesByIds(admin, serviceIds);
      const salonName = salon.name || "Salon";
      outcome = await sendGuestEmail({
        to: email,
        subject: `${salonName}: ocenite uslugu`,
        text: formatReviewGuestEmail({
          salonName,
          serviceName,
          startTime: row.start_time as string,
          staffName: text(employee.data?.name) || undefined,
          reviewUrl: `https://${salon.host}${reviewPath(token)}`,
        }),
        replyTo: salon.email,
        fromName: salon.name,
      });
    } catch (sendError) {
      reportError("[reviews] compose", sendError);
    }

    if (outcome !== "failed") {
      result[outcome] += 1;
      await endClaim();
      continue;
    }
    result.failed += 1;
    await admin
      .from("appointments")
      .update({ review_request_sent_at: null })
      .eq("id", row.id as string)
      .eq("review_request_sent_at", claimedAt);
    await endClaim();
  }

  return result;
};
