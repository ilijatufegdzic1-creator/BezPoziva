import type { AppointmentStatus } from "@/lib/booking";

type Visit = { status: string; start_time: string };

const RESERVED: readonly string[] = [
  "confirmed",
  "completed",
  "no_show",
] satisfies AppointmentStatus[];

/** A confirmed appointment counts as kept once its time has come. */
export const cameToAppointment = (status: string, startMs: number, now: number) =>
  status === "completed" || (status === "confirmed" && startMs < now);

/**
 * A client's totals. A reservation counts once the salon has confirmed it;
 * one that waits and a cancelled one do not. A visit counts by itself when
 * its time comes, a missed one only when the salon marks it. The database
 * counts by the same rule in list_clients. Rows come newest first.
 */
export const clientTotals = (visits: Visit[], now: number) => {
  const reserved = visits.filter((visit) => RESERVED.includes(visit.status));
  const came = reserved.filter((visit) =>
    cameToAppointment(visit.status, new Date(visit.start_time).getTime(), now),
  );
  return {
    reserved: reserved.length,
    showedUp: came.length,
    noShow: reserved.filter((visit) => visit.status === "no_show").length,
    /** The newest and the oldest counted reservation; null without any. */
    newest: reserved[0]?.start_time ?? null,
    oldest: reserved.at(-1)?.start_time ?? null,
    lastVisit: came[0]?.start_time ?? null,
  };
};
