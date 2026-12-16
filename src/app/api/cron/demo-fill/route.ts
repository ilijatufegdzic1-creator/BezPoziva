import { isCronAuthorized } from "@/lib/cron-auth";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEMO_FILL_DAYS = 14;

/**
 * Nightly: keeps the demo salons booked for the next two weeks. Rows go
 * straight into the database, so no Telegram or email is sent for them.
 */
export async function GET(request: Request) {
  if (!isCronAuthorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await createAdminClient().rpc("fill_demo_calendars", {
    p_days: DEMO_FILL_DAYS,
  });
  if (error) {
    console.error("[cron] demo fill", error);
    return Response.json({ error: error.message }, { status: 500 });
  }
  return Response.json({ inserted: data ?? 0 });
}
