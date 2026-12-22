import { isCronAuthorized } from "@/lib/cron-auth";
import { isDemoVisitsHour } from "@/lib/demo-visits";
import { sendDemoVisits } from "@/lib/demo-visits-data";
import { markJobDone } from "@/lib/job-runs";
import { reportError } from "@/lib/report-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** At 23:50 in Belgrade: the day's visits of our demos, to our own chat. */
export async function GET(request: Request) {
  if (!isCronAuthorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isDemoVisitsHour(new Date())) {
    return Response.json({ sent: false, reason: "other_hour" });
  }
  try {
    const sent = await sendDemoVisits();
    if (sent) await markJobDone("demo-visits");
    return Response.json({ sent }, { status: sent ? 200 : 500 });
  } catch (error) {
    reportError("[cron] demo visits", error);
    return Response.json({ error: "demo_visits" }, { status: 500 });
  }
}
