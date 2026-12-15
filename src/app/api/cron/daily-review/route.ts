import { sendSubscriptionDigest } from "@/lib/business-data";
import { sendAllDailyReviews } from "@/lib/daily-review";
import { expireUnconfirmedAppointments } from "@/lib/expire-pending";
import { pruneRateLimits } from "@/lib/rate-limit";
import { pruneGuestSandboxes } from "@/lib/workspace";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const isAuthorized = (request: Request) => {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const header = request.headers.get("authorization")?.trim() ?? "";
  return header === `Bearer ${secret}`;
};

export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    try {
      await expireUnconfirmedAppointments();
    } catch {
      // Daily review still runs if leftover pending rows fail to expire.
    }
    try {
      await pruneGuestSandboxes();
    } catch {
      // Telegram review still runs if leftover sandboxes fail to delete.
    }
    try {
      await pruneRateLimits();
    } catch {
      // Old counters are harmless; they reset on the next window anyway.
    }
    try {
      await sendSubscriptionDigest();
    } catch (error) {
      // Our own reminder must not hold back the salons' reviews.
      console.error("[cron] subscription digest", error);
    }

    const results = await sendAllDailyReviews();
    const failed = results.filter(
      (item) =>
        !item.ok || (!item.sent && item.reason === "telegram_unavailable"),
    );
    return Response.json(
      { salons: results.length, failed: failed.length, results },
      { status: results.length > 0 && failed.length === results.length ? 500 : 200 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Daily review failed";
    return Response.json({ error: message }, { status: 500 });
  }
}
