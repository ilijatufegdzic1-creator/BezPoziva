import { sendSubscriptionDigest } from "@/lib/business-data";
import { isCronAuthorized } from "@/lib/cron-auth";
import { eraseInactiveClients } from "@/lib/erase-clients";
import { expireUnconfirmedAppointments } from "@/lib/expire-pending";
import { pruneRateLimits } from "@/lib/rate-limit";
import { markJobDone } from "@/lib/job-runs";
import { reportError } from "@/lib/report-error";
import { pruneSalonEvents } from "@/lib/salon-events-data";
import { pruneSiteVisits } from "@/lib/site-visits";
import { pruneGuestSandboxes } from "@/lib/workspace";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Once a day: housekeeping and our own subscription reminder. */
export async function GET(request: Request) {
  if (!isCronAuthorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const steps: Array<[string, () => Promise<unknown>]> = [
    ["expire_pending", () => expireUnconfirmedAppointments()],
    ["prune_sandboxes", () => pruneGuestSandboxes()],
    ["prune_rate_limits", () => pruneRateLimits()],
    ["prune_salon_events", () => pruneSalonEvents()],
    ["prune_site_visits", () => pruneSiteVisits()],
    ["erase_inactive_clients", () => eraseInactiveClients()],
    ["subscription_digest", () => sendSubscriptionDigest()],
  ];
  const failed: string[] = [];
  // Each step on its own: one failing must not hold back the rest.
  for (const [name, run] of steps) {
    try {
      await run();
    } catch (error) {
      failed.push(name);
      reportError(`[cron] ${name}`, error);
    }
  }
  if (failed.length === 0) await markJobDone("daily-maintenance");
  return Response.json(
    { failed },
    { status: failed.length > 0 ? 500 : 200 },
  );
}
