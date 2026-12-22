import { isCronAuthorized } from "@/lib/cron-auth";
import { sendAllDailyReviews } from "@/lib/daily-review";
import { markJobDone } from "@/lib/job-runs";
import { reportError } from "@/lib/report-error";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Every 15 minutes: sends the day's review to each salon whose working day
 * has just ended. Housekeeping lives in /api/cron/daily-maintenance.
 *
 * The same tick keeps the demo salons' „Čekaju potvrdu“ fresh: a few
 * requests sent within the last hours, never ones left for days.
 */
export async function GET(request: Request) {
  if (!isCronAuthorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Rows change straight in the database: no Telegram or email goes out.
  const { error: demoError } = await createAdminClient().rpc(
    "refresh_demo_requests",
  );
  if (demoError) reportError("[cron] demo requests", demoError);

  try {
    const results = await sendAllDailyReviews();
    const failed = results.filter(
      (item) =>
        !item.ok || (!item.sent && item.reason === "telegram_unavailable"),
    );
    // It ran; a salon it could not finish is reported below and tried again.
    await markJobDone("daily-review");
    for (const item of failed) {
      reportError(
        "[cron] daily review",
        item.ok ? "Telegram nije primio pregled dana" : item.error,
      );
    }
    return Response.json(
      { closed: results.length, failed: failed.length, results },
      {
        status:
          results.length > 0 && failed.length === results.length ? 500 : 200,
      },
    );
  } catch (error) {
    reportError("[cron] daily review", error);
    const message = error instanceof Error ? error.message : "Daily review failed";
    return Response.json({ error: message }, { status: 500 });
  }
}
