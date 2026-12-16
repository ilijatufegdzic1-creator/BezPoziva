import { isCronAuthorized } from "@/lib/cron-auth";
import { sendAllDailyReviews } from "@/lib/daily-review";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Every 15 minutes: sends the day's review to each salon whose working day
 * has just ended. Housekeeping lives in /api/cron/daily-maintenance.
 */
export async function GET(request: Request) {
  if (!isCronAuthorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const results = await sendAllDailyReviews();
    const failed = results.filter(
      (item) =>
        !item.ok || (!item.sent && item.reason === "telegram_unavailable"),
    );
    return Response.json(
      { closed: results.length, failed: failed.length, results },
      {
        status:
          results.length > 0 && failed.length === results.length ? 500 : 200,
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Daily review failed";
    return Response.json({ error: message }, { status: 500 });
  }
}
