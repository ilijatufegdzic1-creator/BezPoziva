"use server";

import { cookies } from "next/headers";
import { adminScope } from "@/lib/admin/scope";
import {
  type SalonEventFilter,
  isSalonEventFilter,
  unseenSince,
} from "@/lib/salon-events";
import {
  type SalonEventsCursor,
  countDemoEventsSince,
  countSalonEventsSince,
  listDemoSalonEvents,
  listSalonEvents,
} from "@/lib/salon-events-data";
import { DEMO_UNSEEN_WINDOW_MS } from "@/lib/salon-events-demo";

/**
 * When this device last opened "Obaveštenja". Kept in a cookie, not in the
 * database: reading the page must not write to a demo salon, and a phone and
 * a computer each keep their own count.
 */
const SEEN_COOKIE = "bp_events_seen";
const SEEN_MAX_AGE = 60 * 60 * 24 * 365;

const readSeenAt = async () => {
  const value = (await cookies()).get(SEEN_COOKIE)?.value ?? "";
  return value && !Number.isNaN(new Date(value).getTime()) ? value : null;
};

const sinceFor = (seenAt: string | null, now: number, isDemo: boolean) =>
  isDemo
    ? unseenSince(seenAt, now, DEMO_UNSEEN_WINDOW_MS)
    : unseenSince(seenAt, now);

/** The number on the navigation's bell; 0 when it cannot be read. */
export const getAdminNavEventsCount = async () => {
  try {
    const [{ supabase, workspaceId, isDemo }, seenAt] = await Promise.all([
      adminScope(),
      readSeenAt(),
    ]);
    const now = Date.now();
    const since = sinceFor(seenAt, now, isDemo);
    return isDemo
      ? await countDemoEventsSince(supabase, workspaceId, since, now)
      : await countSalonEventsSince(supabase, workspaceId, since);
  } catch {
    return 0;
  }
};

/** The page as it opens: the newest events and what counts as not seen yet. */
export const getSalonEventsPage = async () => {
  const [{ supabase, workspaceId, isDemo }, seenAt] = await Promise.all([
    adminScope(),
    readSeenAt(),
  ]);
  const now = Date.now();
  // Our demo salons show a made-up list; a client's salon its own rows.
  const page = isDemo
    ? await listDemoSalonEvents(supabase, workspaceId, "all", now)
    : await listSalonEvents(supabase, workspaceId, "all");
  return { ...page, unseenSince: sinceFor(seenAt, now, isDemo) };
};

export type SalonEventsPageData = Awaited<ReturnType<typeof getSalonEventsPage>>;

/** Another filter, or the next page of the one shown. */
export const loadSalonEvents = async (
  filter: SalonEventFilter,
  cursor?: SalonEventsCursor,
) => {
  const { supabase, workspaceId, isDemo } = await adminScope();
  const chosen = isSalonEventFilter(filter) ? filter : "all";
  return isDemo
    ? listDemoSalonEvents(supabase, workspaceId, chosen, Date.now())
    : listSalonEvents(supabase, workspaceId, chosen, cursor);
};

/** Everything up to now has been seen on this device; the bell goes quiet. */
export const markSalonEventsSeen = async () => {
  await adminScope();
  (await cookies()).set(SEEN_COOKIE, new Date().toISOString(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/admin",
    maxAge: SEEN_MAX_AGE,
  });
  return { ok: true as const };
};
