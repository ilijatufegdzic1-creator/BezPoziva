import type { JobName } from "@/lib/job-health";
import { reportError } from "@/lib/report-error";
import { createAdminClient } from "@/lib/supabase/admin";

/** Notes that a scheduled job has finished without a failure. Never throws. */
export const markJobDone = async (name: JobName) => {
  try {
    const { error } = await createAdminClient()
      .from("job_runs")
      .upsert({ name, last_ok_at: new Date().toISOString() });
    if (error) reportError(`[cron] ${name} mark`, error);
  } catch (error) {
    reportError(`[cron] ${name} mark`, error);
  }
};
