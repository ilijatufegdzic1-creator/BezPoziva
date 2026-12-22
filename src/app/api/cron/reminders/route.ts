import { expireWaitingChanges } from "@/lib/expire-pending";
import { markJobDone } from "@/lib/job-runs";
import { reportError } from "@/lib/report-error";
import { sendDueClientReminders } from "@/lib/send-client-reminders";
import { sendDueReviewRequests } from "@/lib/send-review-requests";
import { sendDueStaffReminders } from "@/lib/send-staff-reminders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const isAuthorized = (request: Request) => {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const header = request.headers.get("authorization")?.trim() ?? "";
  return header === `Bearer ${secret}`;
};

/**
 * Every 10 minutes: email reminders to clients whose appointment reached its
 * reminder time, Telegram reminders to owners to pick an employee for a
 * confirmed appointment that starts within two hours and still has none, and
 * "rate us" emails to clients whose appointment ended as long ago as their
 * salon chose. First it closes the requests for another time that no salon
 * answered in time, so their clients hear soon that the old time stands.
 */
export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  await expireWaitingChanges().catch((error) =>
    reportError("[cron] reminders changes", error),
  );

  // One kind failing must not hold back the others.
  const [clients, staff, reviews] = await Promise.allSettled([
    sendDueClientReminders(),
    sendDueStaffReminders(),
    sendDueReviewRequests(),
  ]);
  for (const [name, outcome] of [
    ["clients", clients],
    ["staff", staff],
    ["reviews", reviews],
  ] as const) {
    if (outcome.status === "rejected") {
      reportError(`[cron] reminders ${name}`, outcome.reason);
    } else if (outcome.value.failed > 0) {
      // The reason is in the log; each is tried again on the next run.
      reportError(`[cron] reminders ${name}`, "Neke poruke nisu poslate");
    }
  }
  if ([clients, staff, reviews].every(({ status }) => status === "fulfilled")) {
    await markJobDone("reminders");
  }
  const message = (reason: unknown) =>
    reason instanceof Error ? reason.message : "Reminders failed";

  const failed =
    clients.status === "rejected" ||
    staff.status === "rejected" ||
    reviews.status === "rejected" ||
    (clients.value.due > 0 && clients.value.sent === 0 && clients.value.failed > 0) ||
    (staff.value.due > 0 && staff.value.sent === 0 && staff.value.failed > 0) ||
    (reviews.value.due > 0 && reviews.value.sent === 0 && reviews.value.failed > 0);
  return Response.json(
    {
      ...(clients.status === "fulfilled"
        ? clients.value
        : { error: message(clients.reason) }),
      staff:
        staff.status === "fulfilled"
          ? staff.value
          : { error: message(staff.reason) },
      reviews:
        reviews.status === "fulfilled"
          ? reviews.value
          : { error: message(reviews.reason) },
    },
    { status: failed ? 500 : 200 },
  );
}
