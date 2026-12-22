import { isCronAuthorized } from "@/lib/cron-auth";
import { deleteDemoVisitorBookings } from "@/lib/demo-booking-data";
import { markJobDone } from "@/lib/job-runs";
import { reportError } from "@/lib/report-error";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEMO_FILL_DAYS = 14;

/**
 * Nightly: removes what visitors booked on the demo salons, then keeps the
 * salons booked for the next two weeks. Rows go straight into the database,
 * so no Telegram or email is sent for them.
 */
export async function GET(request: Request) {
  if (!isCronAuthorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Filling after a failed delete would book the visitors again.
  try {
    await deleteDemoVisitorBookings();
  } catch (error) {
    reportError("[cron] demo visitors", error);
    return Response.json({ error: "demo_visitors" }, { status: 500 });
  }

  const { data, error } = await createAdminClient().rpc("fill_demo_calendars", {
    p_days: DEMO_FILL_DAYS,
  });
  if (error) {
    reportError("[cron] demo fill", error);
    return Response.json({ error: error.message }, { status: 500 });
  }
  await markJobDone("demo-fill");
  return Response.json({ inserted: data ?? 0 });
}
