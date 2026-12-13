import { sendCanonicalDailyReview } from "@/lib/daily-review";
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
    const result = await sendCanonicalDailyReview();
    if (!result.ok) {
      return Response.json({ error: result.error }, { status: 500 });
    }
    if (!result.sent && result.reason === "telegram_unavailable") {
      return Response.json(result, { status: 503 });
    }
    return Response.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Daily review failed";
    return Response.json({ error: message }, { status: 500 });
  }
}
