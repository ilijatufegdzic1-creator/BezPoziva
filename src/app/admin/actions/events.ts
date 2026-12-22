"use server";

import { cookies } from "next/headers";
import { adminScope, adminWriteScope } from "@/lib/admin/scope";
import { readBookingAutomation } from "@/lib/booking-automation";
import { reportError } from "@/lib/report-error";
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
import { isTelegramKind, telegramKindsShown } from "@/lib/telegram-notify";
import {
  readTelegramChoices,
  saveTelegramChoice,
} from "@/lib/telegram-notify-data";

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
  } catch (error) {
    reportError("[admin nav] events count", error);
    return 0;
  }
};

/**
 * Whether the salon has a Telegram chat to write to. Our demos count as
 * connected, so a visitor can see the switches; nothing reaches them anyway.
 */
const telegramConnected = async (
  scope: Awaited<ReturnType<typeof adminScope>>,
) => {
  if (scope.isDemo) return true;
  const { data, error } = await scope.supabase
    .from("salon_accounts")
    .select("telegram_chat_ids")
    .eq("workspace_id", scope.workspaceId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (
    Array.isArray(data?.telegram_chat_ids) && data.telegram_chat_ids.length > 0
  );
};

/** What the row on top of the page needs: the switches and their state. */
const readTelegramPanel = async (
  scope: Awaited<ReturnType<typeof adminScope>>,
) => {
  const [choices, automation, connected] = await Promise.all([
    readTelegramChoices(scope.supabase, scope.workspaceId),
    readBookingAutomation(scope.supabase, scope.workspaceId),
    telegramConnected(scope),
  ]);
  return {
    choices,
    kinds: telegramKindsShown(automation),
    connected,
    /** Bookings wait for the owner's answer, so their message matters more. */
    bookingsWait: !automation.autoConfirm,
  };
};

/** The page as it opens: the newest events and what counts as not seen yet. */
export const getSalonEventsPage = async () => {
  const [scope, seenAt] = await Promise.all([adminScope(), readSeenAt()]);
  const { supabase, workspaceId, isDemo } = scope;
  const now = Date.now();
  const [page, telegram] = await Promise.all([
    // Our demo salons show a made-up list; a client's salon its own rows.
    isDemo
      ? listDemoSalonEvents(supabase, workspaceId, "all", now)
      : listSalonEvents(supabase, workspaceId, "all"),
    readTelegramPanel(scope),
  ]);
  return { ...page, telegram, unseenSince: sinceFor(seenAt, now, isDemo) };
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

/** Turns one kind of Telegram message on or off for the salon. */
export const setTelegramNotify = async (kind: string, on: boolean) => {
  if (!isTelegramKind(kind) || typeof on !== "boolean") {
    return { ok: false as const, error: "Nepoznato obaveštenje." };
  }
  // Nothing the public site shows depends on this.
  const { supabase, workspaceId } = await adminWriteScope({ publicData: false });
  try {
    return {
      ok: true as const,
      choices: await saveTelegramChoice(supabase, workspaceId, kind, on),
    };
  } catch (error) {
    reportError("[telegram notify] save", error);
    return { ok: false as const, error: "Izbor nije sačuvan. Pokušajte ponovo." };
  }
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
