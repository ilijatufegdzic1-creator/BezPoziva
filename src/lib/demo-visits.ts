import { formatDayLabel, formatTime } from "@/lib/booking";
import { escapeHtml } from "@/lib/notify";

export type DemoVisits = { name: string; visits: number };

/**
 * Vercel's clock is UTC and ours moves twice a year, so the job is started
 * at both hours that can be 23 in Belgrade, and only the right one reports.
 */
export const isDemoVisitsHour = (now: Date) =>
  formatTime(now).startsWith("23:");

/** Zeros are written out: a message every day shows the job is alive. */
export const demoVisitsText = (day: string, demos: DemoVisits[]) =>
  [
    `<b>Posete demo salonima, ${formatDayLabel(day).date}</b>`,
    ...demos.map((demo) => `${escapeHtml(demo.name)}: ${demo.visits}`),
  ].join("\n");
