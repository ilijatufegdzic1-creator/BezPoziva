import { type JobRun, lateJobs } from "@/lib/job-health";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DATABASE_TIMEOUT_MS = 8_000;

const answer = (body: Record<string, unknown>, status: number) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * For a service that watches us from outside: 200 while the site and the
 * database answer and every scheduled job keeps running, otherwise 503 with
 * the part that does not. Nothing here is secret, so nobody signs in.
 */
export async function GET() {
  try {
    const { data, error } = await createAdminClient()
      .from("job_runs")
      .select("name, last_ok_at")
      .abortSignal(AbortSignal.timeout(DATABASE_TIMEOUT_MS));
    if (error) throw new Error(error.message);
    const late = lateJobs((data ?? []) as JobRun[], Date.now());
    return late.length > 0
      ? answer({ ok: false, late }, 503)
      : answer({ ok: true }, 200);
  } catch (error) {
    // Not reported from here: this is asked every few minutes, and whoever
    // asks tells us.
    console.error("[health]", error);
    return answer({ ok: false, database: "unavailable" }, 503);
  }
}
