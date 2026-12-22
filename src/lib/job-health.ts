/**
 * How old, in minutes, a job's last good run may be: its interval in
 * vercel.json, with room for one run that failed or came late.
 */
export const JOB_MAX_AGE_MINUTES = {
  reminders: 35,
  "daily-review": 50,
  "telegram-webhook": 150,
  "daily-maintenance": 26 * 60,
  "demo-fill": 26 * 60,
  "demo-visits": 26 * 60,
} as const;

export type JobName = keyof typeof JOB_MAX_AGE_MINUTES;

export type JobRun = { name: string; last_ok_at: string };

/** Jobs that have not finished well for too long, or never have. */
export const lateJobs = (runs: JobRun[], now: number): JobName[] => {
  const lastOk = new Map(
    runs.map((run) => [run.name, new Date(run.last_ok_at).getTime()]),
  );
  return (Object.keys(JOB_MAX_AGE_MINUTES) as JobName[]).filter(
    (name) =>
      now - (lastOk.get(name) ?? 0) > JOB_MAX_AGE_MINUTES[name] * 60 * 1000,
  );
};
