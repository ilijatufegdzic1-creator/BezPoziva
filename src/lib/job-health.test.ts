import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { JOB_MAX_AGE_MINUTES, type JobName, lateJobs } from "@/lib/job-health";

const now = Date.UTC(2026, 11, 22, 12);
const runs = (ages: Partial<Record<JobName, number>> = {}) =>
  (Object.keys(JOB_MAX_AGE_MINUTES) as JobName[]).map((name) => ({
    name,
    last_ok_at: new Date(now - (ages[name] ?? 1) * 60_000).toISOString(),
  }));

describe("lateJobs", () => {
  it("is quiet while every job runs, one missed reminder run included", () => {
    expect(lateJobs(runs({ reminders: 21 }), now)).toEqual([]);
  });

  it("names the jobs that stopped, or never ran", () => {
    expect(lateJobs(runs({ reminders: 40 }), now)).toEqual(["reminders"]);
    expect(
      lateJobs(runs().filter((run) => run.name !== "demo-fill"), now),
    ).toEqual(["demo-fill"]);
  });

  it("knows every job in vercel.json", () => {
    const { crons } = JSON.parse(readFileSync("vercel.json", "utf8")) as {
      crons: Array<{ path: string }>;
    };
    expect(crons.map((cron) => cron.path.split("/").pop()).sort()).toEqual(
      Object.keys(JOB_MAX_AGE_MINUTES).sort(),
    );
  });
});
