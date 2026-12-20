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
  countSalonEventsSince,
  listSalonEvents,
} from "@/lib/salon-events-data";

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

/** The number on the navigation's bell; 0 when it cannot be read. */
export const getAdminNavEventsCount = async () => {
  try {
    const [{ supabase, workspaceId }, seenAt] = await Promise.all([
      adminScope(),
      readSeenAt(),
    ]);
    return await countSalonEventsSince(
      supabase,
      workspaceId,
      unseenSince(seenAt, Date.now()),
    );
  } catch {
    return 0;
  }
};

/** The page as it opens: the newest events and what counts as not seen yet. */
export const getSalonEventsPage = async () => {
  const [{ supabase, workspaceId }, seenAt] = await Promise.all([
    adminScope(),
    readSeenAt(),
  ]);
  const page = await listSalonEvents(supabase, workspaceId, "all");
  return { ...page, unseenSince: unseenSince(seenAt, Date.now()) };
};

export type SalonEventsPageData = Awaited<ReturnType<typeof getSalonEventsPage>>;

/** Another filter, or the next page of the one shown. */
export const loadSalonEvents = async (
  filter: SalonEventFilter,
  cursor?: SalonEventsCursor,
) => {
  const { supabase, workspaceId } = await adminScope();
  return listSalonEvents(
    supabase,
    workspaceId,
    isSalonEventFilter(filter) ? filter : "all",
    cursor,
  );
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
